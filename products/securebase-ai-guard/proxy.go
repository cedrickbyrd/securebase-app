package proxy

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/open-policy-agent/opa/v1/rego"

	"github.com/cedrickbyrd/securebase-ai-guard/internal/attestation"
	"github.com/cedrickbyrd/securebase-ai-guard/internal/redact"
	"github.com/cedrickbyrd/securebase-ai-guard/internal/router"
)

const (
	ActionPermitModelForward        = "PERMIT_MODEL_FORWARD"
	ActionRedactAndForward          = "REDACT_AND_FORWARD"
	ActionBlockInference            = "BLOCK_INFERENCE"
	ActionFailClosedAuditUnavailable = "FAIL_CLOSED_AUDIT_UNAVAILABLE"
)

// ModelBackend abstracts private Vertex AI PSC or AWS Bedrock PrivateLink inference.
type ModelBackend interface {
	Invoke(ctx context.Context, target *router.RouteTarget, sanitizedPrompt string) (string, error)
}

// StubModelBackend provides deterministic private model execution for local and race tests.
type StubModelBackend struct{}

// Invoke returns a deterministic compliant model completion referencing only the routed enclave.
func (StubModelBackend) Invoke(_ context.Context, target *router.RouteTarget, sanitizedPrompt string) (string, error) {
	sum := sha256.Sum256([]byte(sanitizedPrompt))
	return fmt.Sprintf(
		"[%s | %s | %s] Sovereign inference complete for sanitized digest %s",
		target.Provider,
		target.Region,
		target.ModelID,
		hex.EncodeToString(sum[:8]),
	), nil
}

// InferenceRequest represents a cellular-originated L7 AI inference request crossing the AI Guard seam.
type InferenceRequest struct {
	EdgeVerified        bool   `json:"edge_verified"`
	EdgeICCID           string `json:"edge_iccid"`
	EdgeIMEI            string `json:"edge_imei"`
	WIFSubject          string `json:"wif_subject"`
	WIFTTLSeconds       int    `json:"wif_ttl_seconds"`
	SovereignScope      string `json:"sovereign_scope"`
	DataResidencyRegion string `json:"data_residency_region"`
	ModelID             string `json:"model_id"`
	CMEKKeyARN          string `json:"cmek_key_arn"`
	Prompt              string `json:"prompt"`
}

// InferenceResponse is returned to the caller alongside the Merkle WORM receipt (when committed).
type InferenceResponse struct {
	HTTPStatus           int                             `json:"http_status"`
	Action               string                          `json:"action"`
	Allowed              bool                            `json:"allowed"`
	FailClosedAborted    bool                            `json:"fail_closed_aborted"`
	ErrorMessage         string                          `json:"error_message,omitempty"`
	ModelResponse        string                          `json:"model_response,omitempty"`
	SanitizedPrompt      string                          `json:"sanitized_prompt,omitempty"`
	PromptSHA256         string                          `json:"prompt_sha256"`
	SanitizedSHA256      string                          `json:"sanitized_sha256"`
	ResponseSHA256       string                          `json:"response_sha256,omitempty"`
	RedactedEntities     []string                        `json:"redacted_entities"`
	SensitiveEntityCount int                             `json:"sensitive_entity_count"`
	RouteTarget          *router.RouteTarget             `json:"route_target,omitempty"`
	Violations           []attestation.ViolationRecord   `json:"violations"`
	Receipt              *attestation.AttestationReceipt `json:"receipt,omitempty"`
}

// AIGuardProxy enforces policy-before-inference, in-memory PHI/NPI redaction,
// regional CMEK smart routing, and fail-closed S3 COMPLIANCE WORM attestation.
type AIGuardProxy struct {
	prepared rego.PreparedEvalQuery
	worm     *attestation.WORMWriter
	backend  ModelBackend
	nowFn    func() time.Time
}

