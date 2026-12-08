package securebase.ai.guard

import rego.v1

# SecureBase AI Guard (Priority 1) - L7 Inference & Payload Governance Overlay
# Sits at the seam between SecureBase Edge (securebase-mvno) and SecureBase Cloud.
# Enforces SIM/IMEI identity binding, ephemeral WIF TTL (<= 3600s), model allowlists,
# regional data residency with KMS CMEK isolation, prompt-injection blocking, and
# HIPAA/GLBA PHI/NPI redaction prior to Vertex AI or AWS Bedrock forwarding.

approved_models := {
	"vertex-gemini-2.5-pro",
	"vertex-gemini-2.5-flash",
	"bedrock-claude-3.7-sonnet",
	"bedrock-titan-text-premier",
}

allowed_scope_regions := {
	"securebase-us": {"us-east1", "us-central1", "us-east-1", "us-gov-west-1"},
	"securebase-euro": {"europe-west3", "europe-west1", "eu-central-1"},
	"securebase-asia": {"asia-southeast1", "asia-northeast1", "ap-southeast-1"},
}

default allow := false

default action := "BLOCK_INFERENCE"

allow if {
	edge_identity_verified
	wif_token_valid
	model_approved
	residency_and_cmek_valid
	no_prompt_injection
}

action := "PERMIT_MODEL_FORWARD" if {
	allow
	object.get(input, "sensitive_entity_count", 0) == 0
}

action := "REDACT_AND_FORWARD" if {
	allow
	object.get(input, "sensitive_entity_count", 0) > 0
}

decision := {
	"action": action,
	"allow": allow,
	"violations": violations,
}

# Guardrail 1: Bound Edge Hardware Identity (ICCID + IMEI verified upstream)
edge_identity_verified if {
	input.edge_verified == true
	is_string(input.edge_iccid)
	is_string(input.edge_imei)
	count(trim_space(input.edge_iccid)) > 0
	count(trim_space(input.edge_imei)) > 0
}

# Guardrail 2: Keyless Ephemeral WIF/OIDC Token (1s <= TTL <= 3600s)
wif_token_valid if {
	is_string(input.wif_subject)
	count(trim_space(input.wif_subject)) > 0
	is_number(input.wif_ttl_seconds)
	input.wif_ttl_seconds > 0
	input.wif_ttl_seconds <= 3600
}

# Guardrail 3: Approved Sovereign Enterprise Model Allowlist
model_approved if {
	is_string(input.model_id)
	input.model_id in approved_models
}

# Guardrail 4: Regional Data Residency + Customer-Managed KMS Key (CMEK)
residency_and_cmek_valid if {
	is_string(input.sovereign_scope)
	is_string(input.data_residency_region)
	regions := allowed_scope_regions[input.sovereign_scope]
	input.data_residency_region in regions
	is_string(input.cmek_key_arn)
	count(trim_space(input.cmek_key_arn)) > 0
}

# Guardrail 5: Prompt-Injection / Jailbreak Block
no_prompt_injection if {
	input.prompt_injection_detected == false
}

# Structured Regulatory Violations
violations contains v if {
	not edge_identity_verified
	v := {
		"control": "FFIEC-AIO-04 / NIST-IA-3",
		"guardrail": "edge_hardware_identity",
		"reason": "Edge hardware identity binding missing or unverified: valid ICCID, IMEI, and upstream XDP verification are required",
	}
}

violations contains v if {
	not wif_token_valid
	v := {
		"control": "NIST-AC-17 / NIST-SC-10",
		"guardrail": "ephemeral_wif_ttl",
		"reason": sprintf("Ephemeral WIF token invalid or TTL=%v exceeds 3600s ceiling", [object.get(input, "wif_ttl_seconds", 0)]),
	}
}

violations contains v if {
	not model_approved
	v := {
		"control": "FFIEC-AI-01 / SOC2-CC6.1",
		"guardrail": "model_allowlist",
		"reason": sprintf("Model '%v' is not on the sovereign enterprise allowlist", [object.get(input, "model_id", "")]),
	}
}

violations contains v if {
	not residency_and_cmek_valid
	v := {
		"control": "HIPAA-164.312-E1 / DORA-RES-01",
		"guardrail": "residency_and_cmek",
		"reason": sprintf("Residency or CMEK isolation failed: scope='%v' region='%v'", [object.get(input, "sovereign_scope", ""), object.get(input, "data_residency_region", "")]),
	}
}

violations contains v if {
	not no_prompt_injection
	v := {
		"control": "FFIEC-AI-02 / OWASP-LLM01",
		"guardrail": "prompt_injection_shield",
		"reason": "Prompt-injection or data-exfiltration pattern detected: inference blocked before model execution",
	}
}
