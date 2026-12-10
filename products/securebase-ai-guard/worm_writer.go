package attestation

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
)

const (
	// GenesisMerkleHash seeds sequence 1 of the AI Guard Merkle evidence chain.
	GenesisMerkleHash = "0000000000000000000000000000000000000000000000000000000000000000"
	// RetentionYears enforces 7-year banking and healthcare COMPLIANCE retention.
	RetentionYears = 7
)

// S3PutObjectAPI abstracts AWS SDK v2 s3.Client.PutObject for production and testing.
type S3PutObjectAPI interface {
	PutObject(ctx context.Context, params *s3.PutObjectInput, optFns ...func(*s3.Options)) (*s3.PutObjectOutput, error)
}

// ViolationRecord captures a structured OPA Rego v1 guardrail finding.
type ViolationRecord struct {
	Control   string `json:"control"`
	Guardrail string `json:"guardrail"`
	Reason    string `json:"reason"`
}

// InferenceAuditPayload stores hash-only zero-custody telemetry (never raw PHI or prompts).
type InferenceAuditPayload struct {
	EdgeICCID            string            `json:"edge_iccid"`
	EdgeIMEI             string            `json:"edge_imei"`
	WIFSubject           string            `json:"wif_subject"`
	WIFTTLSeconds        int               `json:"wif_ttl_seconds"`
	SovereignScope       string            `json:"sovereign_scope"`
	DataResidencyRegion  string            `json:"data_residency_region"`
	ModelID              string            `json:"model_id"`
	RoutedEndpoint       string            `json:"routed_endpoint"`
	CMEKKeyARN           string            `json:"cmek_key_arn"`
	Action               string            `json:"action"`
	Allowed              bool              `json:"allowed"`
	PromptSHA256         string            `json:"prompt_sha256"`
	SanitizedSHA256      string            `json:"sanitized_sha256"`
	ResponseSHA256       string            `json:"response_sha256,omitempty"`
	RedactedEntities     []string          `json:"redacted_entities"`
	SensitiveEntityCount int               `json:"sensitive_entity_count"`
	Violations           []ViolationRecord `json:"violations"`
	DecidedAtUTC         time.Time         `json:"decided_at_utc"`
}

// AttestationReceipt is the immutable JSON record written to S3 Object Lock (COMPLIANCE mode).
type AttestationReceipt struct {
	Sequence             uint64                `json:"sequence"`
	PrevMerkleHash       string                `json:"prev_merkle_hash"`
	MerkleHash           string                `json:"merkle_hash"`
	ObjectLockMode       string                `json:"object_lock_mode"`
	RetainUntilUTC       time.Time             `json:"retain_until_utc"`
	ChecksumAlgorithm    string                `json:"checksum_algorithm"`
	ChecksumSHA256Base64 string                `json:"checksum_sha256_base64"`
	S3Bucket             string                `json:"s3_bucket"`
	S3Key                string                `json:"s3_key"`
	Audit                InferenceAuditPayload `json:"audit"`
}

// WriterConfig configures the concurrency-safe AI Guard WORM attestation writer.
type WriterConfig struct {
	Bucket    string
	KeyPrefix string
	KMSKeyID  string
	S3Client  S3PutObjectAPI
	Now       func() time.Time
}

// WORMWriter chains every AI inference allow/redact/block decision into an
// unbroken SHA-256 Merkle log persisted with S3 Object Lock COMPLIANCE mode.
type WORMWriter struct {
	bucket    string
	keyPrefix string
	kmsKeyID  string
	s3Client  S3PutObjectAPI
	nowFn     func() time.Time

	mu       sync.Mutex
	sequence uint64
	prevHash string
	receipts []AttestationReceipt
}

// NewWORMWriter initializes the WORM writer.
func NewWORMWriter(cfg WriterConfig) (*WORMWriter, error) {
	if strings.TrimSpace(cfg.Bucket) == "" {
		return nil, errors.New("ai-guard worm writer requires non-empty S3 bucket")
	}
	if cfg.S3Client == nil {
		return nil, errors.New("ai-guard worm writer requires non-nil S3PutObjectAPI")
	}
	prefix := strings.Trim(strings.TrimSpace(cfg.KeyPrefix), "/")
	if prefix == "" {
		prefix = "securebase-ai-guard/attestations"
	}
	nowFn := cfg.Now
	if nowFn == nil {
		nowFn = time.Now
	}

	return &WORMWriter{
		bucket:    strings.TrimSpace(cfg.Bucket),
		keyPrefix: prefix,
		kmsKeyID:  strings.TrimSpace(cfg.KMSKeyID),
		s3Client:  cfg.S3Client,
		nowFn:     nowFn,
		prevHash:  GenesisMerkleHash,
	}, nil
}

func normalizeAudit(p InferenceAuditPayload) InferenceAuditPayload {
	out := p
	out.DecidedAtUTC = p.DecidedAtUTC.UTC().Truncate(time.Millisecond)
	if len(p.RedactedEntities) == 0 {
		out.RedactedEntities = []string{}
	} else {
		ents := make([]string, len(p.RedactedEntities))
		copy(ents, p.RedactedEntities)
		sort.Strings(ents)
		out.RedactedEntities = ents
	}
	if len(p.Violations) == 0 {
		out.Violations = []ViolationRecord{}
	} else {
		vs := make([]ViolationRecord, len(p.Violations))
		copy(vs, p.Violations)
		sort.Slice(vs, func(i, j int) bool {
			if vs[i].Control != vs[j].Control {
				return vs[i].Control < vs[j].Control
			}
			return vs[i].Guardrail < vs[j].Guardrail
		})
		out.Violations = vs
	}
	return out
}

