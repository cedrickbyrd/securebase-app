terraform {
  required_version = ">= 1.5.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.30.0"
    }
  }
}

variable "gcp_project_id" {
  type        = string
  description = "Customer GCP Project ID hosting the Sovereign WORM Enclave"
}

variable "gcp_region" {
  type        = string
  description = "GCP Region for Cloud KMS and Locked WORM Bucket"
  default     = "us-central1"
}

variable "customer_environment" {
  type        = string
  description = "Target sovereign environment identifier (e.g., prod-finserv, prod-hipaa)"
  default     = "prod-sovereign"
}

variable "worm_retention_seconds" {
  type        = number
  description = "Immutable WORM retention floor in seconds (189216000s = 6 years for HIPAA/FFIEC; min 31536000s = 1 year)"
  default     = 189216000
  validation {
    condition     = var.worm_retention_seconds >= 31536000
    error_message = "WORM retention must be at least 31,536,000 seconds (365 days) for PCI-DSS 10.5.1 and SOC 2 CC7.2."
  }
}

variable "github_org_repo" {
  type        = string
  description = "Customer GitHub Org/Repo permitted via Workload Identity Federation (e.g., acme-bank/gcp-infra)"
}

provider "google" {
  project = var.gcp_project_id
  region  = var.gcp_region
}

data "google_project" "current" {
  project_id = var.gcp_project_id
}

# ------------------------------------------------------------------------------
# 1. Cloud KMS KeyRing, CMEK Encryption Key (90-Day Rotation) & Asymmetric Signer
#    Satisfies: FFIEC AIO 2.B, HIPAA § 164.312(a)(2)(iv), NIST 800-53 SC-28
# ------------------------------------------------------------------------------
resource "google_kms_key_ring" "sovereign_worm_keyring" {
  name     = "securebase-worm-kr-${var.customer_environment}"
  location = var.gcp_region
}

resource "google_kms_crypto_key" "sovereign_worm_cmek" {
  name                       = "securebase-worm-cmek-${var.customer_environment}"
  key_ring                   = google_kms_key_ring.sovereign_worm_keyring.id
  purpose                    = "ENCRYPT_DECRYPT"
  rotation_period            = "7776000s" # 90 days
  destroy_scheduled_duration = "2592000s" # 30-day destruction hold

  version_template {
    algorithm        = "GOOGLE_SYMMETRIC_ENCRYPTION"
    protection_level = "HSM"
  }

  labels = {
    managed_by      = "securebase-byoc"
    egress_boundary = "zero-egress-customer-sovereign"
  }
}

resource "google_kms_crypto_key" "sovereign_attestation_signer" {
  name                       = "securebase-attestation-signer-${var.customer_environment}"
  key_ring                   = google_kms_key_ring.sovereign_worm_keyring.id
  purpose                    = "ASYMMETRIC_SIGN"
  destroy_scheduled_duration = "2592000s"

  version_template {
    algorithm        = "RSA_SIGN_PSS_2048_SHA256"
    protection_level = "HSM"
  }

  labels = {
    managed_by = "securebase-byoc"
    purpose    = "worm-manifest-non-repudiation"
  }
}

# Grant Cloud Storage Service Agent permission to encrypt/decrypt with Customer CMEK
resource "google_kms_crypto_key_iam_member" "gcs_cmek_binding" {
  crypto_key_id = google_kms_crypto_key.sovereign_worm_cmek.id
  role          = "roles/cloudkms.cryptoKeyEncrypterDecrypter"
  member        = "serviceAccount:service-${data.google_project.current.number}@gs-project-accounts.iam.gserviceaccount.com"
}