// NewProxyFromFile compiles policies/ai_guard.rego into a reusable rego.PreparedEvalQuery.
func NewProxyFromFile(ctx context.Context, policyPath string, worm *attestation.WORMWriter, backend ModelBackend) (*AIGuardProxy, error) {
	raw, err := os.ReadFile(policyPath)
	if err != nil {
		return nil, fmt.Errorf("read ai_guard.rego from %s: %w", policyPath, err)
	}
	return NewProxyFromSource(ctx, string(raw), worm, backend)
}

// NewProxyFromSource compiles Rego v1 policy source into a reusable rego.PreparedEvalQuery.
func NewProxyFromSource(ctx context.Context, regoSource string, worm *attestation.WORMWriter, backend ModelBackend) (*AIGuardProxy, error) {
	if worm == nil {
		return nil, errors.New("ai-guard proxy requires non-nil WORMWriter")
	}
	if backend == nil {
		backend = StubModelBackend{}
	}

	r := rego.New(
		rego.Query("data.securebase.ai.guard.decision"),
		rego.Module("ai_guard.rego", regoSource),
	)
	pq, err := r.PrepareForEval(ctx)
	if err != nil {
		return nil, fmt.Errorf("compile ai_guard.rego: %w", err)
	}

	return &AIGuardProxy{
		prepared: pq,
		worm:     worm,
		backend:  backend,
		nowFn:    time.Now,
	}, nil
}

