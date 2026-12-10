package securebase.ai.guard_test

import data.securebase.ai.guard
import rego.v1

valid_ai_input := {
	"edge_verified": true,
	"edge_iccid": "89014103211118510720",
	"edge_imei": "356938035643809",
	"wif_subject": "spiffe://securebase.tximhotep.com/ns/banking/sa/atm-copilot",
	"wif_ttl_seconds": 1800,
	"sovereign_scope": "securebase-us",
	"data_residency_region": "us-east1",
	"model_id": "vertex-gemini-2.5-pro",
	"cmek_key_arn": "projects/securebase-gcp-dev/locations/us-east1/keyRings/ai-guard/cryptoKeys/cmek-us",
	"prompt_injection_detected": false,
	"sensitive_entity_count": 0,
}

test_permit_clean_inference if {
	res := guard.decision with input as valid_ai_input
	res.allow == true
	res.action == "PERMIT_MODEL_FORWARD"
	count(res.violations) == 0
}

test_redact_and_forward_when_phi_or_npi_detected if {
	payload := object.union(valid_ai_input, {"sensitive_entity_count": 2})
	res := guard.decision with input as payload
	res.allow == true
	res.action == "REDACT_AND_FORWARD"
	count(res.violations) == 0
}

test_block_prompt_injection if {
	payload := object.union(valid_ai_input, {"prompt_injection_detected": true})
	res := guard.decision with input as payload
	res.allow == false
	res.action == "BLOCK_INFERENCE"
	count(res.violations) == 1
	some v in res.violations
	v.control == "FFIEC-AI-02 / OWASP-LLM01"
	v.guardrail == "prompt_injection_shield"
}

test_block_cross_border_residency_mismatch if {
	payload := object.union(valid_ai_input, {
		"sovereign_scope": "securebase-us",
		"data_residency_region": "europe-west3",
	})
	res := guard.decision with input as payload
	res.allow == false
	res.action == "BLOCK_INFERENCE"
	some v in res.violations
	v.control == "HIPAA-164.312-E1 / DORA-RES-01"
	v.guardrail == "residency_and_cmek"
}

test_block_missing_cmek_key if {
	payload := object.union(valid_ai_input, {"cmek_key_arn": "   "})
	res := guard.decision with input as payload
	res.allow == false
	res.action == "BLOCK_INFERENCE"
	some v in res.violations
	v.guardrail == "residency_and_cmek"
}

test_block_wif_ttl_exceeding_3600_seconds if {
	payload := object.union(valid_ai_input, {"wif_ttl_seconds": 3601})
	res := guard.decision with input as payload
	res.allow == false
	res.action == "BLOCK_INFERENCE"
	some v in res.violations
	v.control == "NIST-AC-17 / NIST-SC-10"
	v.guardrail == "ephemeral_wif_ttl"
}

test_block_unverified_edge_identity if {
	payload := object.union(valid_ai_input, {"edge_verified": false})
	res := guard.decision with input as payload
	res.allow == false
	res.action == "BLOCK_INFERENCE"
	some v in res.violations
	v.control == "FFIEC-AIO-04 / NIST-IA-3"
	v.guardrail == "edge_hardware_identity"
}

test_block_unapproved_model if {
	payload := object.union(valid_ai_input, {"model_id": "public-unvetted-llm"})
	res := guard.decision with input as payload
	res.allow == false
	res.action == "BLOCK_INFERENCE"
	some v in res.violations
	v.control == "FFIEC-AI-01 / SOC2-CC6.1"
	v.guardrail == "model_allowlist"
}

test_permit_euro_and_asia_residency_scopes if {
	euPayload := object.union(valid_ai_input, {
		"sovereign_scope": "securebase-euro",
		"data_residency_region": "europe-west3",
	})
	guard.action == "PERMIT_MODEL_FORWARD" with input as euPayload

	asiaPayload := object.union(valid_ai_input, {
		"sovereign_scope": "securebase-asia",
		"data_residency_region": "asia-southeast1",
	})
	guard.action == "PERMIT_MODEL_FORWARD" with input as asiaPayload
}

test_block_multiple_simultaneous_violations if {
	payload := {
		"edge_verified": false,
		"edge_iccid": "",
		"edge_imei": "",
		"wif_subject": "",
		"wif_ttl_seconds": 7200,
		"sovereign_scope": "securebase-us",
		"data_residency_region": "ap-southeast-1",
		"model_id": "shadow-model",
		"cmek_key_arn": "",
		"prompt_injection_detected": true,
		"sensitive_entity_count": 3,
	}
	res := guard.decision with input as payload
	res.allow == false
	res.action == "BLOCK_INFERENCE"
	count(res.violations) == 5
}