# ------------------------------------------------------------------------------
# 2. Immutable GCP Cloud Storage WORM Vault (Bucket Lock Enforced)
#    Satisfies: PCI-DSS v4.0 Req 10.3.2 & 10.5.1, NIST 800-53 AU-9(3), HIPAA § 164.312(c)(1)
# ------------------------------------------------------------------------------
resource "google_storage_bucket" "sovereign_worm_vault" {
  name                        = "securebase-worm-${var.gcp_project_id}-${var.customer_environment}"
  location                    = var.gcp_region
  storage_class               = "STANDARD"
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  force_destroy               = false

  versioning {
    enabled = true
  }

  encryption {
    default_kms_key_name = google_kms_crypto_key.sovereign_worm_cmek.id
  }

  retention_policy {
    is_locked        = true
    retention_period = var.worm_retention_seconds
  }

  labels = {
    managed_by       = "securebase-byoc"
    compliance_vault = "gcp-bucket-lock-worm"
  }

  depends_on = [google_kms_crypto_key_iam_member.gcs_cmek_binding]
}

# ------------------------------------------------------------------------------
# 3. Zero-Static-Credential Workload Identity Federation (WIF) & Append-Only SA
#    Satisfies: SOC 2 CC6.1, NIST 800-53 AC-6 (Zero Service Account JSON Keys)
# ------------------------------------------------------------------------------
resource "google_service_account" "securebase_mcp_worm_writer" {
  account_id   = "sb-worm-writer-${var.customer_environment}"
  display_name = "SecureBase MCP Append-Only WORM Evidence Writer"
  description  = "Strictly scoped to roles/storage.objectCreator; cannot delete or mutate WORM evidence."
}

# Strictly Append-Only (objectCreator allows write only; forbids overwrite/delete)
resource "google_storage_bucket_iam_member" "worm_append_only_binding" {
  bucket = google_storage_bucket.sovereign_worm_vault.name
  role   = "roles/storage.objectCreator"
  member = "serviceAccount:${google_service_account.securebase_mcp_worm_writer.email}"
}

# Allow the writer SA to generate cryptographic signatures via Cloud KMS HSM Signer
resource "google_kms_crypto_key_iam_member" "worm_signer_binding" {
  crypto_key_id = google_kms_crypto_key.sovereign_attestation_signer.id
  role          = "roles/cloudkms.signerVerifier"
  member        = "serviceAccount:${google_service_account.securebase_mcp_worm_writer.email}"
}

resource "google_iam_workload_identity_pool" "github_pool" {
  workload_identity_pool_id = "sb-gh-pool-${var.customer_environment}"
  display_name              = "SecureBase GitHub Actions WIF Pool"
  disabled                  = false
}

resource "google_iam_workload_identity_pool_provider" "github_provider" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github_pool.workload_identity_pool_id
  workload_identity_pool_provider_id = "sb-gh-oidc-provider"
  display_name                       = "GitHub Actions OIDC Provider"

  attribute_mapping = {
    "google.subject"       = "assertion.sub"
    "attribute.actor"      = "assertion.actor"
    "attribute.repository" = "assertion.repository"
  }

  attribute_condition = "assertion.repository == '${var.github_org_repo}'"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account_iam_member" "wif_impersonation_binding" {
  service_account_id = google_service_account.securebase_mcp_worm_writer.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github_pool.name}/attribute.repository/${var.github_org_repo}"
}

output "gcp_worm_vault_bucket" {
  value       = google_storage_bucket.sovereign_worm_vault.url
  description = "Customer-custodied GCP Cloud Storage Bucket Lock WORM Vault URL"
}

output "gcp_sovereign_cmek_id" {
  value       = google_kms_crypto_key.sovereign_worm_cmek.id
  description = "Customer-custodied Cloud KMS HSM CMEK ID"
}

output "gcp_attestation_signer_key_id" {
  value       = google_kms_crypto_key.sovereign_attestation_signer.id
  description = "Customer-custodied Cloud KMS Asymmetric Signing Key ID"
}

output "gcp_wif_provider_name" {
  value       = google_iam_workload_identity_pool_provider.github_provider.name
  description = "Zero-key GCP Workload Identity Provider resource name for GitHub Actions"
}

output "gcp_worm_writer_service_account" {
  value       = google_service_account.securebase_mcp_worm_writer.email
  description = "Append-only WORM Writer Service Account Email"
}