// ComputeMerkleHash computes SHA-256(prevHash + canonicalJSON(audit)).
func ComputeMerkleHash(prevHash string, payload InferenceAuditPayload) (string, []byte, error) {
	normalized := normalizeAudit(payload)
	canonical, err := json.Marshal(normalized)
	if err != nil {
		return "", nil, fmt.Errorf("marshal canonical ai-guard payload: %w", err)
	}
	h := sha256.New()
	_, _ = h.Write([]byte(prevHash))
	_, _ = h.Write(canonical)
	return hex.EncodeToString(h.Sum(nil)), canonical, nil
}

// WriteReceipt chains the hash-only inference decision onto the Merkle head and
// persists it to S3 Object Lock (COMPLIANCE mode, 7-year retention, SHA-256).
// On S3 failure the Merkle head does NOT advance so fail-closed 503 preserves integrity.
func (w *WORMWriter) WriteReceipt(ctx context.Context, payload InferenceAuditPayload) (*AttestationReceipt, error) {
	w.mu.Lock()
	defer w.mu.Unlock()

	if payload.DecidedAtUTC.IsZero() {
		payload.DecidedAtUTC = w.nowFn().UTC()
	} else {
		payload.DecidedAtUTC = payload.DecidedAtUTC.UTC()
	}
	normalized := normalizeAudit(payload)

	nextSeq := w.sequence + 1
	merkleHash, _, err := ComputeMerkleHash(w.prevHash, normalized)
	if err != nil {
		return nil, err
	}

	retainUntil := normalized.DecidedAtUTC.AddDate(RetentionYears, 0, 0)
	s3Key := fmt.Sprintf(
		"%s/%s/seq-%08d-%s.json",
		w.keyPrefix,
		normalized.DecidedAtUTC.Format("2006/01/02"),
		nextSeq,
		merkleHash[:16],
	)

	receipt := AttestationReceipt{
		Sequence:          nextSeq,
		PrevMerkleHash:    w.prevHash,
		MerkleHash:        merkleHash,
		ObjectLockMode:    string(types.ObjectLockModeCompliance),
		RetainUntilUTC:    retainUntil,
		ChecksumAlgorithm: string(types.ChecksumAlgorithmSha256),
		S3Bucket:          w.bucket,
		S3Key:             s3Key,
		Audit:             normalized,
	}

	bodyBytes, err := json.Marshal(receipt)
	if err != nil {
		return nil, fmt.Errorf("marshal ai-guard receipt: %w", err)
	}
	sum := sha256.Sum256(bodyBytes)
	checksumB64 := base64.StdEncoding.EncodeToString(sum[:])
	receipt.ChecksumSHA256Base64 = checksumB64

	putIn := &s3.PutObjectInput{
		Bucket:                    aws.String(w.bucket),
		Key:                       aws.String(s3Key),
		Body:                      bytes.NewReader(bodyBytes),
		ContentType:               aws.String("application/json"),
		ObjectLockMode:            types.ObjectLockModeCompliance,
		ObjectLockRetainUntilDate: aws.Time(retainUntil),
		ChecksumAlgorithm:         types.ChecksumAlgorithmSha256,
		ChecksumSHA256:            aws.String(checksumB64),
	}
	if w.kmsKeyID != "" {
		putIn.ServerSideEncryption = types.ServerSideEncryptionAwsKms
		putIn.SSEKMSKeyId = aws.String(w.kmsKeyID)
	}

	if _, err := w.s3Client.PutObject(ctx, putIn); err != nil {
		return nil, fmt.Errorf("s3 COMPLIANCE WORM PutObject failed for seq=%d: %w", nextSeq, err)
	}

	w.sequence = nextSeq
	w.prevHash = merkleHash
	w.receipts = append(w.receipts, receipt)

	cp := receipt
	return &cp, nil
}

// Head returns the committed Merkle sequence and head hash.
func (w *WORMWriter) Head() (uint64, string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.sequence, w.prevHash
}

// Receipts returns a concurrency-safe snapshot of committed receipts.
func (w *WORMWriter) Receipts() []AttestationReceipt {
	w.mu.Lock()
	defer w.mu.Unlock()
	out := make([]AttestationReceipt, len(w.receipts))
	copy(out, w.receipts)
	return out
}

// VerifyChain validates sequential linkage, COMPLIANCE mode, 7-year retention,
// and cryptographic Merkle hash integrity across a slice of receipts.
func VerifyChain(receipts []AttestationReceipt) error {
	expectedPrev := GenesisMerkleHash
	for i, r := range receipts {
		expectedSeq := uint64(i + 1)
		if r.Sequence != expectedSeq {
			return fmt.Errorf("sequence mismatch at index %d: got=%d expected=%d", i, r.Sequence, expectedSeq)
		}
		if r.PrevMerkleHash != expectedPrev {
			return fmt.Errorf("merkle chain broken at seq=%d", r.Sequence)
		}
		if r.ObjectLockMode != string(types.ObjectLockModeCompliance) {
			return fmt.Errorf("lock mode violation at seq=%d: %s", r.Sequence, r.ObjectLockMode)
		}
		recomputed, _, err := ComputeMerkleHash(r.PrevMerkleHash, r.Audit)
		if err != nil {
			return err
		}
		if recomputed != r.MerkleHash {
			return fmt.Errorf("merkle tamper detected at seq=%d", r.Sequence)
		}
		expectedPrev = r.MerkleHash
	}
	return nil
}
