import {
  ComplianceFramework,
  FrameworkSlug,
  ProspectBriefProfile,
  ProspectSlug,
  TimelineDayPoint,
} from '../types/securebase';

function buildNinetyDayTimeline(
  day24Drift: string,
  day24Fix: string,
  day58Drift: string,
  day58Fix: string
): TimelineDayPoint[] {
  const points: TimelineDayPoint[] = [];
  const startDate = new Date('2026-09-12T00:00:00Z');

  for (let day = 1; day <= 90; day += 1) {
    const d = new Date(startDate.getTime() + (day - 1) * 86400000);
    const dateLabel = d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

    let gcpScore = 98;
    let awsScore = 96;

    if (day < 15) {
      gcpScore = 84 + Math.floor(day * 0.9);
      awsScore = 82 + Math.floor(day * 0.85);
    } else if (day === 24) {
      gcpScore = 89;
      awsScore = 87;
    } else if (day === 25) {
      gcpScore = 97;
      awsScore = 95;
    } else if (day === 58) {
      gcpScore = 91;
      awsScore = 89;
    } else if (day === 59) {
      gcpScore = 98;
      awsScore = 97;
    } else if (day >= 75) {
      gcpScore = 99;
      awsScore = 98;
    }

    if (day === 24) {
      points.push({
        day,
        dateLabel,
        gcpScore,
        awsScore,
        milestoneId: 'day-24-drift',
        milestoneLabel: 'Day 24 Drift',
        driftTitle: day24Drift,
        remediationAction: day24Fix,
        remediatedInSeconds: 18,
      });
    } else if (day === 58) {
      points.push({
        day,
        dateLabel,
        gcpScore,
        awsScore,
        milestoneId: 'day-58-drift',
        milestoneLabel: 'Day 58 Drift',
        driftTitle: day58Drift,
        remediationAction: day58Fix,
        remediatedInSeconds: 14,
      });
    } else if (day === 90) {
      points.push({
        day,
        dateLabel,
        gcpScore: 99,
        awsScore: 98,
        milestoneId: 'today',
        milestoneLabel: 'Today',
        driftTitle: 'Continuous Posture Verified',
        remediationAction: 'All preventive org policies and 7-year WORM vault locks active.',
        remediatedInSeconds: 0,
      });
    } else {
      points.push({
        day,
        dateLabel,
        gcpScore,
        awsScore,
      });
    }
  }

  return points;
}

export const FRAMEWORK_SLUG_TO_NAME: Record<FrameworkSlug, ComplianceFramework> = {
  ffiec: 'FFIEC',
  hipaa: 'HIPAA',
  txdob: 'Texas DOB',
  soc2: 'SOC 2 Type II',
  fedramp: 'FedRAMP Moderate',
  pci: 'PCI-DSS v4.0',
};

