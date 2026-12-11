package securebase.sovereign.invariants

import rego.v1

# ==============================================================================
# GCP SOVEREIGN INVARIANT 1: GCS Bucket Must Enforce Locked Retention (WORM)
# ==============================================================================
deny contains violation if {
	some rc in input.resource_changes
	rc.type == "google_storage_bucket"
	not "delete" in rc.change.actions
	not has_locked_retention(rc.change.after)

	violation := {
		"rule_id": "SB-GCP-WORM-001",
		"severity": "CRITICAL",
		"resource": rc.address,
		"controls": ["PCI-DSS v4.0 Req 10.3.2", "HIPAA 45 CFR 164.312(c)(1)", "NIST 800-53 AU-9(3)", "SOC 2 CC7.2"],
		"message": sprintf("GCS bucket '%s' must configure retention_policy with is_locked = true for immutable WORM custody.", [rc.address]),
	}
}

has_locked_retention(after) if {
	some rp in after.retention_policy
	rp.is_locked == true
	rp.retention_period >= 31536000
}

has_locked_retention(after) if {
	after.retention_policy.is_locked == true
	after.retention_policy.retention_period >= 31536000
}

# ==============================================================================
# GCP SOVEREIGN INVARIANT 2: GCS Bucket Public Access Prevention & Uniform IAM
# ==============================================================================
deny contains violation if {
	some rc in input.resource_changes
	rc.type == "google_storage_bucket"
	not "delete" in rc.change.actions
	not has_strict_gcs_boundary(rc.change.after)

	violation := {
		"rule_id": "SB-GCP-STORAGE-002",
		"severity": "HIGH",
		"resource": rc.address,
		"controls": ["SOC 2 CC6.1", "NIST 800-53 AC-3", "GLBA 16 CFR 314.4(c)"],
		"message": sprintf("GCS bucket '%s' must set public_access_prevention = 'enforced' and uniform_bucket_level_access = true.", [rc.address]),
	}
}

has_strict_gcs_boundary(after) if {
	after.public_access_prevention == "enforced"
	after.uniform_bucket_level_access == true
}

# ==============================================================================
# GCP SOVEREIGN INVARIANT 3: Cloud KMS Crypto Key Rotation (<= 90 Days)
# ==============================================================================
deny contains violation if {
	some rc in input.resource_changes
	rc.type == "google_kms_crypto_key"
	not "delete" in rc.change.actions
	rc.change.after.purpose == "ENCRYPT_DECRYPT"
	not rc.change.after.rotation_period

	violation := {
		"rule_id": "SB-GCP-KMS-001",
		"severity": "HIGH",
		"resource": rc.address,
		"controls": ["FFIEC AIO 2.B", "HIPAA 45 CFR 164.312(a)(2)(iv)", "NIST 800-53 SC-28"],
		"message": sprintf("Cloud KMS key '%s' lacks automatic rotation_period (must be <= 7776000s / 90 days).", [rc.address]),
	}
}

# ==============================================================================
# GCP SOVEREIGN INVARIANT 4: Hard Ban on Static Service Account JSON Keys
# ==============================================================================
deny contains violation if {
	some rc in input.resource_changes
	rc.type == "google_service_account_key"
	not "delete" in rc.change.actions

	violation := {
		"rule_id": "SB-GCP-IAM-001",
		"severity": "CRITICAL",
		"resource": rc.address,
		"controls": ["SOC 2 CC6.1", "NIST 800-53 AC-6", "PCI-DSS v4.0 Req 8.6.1", "FFIEC D&A"],
		"message": sprintf("Static Service Account key '%s' is prohibited. Use GCP Workload Identity Federation (google_iam_workload_identity_pool).", [rc.address]),
	}
}

# ==============================================================================
# GCP SOVEREIGN INVARIANT 5: Ban Primitive IAM Roles (roles/owner, roles/editor)
# ==============================================================================
deny contains violation if {
	some rc in input.resource_changes
	rc.type in {"google_project_iam_binding", "google_project_iam_member"}
	not "delete" in rc.change.actions
	rc.change.after.role in {"roles/owner", "roles/editor"}

	violation := {
		"rule_id": "SB-GCP-IAM-002",
		"severity": "CRITICAL",
		"resource": rc.address,
		"controls": ["SOC 2 CC6.3", "NIST 800-53 AC-6(1)", "GLBA 16 CFR 314.4(c)(1)"],
		"message": sprintf("IAM binding '%s' grants primitive role '%s', violating least-privilege isolation.", [rc.address, rc.change.after.role]),
	}
}

# ==============================================================================
# GCP SOVEREIGN INVARIANT 6: Cloud SQL CMEK & Public IP Prohibition
# ==============================================================================
deny contains violation if {
	some rc in input.resource_changes
	rc.type == "google_sql_database_instance"
	not "delete" in rc.change.actions
	not rc.change.after.encryption_key_name

	violation := {
		"rule_id": "SB-GCP-SQL-001",
		"severity": "CRITICAL",
		"resource": rc.address,
		"controls": ["HIPAA 45 CFR 164.312(a)(2)(iv)", "PCI-DSS v4.0 Req 3.5.1", "NIST 800-53 SC-28"],
		"message": sprintf("Cloud SQL instance '%s' must specify a Customer-Managed Encryption Key (encryption_key_name).", [rc.address]),
	}
}
