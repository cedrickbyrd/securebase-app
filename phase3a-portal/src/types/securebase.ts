export type DemoView =
  | 'compliance'
  | 'examiner'
  | 'provenance'
  | 'tco'
  | 'overview'
  | 'accounts'
  | 'guardrails'
  | 'iam'
  | 'evidence'
  | 'terraform';

export type CloudProvider = 'gcp' | 'aws';

export type ProspectSlug = 'cnb' | 'parkland' | 'txdob' | 'enterprise';

export type FrameworkSlug = 'ffiec' | 'hipaa' | 'txdob' | 'soc2' | 'fedramp' | 'pci';

export type ProcurementTrack = 'pilot-14d' | 'gcp-private-offer' | 'aws-cppo';

export interface BuyerFunnelContext {
  sourceView: DemoView;
  recommendedSku?: string;
  preferredTrack?: ProcurementTrack;
  contextSummary?: string;
  estimatedNetSavingsUsd?: number;
  targetOverlay?: string;
}

export type OrgEnvironmentId = 'regulated-fed' | 'commercial-saas' | 'sandbox-eval';

export type ComplianceFramework =
  | 'FFIEC'
  | 'HIPAA'
  | 'Texas DOB'
  | 'SOC 2 Type II'
  | 'FedRAMP Moderate'
  | 'PCI-DSS v4.0'
  | 'CIS Benchmark';

export type GuardrailStatus = 'Passing' | 'Drift Detected' | 'Critical';

export type GuardrailSeverity = 'High' | 'Medium' | 'Low';

export interface CloudUnit {
  id: string;
  unitId: string;
  name: string;
  hierarchyNode: string;
  primaryRegion: string;
  baselineVersion: string;
  policyEnforced: boolean;
  auditLogActive: boolean;
  threatDetectionEnabled: boolean;
  openFindings: number;
  lastSynced: string;
}

export interface GuardrailControl {
  id: string;
  controlCode: string;
  title: string;
  category:
    | 'Preventive Org Policy'
    | 'Detective Telemetry'
    | 'Encryption & KMS'
    | 'Network Perimeter'
    | 'Identity & Access';
  frameworks: ComplianceFramework[];
  status: GuardrailStatus;
  severity: GuardrailSeverity;
  affectedTarget: string;
  affectedResourceUri: string;
  region: string;
  description: string;
  remediationSummary: string;
  gcpHclSnippet: string;
  awsHclSnippet: string;
  lastEvaluated: string;
}

export interface IamPrincipal {
  id: string;
  name: string;
  type: 'WIF / OIDC Federation' | 'Cross-Account / Project Role' | 'Service Identity';
  scope: string;
  mfaEnforced: boolean;
  sessionDurationSeconds: number;
  lastActivity: string;
  privilegeLevel: 'Organization Admin' | 'Workload Deploy' | 'External Auditor' | 'ReadOnly';
  riskFlag: 'Compliant' | 'Over-Privileged' | 'Keyless Migration Needed';
}

export interface AuditEvidenceItem {
  id: string;
  packageName: string;
  framework: ComplianceFramework;
  controlRange: string;
  collectedAt: string;
  artifactCount: number;
  sha256Prefix: string;
  gcpBucketUri: string;
  awsBucketUri: string;
  status: 'Verified' | 'Pending Refresh';
}

export interface TimelineDayPoint {
  day: number;
  dateLabel: string;
  gcpScore: number;
  awsScore: number;
  milestoneId?: 'day-24-drift' | 'day-58-drift' | 'today';
  milestoneLabel?: string;
  driftTitle?: string;
  remediationAction?: string;
  remediatedInSeconds?: number;
}

export interface ProspectBriefProfile {
  slug: ProspectSlug;
  organizationName: string;
  sectorLabel: string;
  cityLabel: string;
  defaultFramework: FrameworkSlug;
  headline: string;
  subheadline: string;
  dataCustodyGuarantee: string;
  onboardingMinutes: number;
  wormRetentionYears: number;
  wormReceiptId: string;
  gcpVaultUri: string;
  awsVaultUri: string;
  gcpKmsKeyUri: string;
  awsKmsKeyArn: string;
  timeline: TimelineDayPoint[];
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  outcome: 'Enforced' | 'Remediated' | 'Provisioned' | 'Exported';
}

export interface OrgEnvironment {
  id: OrgEnvironmentId;
  name: string;
  gcpOrgId: string;
  awsOrgId: string;
  gcpRegion: string;
  awsRegion: string;
  primaryFrameworks: ComplianceFramework[];
  units: Record<CloudProvider, CloudUnit[]>;
  guardrails: GuardrailControl[];
  iamPrincipals: IamPrincipal[];
  evidenceItems: AuditEvidenceItem[];
  activityLog: ActivityEvent[];
}

export interface TxTransactionRecord {
  id: string;
  txRef: string;
  senderToken: string;
  recipientCorridor: string;
  amountUsd: number;
  currency: string;
  channel: 'ACH' | 'Wire' | 'Instant Rail' | 'Stablecoin Settlement';
  recordedAtUtc: string;
  retentionLockYears: number;
  sha256Digest: string;
}

export interface TxAmlFilingRecord {
  id: string;
  filingType: 'CTR' | 'SAR';
  regulation: string;
  fincenBsaId: string;
  triggerAmountUsd: number;
  alertSource: 'Unit21' | 'Sardine' | 'Verafin';
  filedWithinWindow: boolean;
  disposition: 'Filed Timely' | 'Under EDD Review';
  filedAtUtc: string;
}

export interface TxCipRecord {
  id: string;
  customerRef: string;
  verificationMethod: 'Documentary + Biometric' | 'Non-Documentary KYC';
  provider: 'Alloy' | 'Socure' | 'Onfido';
  riskTier: 'Low' | 'Standard' | 'High' | 'PEP';
  eddCompleted: boolean;
  sanctionsScreenedAt: string;
}

export interface TxDigitalAssetWallet {
  id: string;
  asset: 'USDC' | 'BTC' | 'ETH';
  walletType: 'Customer Segregated Custody' | 'Operational Treasury';
  addressMasked: string;
  ledgerLiabilityUsd: number;
  onChainBalanceUsd: number;
  segregationStatus: 'Segregated (HB 1666 Compliant)';
  snapshotAtUtc: string;
}

export interface ProvenanceChainRecord {
  id: string;
  artifactTitle: string;
  sourceSystem: 'AWS IAM + Kubernetes OPA' | 'GCP WIF + GKE Policy' | 'Texas DOB Ledger';
  framework: ComplianceFramework;
  sha256Hash: string;
  kmsKeyId: string;
  kmsSignaturePrefix: string;
  grcTarget: 'Drata' | 'Vanta' | 'ServiceNow GRC';
  grcSyncStatus: 'Delivered & Verified' | 'Queued';
  anchoredAtUtc: string;
}