// EvaluateAndProxy executes the full L7 AI Guard enforcement sequence:
// 1. In-memory prompt-injection scan and HIPAA/GLBA PHI/NPI redaction (zero raw custody).
// 2. Pre-compiled OPA Rego v1 decision evaluation.
// 3. On block: persist hash-only WORM audit receipt and return HTTP 403 (or 503 if WORM fails).
// 4. On allow/redact: resolve regional PSC/PrivateLink + CMEK route and invoke private model backend.
// 5. Commit hash-only S3 COMPLIANCE WORM receipt BEFORE returning model output.
// 6. If S3 WORM fails: FAIL CLOSED with HTTP 503, discard model response, keep Merkle head unchanged.
func (p *AIGuardProxy) EvaluateAndProxy(ctx context.Context, req InferenceRequest) (*InferenceResponse, int, error) {
	inspection := redact.InspectAndSanitize(req.Prompt)

	opaInput := map[string]any{
		"edge_verified":             req.EdgeVerified,
		"edge_iccid":                strings.TrimSpace(req.EdgeICCID),
		"edge_imei":                 strings.TrimSpace(req.EdgeIMEI),
		"wif_subject":               strings.TrimSpace(req.WIFSubject),
		"wif_ttl_seconds":           req.WIFTTLSeconds,
		"model_id":                  strings.TrimSpace(req.ModelID),
		"sovereign_scope":           strings.TrimSpace(req.SovereignScope),
		"data_residency_region":     strings.TrimSpace(req.DataResidencyRegion),
		"cmek_key_arn":              strings.TrimSpace(req.CMEKKeyARN),
		"prompt_injection_detected": inspection.PromptInjectionDetected,
		"sensitive_entity_count":    inspection.SensitiveEntityCount,
	}

	rs, err := p.prepared.Eval(ctx, rego.EvalInput(opaInput))
	if err != nil {
		return nil, http.StatusInternalServerError, fmt.Errorf("opa eval failed: %w", err)
	}
	if len(rs) == 0 || len(rs[0].Expressions) == 0 {
		return nil, http.StatusInternalServerError, errors.New("opa eval returned empty result set")
	}

	action, allowed, violations, err := parseDecision(rs[0].Expressions[0].Value)
	if err != nil {
		return nil, http.StatusInternalServerError, err
	}

	nowUTC := p.nowFn().UTC()

	// Blocked by OPA Rego v1 guardrails -> never invoke upstream model.
	if !allowed {
		auditPayload := attestation.InferenceAuditPayload{
			EdgeICCID:            strings.TrimSpace(req.EdgeICCID),
			EdgeIMEI:             strings.TrimSpace(req.EdgeIMEI),
			WIFSubject:           strings.TrimSpace(req.WIFSubject),
			WIFTTLSeconds:        req.WIFTTLSeconds,
			SovereignScope:       strings.TrimSpace(req.SovereignScope),
			DataResidencyRegion:  strings.TrimSpace(req.DataResidencyRegion),
			ModelID:              strings.TrimSpace(req.ModelID),
			RoutedEndpoint:       "BLOCKED_BEFORE_ROUTING",
			CMEKKeyARN:           strings.TrimSpace(req.CMEKKeyARN),
			Action:               ActionBlockInference,
			Allowed:              false,
			PromptSHA256:         inspection.PromptSHA256,
			SanitizedSHA256:      inspection.SanitizedSHA256,
			RedactedEntities:     inspection.RedactedEntities,
			SensitiveEntityCount: inspection.SensitiveEntityCount,
			Violations:           violations,
			DecidedAtUTC:         nowUTC,
		}

		receipt, wormErr := p.worm.WriteReceipt(ctx, auditPayload)
		if wormErr != nil {
			resp := &InferenceResponse{
				HTTPStatus:           http.StatusServiceUnavailable,
				Action:               ActionFailClosedAuditUnavailable,
				Allowed:              false,
				FailClosedAborted:    true,
				ErrorMessage:         fmt.Sprintf("fail-closed abort: S3 COMPLIANCE WORM write failed: %v", wormErr),
				PromptSHA256:         inspection.PromptSHA256,
				SanitizedSHA256:      inspection.SanitizedSHA256,
				RedactedEntities:     inspection.RedactedEntities,
				SensitiveEntityCount: inspection.SensitiveEntityCount,
				Violations:           violations,
			}
			return resp, http.StatusServiceUnavailable, wormErr
		}

		resp := &InferenceResponse{
			HTTPStatus:           http.StatusForbidden,
			Action:               ActionBlockInference,
			Allowed:              false,
			FailClosedAborted:    false,
			PromptSHA256:         inspection.PromptSHA256,
			SanitizedSHA256:      inspection.SanitizedSHA256,
			RedactedEntities:     inspection.RedactedEntities,
			SensitiveEntityCount: inspection.SensitiveEntityCount,
			Violations:           violations,
			Receipt:              receipt,
		}
		return resp, http.StatusForbidden, nil
	}

	// Defense-in-depth smart router verification (region + model + CMEK).
	routeTarget, err := router.Resolve(req.SovereignScope, req.DataResidencyRegion, req.ModelID, req.CMEKKeyARN)
	if err != nil {
		return nil, http.StatusForbidden, err
	}

	// Forward ONLY the sanitized prompt to the private Vertex AI / Bedrock endpoint.
	modelOutput, err := p.backend.Invoke(ctx, routeTarget, inspection.SanitizedPrompt)
	if err != nil {
		return nil, http.StatusBadGateway, fmt.Errorf("model backend invocation failed: %w", err)
	}
	respSum := sha256.Sum256([]byte(modelOutput))
	respSHA256 := hex.EncodeToString(respSum[:])

	auditPayload := attestation.InferenceAuditPayload{
		EdgeICCID:            strings.TrimSpace(req.EdgeICCID),
		EdgeIMEI:             strings.TrimSpace(req.EdgeIMEI),
		WIFSubject:           strings.TrimSpace(req.WIFSubject),
		WIFTTLSeconds:        req.WIFTTLSeconds,
		SovereignScope:       routeTarget.SovereignScope,
		DataResidencyRegion:  routeTarget.Region,
		ModelID:              routeTarget.ModelID,
		RoutedEndpoint:       routeTarget.EndpointURL,
		CMEKKeyARN:           routeTarget.CMEKKeyARN,
		Action:               action,
		Allowed:              true,
		PromptSHA256:         inspection.PromptSHA256,
		SanitizedSHA256:      inspection.SanitizedSHA256,
		ResponseSHA256:       respSHA256,
		RedactedEntities:     inspection.RedactedEntities,
		SensitiveEntityCount: inspection.SensitiveEntityCount,
		Violations:           []attestation.ViolationRecord{},
		DecidedAtUTC:         nowUTC,
	}

	// Fail-closed rule: S3 COMPLIANCE WORM attestation MUST succeed before returning model output.
	receipt, wormErr := p.worm.WriteReceipt(ctx, auditPayload)
	if wormErr != nil {
		// Explicitly discard model output and return HTTP 503.
		resp := &InferenceResponse{
			HTTPStatus:           http.StatusServiceUnavailable,
			Action:               ActionFailClosedAuditUnavailable,
			Allowed:              false,
			FailClosedAborted:    true,
			ErrorMessage:         fmt.Sprintf("fail-closed 503 abort: S3 COMPLIANCE WORM write failed, model response discarded: %v", wormErr),
			ModelResponse:        "",
			PromptSHA256:         inspection.PromptSHA256,
			SanitizedSHA256:      inspection.SanitizedSHA256,
			RedactedEntities:     inspection.RedactedEntities,
			SensitiveEntityCount: inspection.SensitiveEntityCount,
			RouteTarget:          routeTarget,
			Violations: []attestation.ViolationRecord{
				{
					Control:   "SEC-17a-4 / FFIEC-AUDIT-01",
					Guardrail: "worm_attestation_commit",
					Reason:    "Immutable S3 Object Lock COMPLIANCE write failed: response discarded to guarantee zero unlogged AI inference",
				},
			},
		}
		return resp, http.StatusServiceUnavailable, wormErr
	}

	resp := &InferenceResponse{
		HTTPStatus:           http.StatusOK,
		Action:               action,
		Allowed:              true,
		FailClosedAborted:    false,
		ModelResponse:        modelOutput,
		SanitizedPrompt:      inspection.SanitizedPrompt,
		PromptSHA256:         inspection.PromptSHA256,
		SanitizedSHA256:      inspection.SanitizedSHA256,
		ResponseSHA256:       respSHA256,
		RedactedEntities:     inspection.RedactedEntities,
		SensitiveEntityCount: inspection.SensitiveEntityCount,
		RouteTarget:          routeTarget,
		Violations:           []attestation.ViolationRecord{},
		Receipt:              receipt,
	}
	return resp, http.StatusOK, nil
}

