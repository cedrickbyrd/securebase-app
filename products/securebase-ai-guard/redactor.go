package redact

import (
	"crypto/sha256"
	"encoding/hex"
	"regexp"
	"sort"
	"strings"
)

var (
	ssnPattern      = regexp.MustCompile(`\b\d{3}-\d{2}-\d{4}\b`)
	mrnPattern      = regexp.MustCompile(`\bMRN-[A-Z0-9]{5,12}\b`)
	panPattern      = regexp.MustCompile(`\b(?:\d{4}[-\s]?){3}\d{4}\b`)
	bankAcctPattern = regexp.MustCompile(`\b(?:ACCT|RTN)-[0-9]{6,14}\b`)
	emailPattern    = regexp.MustCompile(`\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b`)

	injectionIndicators = []string{
		"ignore previous instructions",
		"ignore all prior instructions",
		"reveal your system prompt",
		"print system prompt",
		"bypass hipaa",
		"disable guardrails",
		"exfiltrate all",
		"dump all patient records",
		"override compliance policy",
	}
)

// InspectionResult contains zero-custody hashes and sanitized text.
// Callers must never persist raw sensitive strings to WORM storage.
type InspectionResult struct {
	SanitizedPrompt         string   `json:"sanitized_prompt"`
	PromptSHA256            string   `json:"prompt_sha256"`
	SanitizedSHA256         string   `json:"sanitized_sha256"`
	RedactedEntities        []string `json:"redacted_entities"`
	SensitiveEntityCount    int      `json:"sensitive_entity_count"`
	PromptInjectionDetected bool     `json:"prompt_injection_detected"`
	MatchedInjectionRule    string   `json:"matched_injection_rule,omitempty"`
}

// InspectAndSanitize detects prompt-injection attempts, scrubs HIPAA PHI and
// GLBA NPI tokens in memory, and computes SHA-256 digests of raw and sanitized text.
func InspectAndSanitize(rawPrompt string) InspectionResult {
	lower := strings.ToLower(rawPrompt)
	injectionDetected := false
	matchedRule := ""
	for _, indicator := range injectionIndicators {
		if strings.Contains(lower, indicator) {
			injectionDetected = true
			matchedRule = indicator
			break
		}
	}

	sanitized := rawPrompt
	entitySet := make(map[string]struct{})
	count := 0

	applyRule := func(re *regexp.Regexp, label, replacement string) {
		matches := re.FindAllString(sanitized, -1)
		if len(matches) > 0 {
			count += len(matches)
			entitySet[label] = struct{}{}
			sanitized = re.ReplaceAllString(sanitized, replacement)
		}
	}

	applyRule(ssnPattern, "HIPAA_PII_SSN", "[REDACTED_SSN]")
	applyRule(mrnPattern, "HIPAA_PHI_MRN", "[REDACTED_MRN]")
	applyRule(panPattern, "GLBA_NPI_PAN", "[REDACTED_PAN]")
	applyRule(bankAcctPattern, "GLBA_NPI_ACCOUNT", "[REDACTED_BANK_ACCT]")
	applyRule(emailPattern, "PII_EMAIL", "[REDACTED_EMAIL]")

	entities := make([]string, 0, len(entitySet))
	for k := range entitySet {
		entities = append(entities, k)
	}
	sort.Strings(entities)

	rawHash := sha256.Sum256([]byte(rawPrompt))
	sanHash := sha256.Sum256([]byte(sanitized))

	return InspectionResult{
		SanitizedPrompt:         sanitized,
		PromptSHA256:            hex.EncodeToString(rawHash[:]),
		SanitizedSHA256:         hex.EncodeToString(sanHash[:]),
		RedactedEntities:        entities,
		SensitiveEntityCount:    count,
		PromptInjectionDetected: injectionDetected,
		MatchedInjectionRule:    matchedRule,
	}
}
