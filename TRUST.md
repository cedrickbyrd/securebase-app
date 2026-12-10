# 🛡️ SecureBase Security & Trust Center

**Zero-Trust Architecture, Verifiable Read-Only Access, and Evidentiary Integrity Across AWS & GCP**

SecureBase is engineered so your security, compliance, and legal teams can verify our exact access boundaries before connecting a single cloud environment. We collect governance metadata and security telemetry—**never customer application payloads, databases, or secrets.**

[🎯 Apply for 6-Month Executive Access](https://portal.securebase.tximhotep.com/pilot?utm_source=trust_center) | [📞 Request Architecture & BAA Review](https://securebase.tximhotep.com/contact?intent=security&utm_source=trust_center) | [💼 View Platform Pricing](./pricing.md)

---

## 1. Architectural Security Guarantees

* **Strict Metadata-Only Collection:** SecureBase inspects control-plane configurations, audit trails, and security posture findings. We explicitly exclude permissions to read S3/GCS object contents, query databases, decrypt KMS data keys, or retrieve secrets.
* **Keyless Cross-Cloud Authentication:**
  * **AWS:** Uses short-lived `sts:AssumeRole` sessions protected by a tenant-unique `sts:ExternalId` and enforced TLS (`aws:SecureTransport`).
  * **GCP:** Uses **Workload Identity Federation** bound to your organization's dedicated audit service account—zero static JSON keys are ever generated or stored.
* **Immutable Evidence Vaults (WORM):** Captured compliance snapshots and SHA-256 evidence manifests are encrypted with customer-dedicated KMS Customer Managed Keys (CMKs) and locked under Write-Once-Read-Many (WORM) retention policies (1, 3, 7, or 10 years by tier).
* **Cryptographic Standards:** All transport channels enforce TLS 1.3; cryptographic modules align with **NIST FIPS 140-3** standards following the September 21, 2026 FIPS 140-2 sunset for new federal procurements.

---

## 2. Multi-Cloud Permission Boundary Matrix

| Governance Domain | AWS Read-Only Telemetry | GCP Read-Only Telemetry | Explicitly Blocked (Both Clouds) |
| :--- | :--- | :--- | :--- |
| **Control Plane & Admin Audit** | CloudTrail (`LookupEvents`, `DescribeTrails`) | Cloud Audit Logs (`logging.logEntries.list`, `logging.sinks.get`) | Modifying trails/sinks, deleting logs, or reading raw S3/GCS log objects |
| **Resource Inventory & Drift** | AWS Config (`GetResourceConfigHistory`, `DescribeComplianceByConfigRule`) | Cloud Asset Inventory (`cloudasset.assets.listResource`) & Org Policies | Modifying resource states, org policies, or triggering auto-remediation |
| **Threat & Posture Findings** | Security Hub & GuardDuty (`GetFindings`) | Security Command Center (`securitycenter.findings.list`) | Archiving, muting, or modifying active security findings |
| **Identity & Access Governance** | IAM, Access Analyzer & IAM Identity Center | Cloud IAM, Service Account Keys, Workload Identity & VPC Service Controls | Creating/deleting users, roles, service accounts, keys, or policies |
| **Encryption & Backup Vaults** | KMS metadata, S3 Object Lock & AWS Backup vault status | Cloud KMS metadata, GCS Bucket Lock & SSL Policies | Reading S3/GCS objects (`s3:GetObject` / `storage.objects.get`), `kms:Decrypt`, or Secret Manager values |

---

## 3. Verifiable Policy Artifacts

* **AWS Permissions Policy:** [`./policies/securebase-audit-role.json`](./policies/securebase-audit-role.json) *(Includes explicit `Deny` block on `s3:GetObject`, `kms:Decrypt`, `secretsmanager:GetSecretValue`, and database reads)*
* **AWS Trust Policy:** [`./policies/securebase-trust-policy.json`](./policies/securebase-trust-policy.json)
* **GCP Custom IAM Role:** [`./policies/securebase-gcp-audit-role.yaml`](./policies/securebase-gcp-audit-role.yaml)
* **GCP Workload Identity Binding:** [`./policies/securebase-gcp-wif-binding.sh`](./policies/securebase-gcp-wif-binding.sh)

---

## 4. Compliance, Privacy & HIPAA BAA

* **HIPAA Business Associate Agreement (BAA):** Included at no additional cost on all **Healthcare Tier** ($15,000/mo; $7,500/mo pilot) and eligible **Government Tier** deployments. Standard BAA templates are available upon request prior to pilot kickoff.
* **Data Residency & Tenant Isolation:** Single-tenant logical isolation is standard across all tiers; dedicated single-tenant infrastructure and air-gapped planning are available on **Government** and **Enterprise Custom** engagements.
* **Sub-Processor Transparency:** SecureBase runs exclusively on SOC 2 Type II and ISO 27001 certified cloud infrastructure with zero third-party ad-tech or external analytics trackers inside the governance portal.

---

*Last Updated: December 9, 2026 | Questions? [Contact Governance Security Advisory](https://securebase.tximhotep.com/contact?intent=security&utm_source=trust_footer)*