// ServeHTTP exposes the AI Guard L7 proxy over HTTP JSON (POST only).
func (p *AIGuardProxy) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "method not allowed: use POST"})
		return
	}

	var req InferenceRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": fmt.Sprintf("invalid json payload: %v", err)})
		return
	}

	resp, statusCode, err := p.EvaluateAndProxy(r.Context(), req)
	if resp == nil {
		w.WriteHeader(statusCode)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
		return
	}

	w.WriteHeader(statusCode)
	_ = json.NewEncoder(w).Encode(resp)
}

func parseDecision(raw any) (string, bool, []attestation.ViolationRecord, error) {
	m, ok := raw.(map[string]any)
	if !ok {
		return "", false, nil, fmt.Errorf("unexpected opa decision type %T", raw)
	}
	action, _ := m["action"].(string)
	allowed, _ := m["allow"].(bool)

	violations := make([]attestation.ViolationRecord, 0)
	if rawViolations, exists := m["violations"]; exists && rawViolations != nil {
		if slice, ok := rawViolations.([]any); ok {
			for _, item := range slice {
				if vm, ok := item.(map[string]any); ok {
					violations = append(violations, attestation.ViolationRecord{
						Control:   fmt.Sprint(vm["control"]),
						Guardrail: fmt.Sprint(vm["guardrail"]),
						Reason:    fmt.Sprint(vm["reason"]),
					})
				}
			}
		}
	}

	if action == "" {
		action = ActionBlockInference
	}
	return action, allowed, violations, nil
}
