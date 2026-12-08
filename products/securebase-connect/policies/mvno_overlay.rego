package securebase.mvno.overlay

import rego.v1

# SecureBase Sovereign Connect - Policy-Before-Packet Session Overlay
# Evaluates cellular session posture prior to kernel-space eBPF XDP forwarding.
# Defaults strictly to quarantine unless all five statutory guardrails pass.

us_domestic_mccs := {"310", "311", "312", "313", "316"}

approved_apn_prefix := "securebase."

default allow := false

default action := "QUARANTINE"

allow if {
	public_breakout_disabled
	tunnel_up
	imei_verified
	private_apn_valid
	us_residency_valid
}

action := "PERMIT_XDP_FORWARD" if {
	allow
}

decision := {
	"action": action,
	"allow": allow,
	"violations": violations,
}

# Guardrail 1: Disabled public internet breakout (FFIEC-AIO-04 / NIST-SC-7)
public_breakout_disabled if {
	input.public_breakout == false
}

# Guardrail 2: Active VPG / IPsec / BGP tunnel state (NIST-AC-17)
tunnel_up if {
	input.tunnel_state == "UP"
}

# Guardrail 3: Hardware IMEI binding when enforce_imei_lock is true (HIPAA-164.312-D)
imei_verified if {
	input.enforce_imei_lock != true
}

imei_verified if {
	input.enforce_imei_lock == true
	is_string(input.imei)
	is_string(input.expected_imei)
	count(trim_space(input.imei)) > 0
	count(trim_space(input.expected_imei)) > 0
	input.imei == input.expected_imei
}

# Guardrail 4: Approved private APN prefix starting with "securebase." (HIPAA-164.312-E1)
private_apn_valid if {
	is_string(input.apn)
	startswith(input.apn, approved_apn_prefix)
	count(trim_space(input.apn)) > count(approved_apn_prefix)
}

# Guardrail 5: Domestic US MCC residency when require_us_residency is true
us_residency_valid if {
	input.require_us_residency != true
}

us_residency_valid if {
	input.require_us_residency == true
	is_string(input.mcc)
	input.mcc in us_domestic_mccs
}

# Structured Violation Findings (deterministic set)
violations contains v if {
	not public_breakout_disabled
	v := {
		"control": "FFIEC-AIO-04 / NIST-SC-7",
		"guardrail": "public_breakout_disabled",
		"reason": "Public internet breakout is enabled or unverified: VPG and Private APN must disable internet gateway egress",
	}
}

violations contains v if {
	not tunnel_up
	v := {
		"control": "NIST-AC-17",
		"guardrail": "tunnel_state_up",
		"reason": sprintf("Sovereign VPC tunnel state is '%v': active UP tunnel is required before XDP forwarding", [object.get(input, "tunnel_state", "MISSING")]),
	}
}

violations contains v if {
	not imei_verified
	v := {
		"control": "HIPAA-164.312-D",
		"guardrail": "hardware_imei_lock",
		"reason": sprintf("Hardware IMEI lock failed: reported='%v' expected='%v'", [object.get(input, "imei", ""), object.get(input, "expected_imei", "")]),
	}
}

violations contains v if {
	not private_apn_valid
	v := {
		"control": "HIPAA-164.312-E1",
		"guardrail": "approved_private_apn",
		"reason": sprintf("APN '%v' is not an approved private profile: must begin with 'securebase.'", [object.get(input, "apn", "")]),
	}
}

violations contains v if {
	not us_residency_valid
	v := {
		"control": "FFIEC-GEO-01 / NIST-SC-7",
		"guardrail": "us_mcc_residency",
		"reason": sprintf("MCC '%v' violates domestic US residency requirement: allowed MCCs are 310, 311, 312, 313, 316", [object.get(input, "mcc", "")]),
	}
}
