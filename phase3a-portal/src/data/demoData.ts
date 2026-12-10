import { OrgEnvironment, OrgEnvironmentId } from '../types/securebase';

export const INITIAL_ENVIRONMENTS: Record<OrgEnvironmentId, OrgEnvironment> = {
  'regulated-fed': {
    id: 'regulated-fed',
    name: 'Regulated Financial & Public Sector Org',
    gcpOrgId: 'org-491028374615',
    awsOrgId: 'o-7x92k4m8pq',
    gcpRegion: 'us-south1',
    awsRegion: 'us-east-1',
    primaryFrameworks: ['FFIEC', 'FedRAMP Moderate', 'SOC 2 Type II', 'CIS Benchmark'],
    units: {
      gcp: [
        {
          id: 'gcp-u-1',
          unitId: 'prj-sb-org-bootstrap-01',
          name: 'txim-gcp-org-seed',
          hierarchyNode: 'Organization Root',
          primaryRegion: 'us-south1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '1 min ago',
        },
        {
          id: 'gcp-u-2',
          unitId: 'prj-sb-sec-kms-vault',
          name: 'txim-security-kms-vault',
          hierarchyNode: 'Security Folder',
          primaryRegion: 'us-south1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '1 min ago',
        },
        {
          id: 'gcp-u-3',
          unitId: 'prj-sb-worm-archive-7yr',
          name: 'txim-worm-log-archive',
          hierarchyNode: 'Security Folder',
          primaryRegion: 'us-south1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '2 min ago',
        },
        {
          id: 'gcp-u-4',
          unitId: 'prj-sb-vpc-sc-perimeter',
          name: 'txim-shared-vpc-sc',
          hierarchyNode: 'Infrastructure Folder',
          primaryRegion: 'us-south1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 1,
          lastSynced: '3 min ago',
        },
        {
          id: 'gcp-u-5',
          unitId: 'prj-sb-prod-core-banking',
          name: 'txim-prod-regulated-core',
          hierarchyNode: 'Workloads Folder',
          primaryRegion: 'us-south1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 1,
          lastSynced: '1 min ago',
        },
        {
          id: 'gcp-u-6',
          unitId: 'prj-sb-stage-enclave',
          name: 'txim-staging-enclave',
          hierarchyNode: 'Workloads Folder',
          primaryRegion: 'us-south1',
          baselineVersion: '2026.3',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: false,
          openFindings: 2,
          lastSynced: '5 min ago',
        },
      ],
      aws: [
        {
          id: 'aws-u-1',
          unitId: '104829103842',
          name: 'txim-org-management',
          hierarchyNode: 'Root / Management OU',
          primaryRegion: 'us-east-1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '2 min ago',
        },
        {
          id: 'aws-u-2',
          unitId: '289104726190',
          name: 'txim-security-tooling',
          hierarchyNode: 'Security OU',
          primaryRegion: 'us-east-1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '2 min ago',
        },
        {
          id: 'aws-u-3',
          unitId: '391048571029',
          name: 'txim-log-archive',
          hierarchyNode: 'Security OU',
          primaryRegion: 'us-east-1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '3 min ago',
        },
        {
          id: 'aws-u-4',
          unitId: '410293847561',
          name: 'txim-shared-network',
          hierarchyNode: 'Infrastructure OU',
          primaryRegion: 'us-east-1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 1,
          lastSynced: '4 min ago',
        },
        {
          id: 'aws-u-5',
          unitId: '592837461092',
          name: 'txim-prod-regulated-core',
          hierarchyNode: 'Workloads OU',
          primaryRegion: 'us-east-1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 1,
          lastSynced: '1 min ago',
        },
        {
          id: 'aws-u-6',
          unitId: '684920193847',
          name: 'txim-staging-enclave',
          hierarchyNode: 'Workloads OU',
          primaryRegion: 'us-east-1',
          baselineVersion: '2026.3',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: false,
          openFindings: 2,
          lastSynced: '6 min ago',
        },
      ],
    },
    guardrails: [
      {
        id: 'gr-1',
        controlCode: 'SB-ORG-001',
        title: 'Enforce keyless 3600s WIF / OIDC federation and block static service keys',
        category: 'Identity & Access',
        frameworks: ['FFIEC', 'FedRAMP Moderate', 'SOC 2 Type II', 'CIS Benchmark'],
        status: 'Passing',
        severity: 'High',
        affectedTarget: 'Organization Root (GCP + AWS)',
        affectedResourceUri:
          'organizations/491028374615/policies/iam.disableServiceAccountKeyCreation',
        region: 'global',
        description:
          'Preventive Organization Policy / SCP blocks long-lived static key creation and mandates ephemeral 3600-second Workload Identity Federation (GCP WIF) and IAM OIDC tokens.',
        remediationSummary: 'Keyless 3600s federation verified across all member projects and accounts.',
        gcpHclSnippet: `resource "google_org_policy_policy" "disable_sa_keys" {
  name   = "organizations/\${var.gcp_org_id}/policies/iam.disableServiceAccountKeyCreation"
  parent = "organizations/\${var.gcp_org_id}"
  spec {
    rules { enforce = "TRUE" }
  }
}`,
        awsHclSnippet: `resource "aws_organizations_policy_attachment" "deny_static_iam_keys" {
  policy_id = aws_organizations_policy.enforce_oidc_3600s.id
  target_id = aws_organizations_organizational_unit.workloads.id
}`,
        lastEvaluated: '2026-12-10 11:12 UTC',
      },
      {
        id: 'gr-2',
        controlCode: 'SB-WRM-014',
        title: 'Lock 7-year immutable WORM audit vault with rotating KMS CMEK',
        category: 'Encryption & KMS',
        frameworks: ['FFIEC', 'FedRAMP Moderate', 'SOC 2 Type II'],
        status: 'Drift Detected',
        severity: 'High',
        affectedTarget: 'txim-shared-vpc-sc / txim-shared-network',
        affectedResourceUri: 'gs://sb-worm-vault-ent-us-south1/audit-ledger/',
        region: 'us-south1 / us-east-1',
        description:
          'Staging replication sink bucket is missing locked retention_policy (GCS Bucket Lock) / Object Lock Compliance mode paired with customer-managed KMS key rotation.',
        remediationSummary:
          'Attach 7-year (220752000s) Bucket Lock / S3 Object Lock and bind rotating KMS CMEK.',
        gcpHclSnippet: `resource "google_storage_bucket" "worm_audit_vault" {
  name                        = "sb-worm-vault-ent-us-south1"
  location                    = "US-SOUTH1"
  uniform_bucket_level_access = true
  retention_policy {
    is_locked        = true
    retention_period = 220752000
  }
  encryption {
    default_kms_key_name = google_kms_crypto_key.worm_cmek.id
  }
}`,
        awsHclSnippet: `resource "aws_s3_bucket_object_lock_configuration" "worm_audit_vault" {
  bucket = aws_s3_bucket.worm_audit_vault.id
  rule {
    default_retention {
      mode  = "COMPLIANCE"
      years = 7
    }
  }
}`,
        lastEvaluated: '2026-12-10 11:09 UTC',
      },
      {
        id: 'gr-3',
        controlCode: 'SB-DET-021',
        title: 'Enable Security Command Center Premium / GuardDuty across staging enclave',
        category: 'Detective Telemetry',
        frameworks: ['FFIEC', 'FedRAMP Moderate', 'SOC 2 Type II'],
        status: 'Critical',
        severity: 'High',
        affectedTarget: 'txim-staging-enclave',
        affectedResourceUri: 'projects/prj-sb-stage-enclave/locations/global/sccSettings',
        region: 'us-south1 / us-east-1',
        description:
          'Newly onboarded staging enclave project/account is missing delegated threat detection subscription in Security Command Center / GuardDuty.',
        remediationSummary:
          'Enroll txim-staging-enclave into delegated Security Command Center & GuardDuty administrator.',
        gcpHclSnippet: `resource "google_scc_organization_custom_module" "enclave_guard" {
  organization     = var.gcp_org_id
  display_name     = "securebase_enclave_telemetry"
  enablement_state = "ENABLED"
}`,
        awsHclSnippet: `resource "aws_guardduty_member" "staging_enclave" {
  account_id                 = "684920193847"
  detector_id                = aws_guardduty_detector.delegated_admin.id
  email                      = "secops-alerts@example.invalid"
  invite                     = true
  disable_email_notification = true
}`,
        lastEvaluated: '2026-12-10 11:04 UTC',
      },
      {
        id: 'gr-4',
        controlCode: 'SB-NET-019',
        title: 'Block public storage access & require VPC Service Controls / IMDSv2',
        category: 'Network Perimeter',
        frameworks: ['FFIEC', 'CIS Benchmark', 'FedRAMP Moderate'],
        status: 'Drift Detected',
        severity: 'Medium',
        affectedTarget: 'txim-prod-regulated-core',
        affectedResourceUri: 'accessPolicies/99102837/servicePerimeters/regulated_core',
        region: 'us-south1 / us-east-1',
        description:
          'One workload egress bridge lacks strict VPC-SC perimeter enforcement / IMDSv2 HttpTokens=required metadata guard.',
        remediationSummary:
          'Enforce VPC Service Controls perimeter and ec2:MetadataHttpTokens=required.',
        gcpHclSnippet: `resource "google_access_context_manager_service_perimeter" "core" {
  parent = "accessPolicies/\${var.access_policy_id}"
  name   = "accessPolicies/\${var.access_policy_id}/servicePerimeters/regulated_core"
  title  = "Regulated Core VPC-SC"
}`,
        awsHclSnippet: `metadata_options {
  http_endpoint               = "enabled"
  http_tokens                 = "required"
  http_put_response_hop_limit = 1
}`,
        lastEvaluated: '2026-12-10 11:01 UTC',
      },
      {
        id: 'gr-5',
        controlCode: 'SB-ENC-008',
        title: 'Enforce 90-day rotating Cloud KMS CMEK / AWS KMS across storage & logs',
        category: 'Encryption & KMS',
        frameworks: ['FFIEC', 'HIPAA', 'FedRAMP Moderate', 'CIS Benchmark'],
        status: 'Passing',
        severity: 'High',
        affectedTarget: 'All Regulated Projects & Accounts (6)',
        affectedResourceUri:
          'projects/prj-sb-sec-kms-vault/locations/us-south1/keyRings/ffiec/cryptoKeys/worm-cmek',
        region: 'us-south1 / us-east-1',
        description:
          'Customer-managed encryption keys rotate automatically every 90 days (7776000s) with destroy_scheduled_duration locked.',
        remediationSummary: 'Automatic KMS CMEK rotation verified.',
        gcpHclSnippet: `resource "google_kms_crypto_key" "worm_cmek" {
  name            = "worm-cmek-v4"
  key_ring        = google_kms_key_ring.ffiec.id
  rotation_period = "7776000s"
}`,
        awsHclSnippet: `resource "aws_kms_key" "worm_cmek" {
  description             = "SecureBase WORM & Log Archive CMK"
  enable_key_rotation     = true
  rotation_period_in_days = 90
}`,
        lastEvaluated: '2026-12-10 11:14 UTC',
      },
      {
        id: 'gr-6',
        controlCode: 'SB-DET-003',
        title: 'Enforce organization-wide Cloud Audit Logs & CloudTrail digest validation',
        category: 'Preventive Org Policy',
        frameworks: ['FFIEC', 'SOC 2 Type II', 'CIS Benchmark', 'FedRAMP Moderate'],
        status: 'Passing',
        severity: 'High',
        affectedTarget: 'txim-worm-log-archive / txim-log-archive',
        affectedResourceUri: 'organizations/491028374615/sinks/securebase-worm-sink',
        region: 'global',
        description:
          'Aggregated organization audit sink streams Admin Read, Data Read metadata, and System Event logs into the 7-year WORM vault.',
        remediationSummary: 'Organization log sink & SHA-256 digest validation active.',
        gcpHclSnippet: `resource "google_logging_organization_sink" "worm_sink" {
  name             = "securebase-worm-sink"
  org_id           = var.gcp_org_id
  destination      = "storage.googleapis.com/\${google_storage_bucket.worm_audit_vault.name}"
  include_children = true
}`,
        awsHclSnippet: `resource "aws_cloudtrail" "org_trail" {
  name                       = "securebase-org-trail"
  is_organization_trail      = true
  is_multi_region_trail      = true
  enable_log_file_validation = true
}`,
        lastEvaluated: '2026-12-10 11:15 UTC',
      },
    ],
    iamPrincipals: [
      {
        id: 'iam-1',
        name: 'SecureBase-WIF-ReadOnly-Evaluator',
        type: 'WIF / OIDC Federation',
        scope: 'GCP Org 491028374615 · AWS Org o-7x92k4m8pq',
        mfaEnforced: true,
        sessionDurationSeconds: 3600,
        lastActivity: '6 min ago',
        privilegeLevel: 'External Auditor',
        riskFlag: 'Compliant',
      },
      {
        id: 'iam-2',
        name: 'Platform-WorkloadDeploy-WIF',
        type: 'WIF / OIDC Federation',
        scope: 'Workloads Folder & OU',
        mfaEnforced: true,
        sessionDurationSeconds: 3600,
        lastActivity: '24 min ago',
        privilegeLevel: 'Workload Deploy',
        riskFlag: 'Compliant',
      },
      {
        id: 'iam-3',
        name: 'FFIEC-Examiner-ReadOnly-Role',
        type: 'Cross-Account / Project Role',
        scope: 'Security & WORM Archive Vaults',
        mfaEnforced: true,
        sessionDurationSeconds: 3600,
        lastActivity: '2 hr ago',
        privilegeLevel: 'External Auditor',
        riskFlag: 'Compliant',
      },
      {
        id: 'iam-4',
        name: 'LegacyCoreBatch-StaticKey',
        type: 'Service Identity',
        scope: 'txim-staging-enclave',
        mfaEnforced: false,
        sessionDurationSeconds: 43200,
        lastActivity: '19 days ago',
        privilegeLevel: 'Organization Admin',
        riskFlag: 'Keyless Migration Needed',
      },
    ],
    evidenceItems: [
      {
        id: 'ev-1',
        packageName: 'FFIEC-IT-Exam-Cloud-Governance-Ledger',
        framework: 'FFIEC',
        controlRange: 'D1.G.Au, D2.PC.Im, D3.DC.An, D5.DR.De',
        collectedAt: '2026-12-10 10:30 UTC',
        artifactCount: 48,
        sha256Prefix: '9f84b2c1e07a...4419',
        gcpBucketUri: 'gs://sb-worm-vault-ent-us-south1/ffiec/exam-ledger.json',
        awsBucketUri: 's3://sb-worm-vault-ent-us-east-1/ffiec/exam-ledger.json',
        status: 'Verified',
      },
      {
        id: 'ev-2',
        packageName: 'SOC2-TypeII-Continuous-Change-Log',
        framework: 'SOC 2 Type II',
        controlRange: 'CC6.1, CC6.6, CC7.2, CC8.1',
        collectedAt: '2026-12-10 08:00 UTC',
        artifactCount: 118,
        sha256Prefix: '3a71d904c2b8...882a',
        gcpBucketUri: 'gs://sb-worm-vault-ent-us-south1/soc2/change-log.json',
        awsBucketUri: 's3://sb-worm-vault-ent-us-east-1/soc2/change-log.json',
        status: 'Verified',
      },
      {
        id: 'ev-3',
        packageName: 'FedRAMP-Moderate-AC-AU-Control-Snapshot',
        framework: 'FedRAMP Moderate',
        controlRange: 'AC-2, AC-6, AU-2, AU-9, SC-28',
        collectedAt: '2026-12-10 06:00 UTC',
        artifactCount: 64,
        sha256Prefix: 'c409e12b7d31...10fe',
        gcpBucketUri: 'gs://sb-worm-vault-ent-us-south1/fedramp/ac-au.json',
        awsBucketUri: 's3://sb-worm-vault-ent-us-east-1/fedramp/ac-au.json',
        status: 'Verified',
      },
    ],
    activityLog: [
      {
        id: 'act-1',
        timestamp: '11:14 UTC',
        actor: 'SecureBase WIF Guardrail Engine',
        action: 'Verified 3600s ephemeral token cap across GCP & AWS',
        target: 'org-491028374615 / o-7x92k4m8pq',
        outcome: 'Enforced',
      },
      {
        id: 'act-2',
        timestamp: '11:04 UTC',
        actor: 'SCC / GuardDuty Aggregator',
        action: 'Flagged missing threat telemetry enrollment',
        target: 'txim-staging-enclave',
        outcome: 'Enforced',
      },
      {
        id: 'act-3',
        timestamp: '10:30 UTC',
        actor: '7-Year WORM Vault Sealer',
        action: 'Sealed cryptographic FFIEC examination bundle',
        target: 'gs://sb-worm-vault-ent-us-south1',
        outcome: 'Exported',
      },
    ],
  },
  'commercial-saas': {
    id: 'commercial-saas',
    name: 'Healthcare & Regulated SaaS Production',
    gcpOrgId: 'org-882019384712',
    awsOrgId: 'o-3m81p9w2za',
    gcpRegion: 'us-central1',
    awsRegion: 'us-west-2',
    primaryFrameworks: ['HIPAA', 'SOC 2 Type II', 'PCI-DSS v4.0'],
    units: {
      gcp: [
        {
          id: 'c-gcp-1',
          unitId: 'prj-health-org-root',
          name: 'health-gcp-org-seed',
          hierarchyNode: 'Organization Root',
          primaryRegion: 'us-central1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '1 min ago',
        },
        {
          id: 'c-gcp-2',
          unitId: 'prj-health-worm-vault',
          name: 'health-hipaa-worm-vault',
          hierarchyNode: 'Security Folder',
          primaryRegion: 'us-central1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '1 min ago',
        },
        {
          id: 'c-gcp-3',
          unitId: 'prj-health-phi-lake',
          name: 'health-hipaa-data-lake',
          hierarchyNode: 'Workloads Folder',
          primaryRegion: 'us-central1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 1,
          lastSynced: '2 min ago',
        },
      ],
      aws: [
        {
          id: 'c-aws-1',
          unitId: '812049581723',
          name: 'health-org-management',
          hierarchyNode: 'Root / Management OU',
          primaryRegion: 'us-west-2',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '1 min ago',
        },
        {
          id: 'c-aws-2',
          unitId: '920384756102',
          name: 'health-security-audit',
          hierarchyNode: 'Security OU',
          primaryRegion: 'us-west-2',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '1 min ago',
        },
        {
          id: 'c-aws-3',
          unitId: '738291047562',
          name: 'health-hipaa-data-lake',
          hierarchyNode: 'Workloads OU',
          primaryRegion: 'us-west-2',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 1,
          lastSynced: '2 min ago',
        },
      ],
    },
    guardrails: [
      {
        id: 'c-gr-1',
        controlCode: 'SB-HIP-164',
        title: 'Enforce zero-PHI metadata boundary and TLS 1.2+ CMEK on clinical buckets',
        category: 'Encryption & KMS',
        frameworks: ['HIPAA', 'SOC 2 Type II'],
        status: 'Passing',
        severity: 'High',
        affectedTarget: 'health-hipaa-data-lake',
        affectedResourceUri: 'gs://health-phi-enclave-usc1',
        region: 'us-central1 / us-west-2',
        description:
          'SecureBase operates with read-only control-plane metadata scopes only—zero access to ePHI objects—while enforcing TLS 1.2+ and rotating Cloud KMS CMEK.',
        remediationSummary: 'Zero-PHI metadata boundary and CMEK verified.',
        gcpHclSnippet: `resource "google_org_policy_policy" "require_cmek" {
  name   = "projects/\${var.project_id}/policies/gcp.restrictNonCmekServices"
  parent = "projects/\${var.project_id}"
  spec { rules { enforce = "TRUE" } }
}`,
        awsHclSnippet: `condition {
  test     = "Bool"
  variable = "aws:SecureTransport"
  values   = ["false"]
}`,
        lastEvaluated: '2026-12-10 11:12 UTC',
      },
      {
        id: 'c-gr-2',
        controlCode: 'SB-HIP-312',
        title: 'Lock 6-year+ HIPAA backup & WORM audit log retention',
        category: 'Encryption & KMS',
        frameworks: ['HIPAA', 'SOC 2 Type II'],
        status: 'Drift Detected',
        severity: 'Medium',
        affectedTarget: 'health-hipaa-data-lake',
        affectedResourceUri: 'projects/prj-health-phi-lake/instances/clinical-analytics-db',
        region: 'us-central1 / us-west-2',
        description:
          'Analytics replica snapshot retention window drifted to 7 days instead of the 7-year HIPAA immutable compliance vault baseline.',
        remediationSummary:
          'Enforce automated Cloud SQL / RDS backup retention and lock WORM audit vault.',
        gcpHclSnippet: `backup_configuration {
  enabled                        = true
  point_in_time_recovery_enabled = true
  transaction_log_retention_days = 7
}`,
        awsHclSnippet: `resource "aws_db_instance" "phi_analytics" {
  backup_retention_period = 35
  storage_encrypted       = true
  kms_key_id              = var.hipaa_rds_kms_arn
}`,
        lastEvaluated: '2026-12-10 11:05 UTC',
      },
    ],
    iamPrincipals: [
      {
        id: 'c-iam-1',
        name: 'SecureBase-HIPAA-ZeroPHI-WIF',
        type: 'WIF / OIDC Federation',
        scope: 'Read-only metadata scopes only',
        mfaEnforced: true,
        sessionDurationSeconds: 3600,
        lastActivity: '11 min ago',
        privilegeLevel: 'External Auditor',
        riskFlag: 'Compliant',
      },
      {
        id: 'c-iam-2',
        name: 'Clinical-WorkloadDeploy-WIF',
        type: 'WIF / OIDC Federation',
        scope: 'Workloads Folder & OU',
        mfaEnforced: true,
        sessionDurationSeconds: 3600,
        lastActivity: '34 min ago',
        privilegeLevel: 'Workload Deploy',
        riskFlag: 'Compliant',
      },
    ],
    evidenceItems: [
      {
        id: 'c-ev-1',
        packageName: 'HIPAA-164.312-Technical-Safeguards-Bundle',
        framework: 'HIPAA',
        controlRange: '45 CFR 164.312(a)(1), (b), (c)(1), (e)(1)',
        collectedAt: '2026-12-10 09:45 UTC',
        artifactCount: 54,
        sha256Prefix: '5d22a91f8e10...77b3',
        gcpBucketUri: 'gs://sb-worm-vault-parkland-us-central1/hipaa-164312/safeguards.json',
        awsBucketUri: 's3://sb-worm-vault-parkland-us-west-2/hipaa-164312/safeguards.json',
        status: 'Verified',
      },
    ],
    activityLog: [
      {
        id: 'c-act-1',
        timestamp: '11:12 UTC',
        actor: 'SecureBase WIF Evaluator',
        action: 'Confirmed zero-ePHI read-only metadata scope enforcement',
        target: 'health-hipaa-data-lake',
        outcome: 'Enforced',
      },
    ],
  },
  'sandbox-eval': {
    id: 'sandbox-eval',
    name: 'Multi-Cloud Sandbox Evaluation Org',
    gcpOrgId: 'org-551920481203',
    awsOrgId: 'o-9q44v2n1kx',
    gcpRegion: 'us-east1',
    awsRegion: 'us-east-2',
    primaryFrameworks: ['CIS Benchmark', 'SOC 2 Type II'],
    units: {
      gcp: [
        {
          id: 's-gcp-1',
          unitId: 'prj-eval-org-seed',
          name: 'eval-gcp-seed',
          hierarchyNode: 'Organization Root',
          primaryRegion: 'us-east1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '4 min ago',
        },
        {
          id: 's-gcp-2',
          unitId: 'prj-eval-sandbox-01',
          name: 'eval-developer-sandbox',
          hierarchyNode: 'Sandbox Folder',
          primaryRegion: 'us-east1',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 1,
          lastSynced: '4 min ago',
        },
      ],
      aws: [
        {
          id: 's-aws-1',
          unitId: '112233445566',
          name: 'eval-org-management',
          hierarchyNode: 'Root / Management OU',
          primaryRegion: 'us-east-2',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 0,
          lastSynced: '5 min ago',
        },
        {
          id: 's-aws-2',
          unitId: '223344556677',
          name: 'eval-developer-sandbox',
          hierarchyNode: 'Sandbox OU',
          primaryRegion: 'us-east-2',
          baselineVersion: '2026.4',
          policyEnforced: true,
          auditLogActive: true,
          threatDetectionEnabled: true,
          openFindings: 1,
          lastSynced: '5 min ago',
        },
      ],
    },
    guardrails: [
      {
        id: 's-gr-1',
        controlCode: 'SB-IAM-017',
        title: 'Replace 90+ day static credentials with 3600s WIF / OIDC federation',
        category: 'Identity & Access',
        frameworks: ['CIS Benchmark', 'SOC 2 Type II'],
        status: 'Critical',
        severity: 'High',
        affectedTarget: 'eval-developer-sandbox',
        affectedResourceUri: 'projects/prj-eval-sandbox-01/serviceAccounts/ci-legacy-runner',
        region: 'global',
        description:
          'Legacy CI service key has been active for 114 days without rotation; keyless 3600s WIF/OIDC federation is required.',
        remediationSummary:
          'Revoke static key and bind Workload Identity Pool / GitHub OIDC provider.',
        gcpHclSnippet: `resource "google_iam_workload_identity_pool_provider" "ci" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.pool.workload_identity_pool_id
  workload_identity_pool_provider_id = "ci-oidc-3600s"
}`,
        awsHclSnippet: `resource "aws_iam_openid_connect_provider" "github" {
  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
}`,
        lastEvaluated: '2026-12-10 10:55 UTC',
      },
    ],
    iamPrincipals: [
      {
        id: 's-iam-1',
        name: 'Sandbox-Developer-WIF',
        type: 'WIF / OIDC Federation',
        scope: 'Sandbox Folder & OU',
        mfaEnforced: true,
        sessionDurationSeconds: 3600,
        lastActivity: '1 hr ago',
        privilegeLevel: 'Workload Deploy',
        riskFlag: 'Compliant',
      },
      {
        id: 's-iam-2',
        name: 'eval-ci-legacy-runner',
        type: 'Service Identity',
        scope: 'eval-developer-sandbox',
        mfaEnforced: false,
        sessionDurationSeconds: 86400,
        lastActivity: '4 days ago',
        privilegeLevel: 'Organization Admin',
        riskFlag: 'Keyless Migration Needed',
      },
    ],
    evidenceItems: [
      {
        id: 's-ev-1',
        packageName: 'Sandbox-CIS-MultiCloud-Baseline-Check',
        framework: 'CIS Benchmark',
        controlRange: 'GCP 1.4-3.2 / AWS 1.12-3.1',
        collectedAt: '2026-12-10 07:00 UTC',
        artifactCount: 18,
        sha256Prefix: '8a11c029e5b1...30fa',
        gcpBucketUri: 'gs://sb-worm-vault-eval-use1/cis-baseline.json',
        awsBucketUri: 's3://sb-worm-vault-eval-use2/cis-baseline.json',
        status: 'Verified',
      },
    ],
    activityLog: [
      {
        id: 's-act-1',
        timestamp: '10:55 UTC',
        actor: 'IAM Access Analyzer',
        action: 'Flagged 114-day static key for 3600s WIF/OIDC replacement',
        target: 'eval-developer-sandbox',
        outcome: 'Enforced',
      },
    ],
  },
};