export const PROSPECT_PROFILES: Record<ProspectSlug, ProspectBriefProfile> = {
  cnb: {
    slug: 'cnb',
    organizationName: 'Citizens National Bank',
    sectorLabel: 'Regional Banking & Financial Services',
    cityLabel: 'Texas Examination Readiness',
    defaultFramework: 'ffiec',
    headline: '90-Day FFIEC Cloud Posture & Automated Remediation Brief',
    subheadline:
      'Eliminate manual examination screenshots across Google Cloud and AWS with zero customer data custody, <15-minute keyless WIF/OIDC onboarding (3600s cap), and a 7-year immutable WORM evidence vault.',
    dataCustodyGuarantee:
      'Zero Customer Data Custody · Read-only metadata & IAM posture scopes · Zero access to core banking payloads',
    onboardingMinutes: 12,
    wormRetentionYears: 7,
    wormReceiptId: 'WORM-CNB-FFIEC-20261210-9F4A',
    gcpVaultUri: 'gs://sb-worm-vault-cnb-us-south1/ffiec-evidence-2026/',
    awsVaultUri: 's3://sb-worm-vault-cnb-us-east-1/ffiec-evidence-2026/',
    gcpKmsKeyUri: 'projects/cnb-sec-vault/locations/us-south1/keyRings/ffiec/cryptoKeys/worm-cmek-v4',
    awsKmsKeyArn: 'arn:aws:kms:us-east-1:410293847561:key/89a2c4f1-ffiec-cmek',
    timeline: buildNinetyDayTimeline(
      'Unencrypted GCS / S3 examination staging bucket policy detected',
      'Applied uniform bucket-level access, GCS Bucket Lock / S3 Object Lock, and CMEK enforcement via Terraform HCL.',
      'Over-permissive service account key > 90 days in core-ledger folder',
      'Revoked static key and enforced 3600s Workload Identity Federation (WIF) / AWS OIDC role assumption.'
    ),
  },
  parkland: {
    slug: 'parkland',
    organizationName: 'Parkland Health',
    sectorLabel: 'Healthcare System · Dallas, TX',
    cityLabel: 'HIPAA Security Rule (45 CFR 164.312)',
    defaultFramework: 'hipaa',
    headline: 'Zero-PHI HIPAA 164.312 Multi-Cloud Remediation & Audit Brief',
    subheadline:
      'Agentless compliance enforcement across Google Cloud and AWS via keyless 3600s WIF/OIDC federation—zero access to ePHI or storage payloads—sealing cryptographic audit proof into an immutable 7-year WORM vault.',
    dataCustodyGuarantee:
      'Zero ePHI Access · Read-only control-plane metadata scopes · Zero storage payload inspection',
    onboardingMinutes: 11,
    wormRetentionYears: 7,
    wormReceiptId: 'WORM-PKL-HIPAA-20261210-7C1E',
    gcpVaultUri: 'gs://sb-worm-vault-parkland-us-central1/hipaa-164312/',
    awsVaultUri: 's3://sb-worm-vault-parkland-us-west-2/hipaa-164312/',
    gcpKmsKeyUri: 'projects/parkland-sec-vault/locations/us-central1/keyRings/hipaa/cryptoKeys/phi-cmek-v4',
    awsKmsKeyArn: 'arn:aws:kms:us-west-2:738291047562:key/44b19a0c-hipaa-cmek',
    timeline: buildNinetyDayTimeline(
      'VPC Service Controls / Security Group egress rule missing TLS 1.2+ boundary',
      'Enforced VPC-SC perimeter + TLS 1.2+ transport policy and logged immutable WORM receipt.',
      'Cloud SQL / RDS automated backup retention dropped below HIPAA 6-year threshold',
      'Restored KMS-encrypted automated snapshot policy and locked retention via Org Policy / SCP.'
    ),
  },
  enterprise: {
    slug: 'enterprise',
    organizationName: 'Multi-Cloud Enterprise Evaluation',
    sectorLabel: 'Regulated Enterprise Landing Zone',
    cityLabel: 'Google Cloud + AWS Parity Sandbox',
    defaultFramework: 'ffiec',
    headline: 'Multi-Cloud Zero-Custody Compliance & Automated Drift Remediation',
    subheadline:
      'Unified control-plane governance across Google Cloud Organizations and AWS Organizations using keyless 3600s WIF/OIDC, declarative Terraform HCL guardrails, and a 7-year WORM vault.',
    dataCustodyGuarantee:
      'Zero Customer Data Custody · Keyless 3600s WIF/OIDC · Read-only metadata inspection only',
    onboardingMinutes: 14,
    wormRetentionYears: 7,
    wormReceiptId: 'WORM-ENT-MULTI-20261210-3D8B',
    gcpVaultUri: 'gs://sb-worm-vault-ent-us-east1/audit-ledger/',
    awsVaultUri: 's3://sb-worm-vault-ent-us-east-1/audit-ledger/',
    gcpKmsKeyUri: 'projects/ent-sec-vault/locations/us-east1/keyRings/core/cryptoKeys/worm-cmek',
    awsKmsKeyArn: 'arn:aws:kms:us-east-1:104829103842:key/19c4d2e0-ent-cmek',
    timeline: buildNinetyDayTimeline(
      'Public storage ACL exception attempted in staging workload project',
      'Blocked via preventive GCP Org Policy (constraints/storage.publicAccessPrevention) & AWS S3 Public Access Block SCP.',
      'KMS CMEK key rotation interval exceeded 90-day policy threshold',
      'Applied 90-day automatic CMEK rotation schedule and exported signed WORM verification bundle.'
    ),
  },
  txdob: {
    slug: 'txdob',
    organizationName: 'Texas Licensed Money Transmitter & DASP',
    sectorLabel: 'Texas Department of Banking (DOB)',
    cityLabel: '7 TAC §33.35 · 31 CFR §1022 · TX HB 1666',
    defaultFramework: 'txdob',
    headline: 'Texas DOB Examiner Readiness & HB 1666 Verifiable Evidence Brief',
    subheadline:
      'Closes the 5 regulatory gaps SOC 2 tools miss—delivering 5-year immutable transaction records, FinCEN CTR/SAR BSA IDs, CIP/EDD logs, and HB 1666 wallet segregation signed with rotating KMS CMEK.',
    dataCustodyGuarantee:
      'Cryptographic Evidence Provenance · KMS-signed examiner exports · 5-Yr / 7-Yr WORM retention lock',
    onboardingMinutes: 13,
    wormRetentionYears: 7,
    wormReceiptId: 'WORM-TXDOB-MT-20261210-5A2F',
    gcpVaultUri: 'gs://sb-worm-vault-txdob-us-south1/examiner-pack/',
    awsVaultUri: 's3://sb-worm-vault-txdob-us-east-1/examiner-pack/',
    gcpKmsKeyUri: 'projects/txim-sec-vault/locations/us-south1/keyRings/txdob/cryptoKeys/examiner-seal',
    awsKmsKeyArn: 'arn:aws:kms:us-east-1:289104726190:key/tx-dob-examiner-seal',
    timeline: buildNinetyDayTimeline(
      'Structuring detection window flagged unindexed FinCEN BSA tracking ID in AML collector',
      'Ran detect_structuring() & check_ctr_filing_compliance() and sealed CTR/SAR proof in WORM vault.',
      'DASP operational treasury sweep drifted near HB 1666 customer segregated wallet boundary',
      'Enforced on-chain segregation guardrail and exported 1:1 custody proof signed with KMS.'
    ),
  },
};
