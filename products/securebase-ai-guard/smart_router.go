package router

import (
	"errors"
	"fmt"
	"strings"
)

var (
	// ErrResidencyMismatch signals a requested region violates the sovereign enclave boundary.
	ErrResidencyMismatch = errors.New("data residency violation: target region not permitted for sovereign scope")
	// ErrMissingCMEK signals that customer-managed KMS encryption key isolation is missing.
	ErrMissingCMEK = errors.New("encryption violation: customer-managed KMS key ARN is required")
	// ErrUnapprovedModel signals that the requested LLM is outside the enterprise allowlist.
	ErrUnapprovedModel = errors.New("model governance violation: model is not on the sovereign allowlist")
)

// RouteTarget defines the isolated regional Private Service Connect / VPC endpoint.
type RouteTarget struct {
	SovereignScope string `json:"sovereign_scope"`
	Region         string `json:"region"`
	Provider       string `json:"provider"`
	EndpointURL    string `json:"endpoint_url"`
	ModelID        string `json:"model_id"`
	CMEKKeyARN     string `json:"cmek_key_arn"`
}

var regionalEndpoints = map[string]map[string]string{
	"securebase-us": {
		"us-east1":      "https://us-east1-aiplatform.p.googleapis.com/v1/projects/securebase-gcp-dev/locations/us-east1",
		"us-central1":   "https://us-central1-aiplatform.p.googleapis.com/v1/projects/securebase-gcp-dev/locations/us-central1",
		"us-east-1":     "https://bedrock-runtime.us-east-1.vpce.amazonaws.com",
		"us-gov-west-1": "https://bedrock-runtime.us-gov-west-1.vpce.amazonaws.com",
	},
	"securebase-euro": {
		"europe-west3": "https://europe-west3-aiplatform.p.googleapis.com/v1/projects/securebase-eu-prod/locations/europe-west3",
		"europe-west1": "https://europe-west1-aiplatform.p.googleapis.com/v1/projects/securebase-eu-prod/locations/europe-west1",
		"eu-central-1": "https://bedrock-runtime.eu-central-1.vpce.amazonaws.com",
	},
	"securebase-asia": {
		"asia-southeast1": "https://asia-southeast1-aiplatform.p.googleapis.com/v1/projects/securebase-ap-prod/locations/asia-southeast1",
		"asia-northeast1": "https://asia-northeast1-aiplatform.p.googleapis.com/v1/projects/securebase-ap-prod/locations/asia-northeast1",
		"ap-southeast-1":  "https://bedrock-runtime.ap-southeast-1.vpce.amazonaws.com",
	},
}

var modelProviders = map[string]string{
	"vertex-gemini-2.5-pro":      "GCP_VERTEX_AI_PSC",
	"vertex-gemini-2.5-flash":    "GCP_VERTEX_AI_PSC",
	"bedrock-claude-3.7-sonnet":  "AWS_BEDROCK_PRIVATELINK",
	"bedrock-titan-text-premier": "AWS_BEDROCK_PRIVATELINK",
}

// Resolve enforces regional residency, approved model allowlisting, and CMEK isolation.
func Resolve(scope, region, modelID, cmekKeyARN string) (*RouteTarget, error) {
	cleanScope := strings.TrimSpace(scope)
	cleanRegion := strings.TrimSpace(region)
	cleanModel := strings.TrimSpace(modelID)
	cleanCMEK := strings.TrimSpace(cmekKeyARN)

	if cleanCMEK == "" {
		return nil, ErrMissingCMEK
	}

	providerName, modelOK := modelProviders[cleanModel]
	if !modelOK {
		return nil, fmt.Errorf("%w: %q", ErrUnapprovedModel, cleanModel)
	}

	scopeMap, scopeOK := regionalEndpoints[cleanScope]
	if !scopeOK {
		return nil, fmt.Errorf("%w: unknown scope %q", ErrResidencyMismatch, cleanScope)
	}

	endpoint, regionOK := scopeMap[cleanRegion]
	if !regionOK {
		return nil, fmt.Errorf("%w: region %q not allowed in %q", ErrResidencyMismatch, cleanRegion, cleanScope)
	}

	return &RouteTarget{
		SovereignScope: cleanScope,
		Region:         cleanRegion,
		Provider:       providerName,
		EndpointURL:    endpoint,
		ModelID:        cleanModel,
		CMEKKeyARN:     cleanCMEK,
	}, nil
}
