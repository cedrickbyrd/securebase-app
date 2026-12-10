import { jsPDF } from 'jspdf';
import {
  CloudProvider,
  ComplianceFramework,
  GuardrailControl,
  ProspectBriefProfile,
} from '../types/securebase';

interface GeneratePdfParams {
  profile: ProspectBriefProfile;
  frameworkName: ComplianceFramework;
  cloudProvider: CloudProvider;
  complianceScore: number;
  guardrails: GuardrailControl[];
}

export function downloadRemediationPdf({
  profile,
  frameworkName,
  cloudProvider,
  complianceScore,
  guardrails,
}: GeneratePdfParams): string {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const cloudLabel = cloudProvider === 'gcp' ? 'Google Cloud (GCP)' : 'Amazon Web Services (AWS)';
  const vaultUri = cloudProvider === 'gcp' ? profile.gcpVaultUri : profile.awsVaultUri;
  const kmsUri = cloudProvider === 'gcp' ? profile.gcpKmsKeyUri : profile.awsKmsKeyArn;
  const generatedIso = new Date().toISOString();

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('SecureBase by TxImhotep LLC', margin, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${profile.organizationName} | ${frameworkName} Automated Remediation & Posture Brief`,
    margin,
    y
  );

  y += 14;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);

  // Executive Posture Summary
  y += 24;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Executive Posture & Zero-Data-Custody Attestation', margin, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(
    `Primary Cloud Control Plane: ${cloudLabel} (with multi-cloud GCP + AWS parity)\n` +
      `Current ${frameworkName} Posture Score: ${complianceScore}%\n` +
      `Onboarding Footprint: <15 minutes (${profile.onboardingMinutes} min benchmark) via keyless 3600s WIF / OIDC\n` +
      `Data Custody Guarantee: ${profile.dataCustodyGuarantee}\n` +
      `Generated UTC: ${generatedIso}`,
    maxWidth
  );
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 14 + 16;

  // 7-Year WORM Vault Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Immutable 7-Year WORM Evidence Vault Receipt', margin, y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const wormLines = doc.splitTextToSize(
    `Receipt ID: ${profile.wormReceiptId}\n` +
      `Active Vault URI: ${vaultUri}\n` +
      `Lock Mechanism: ${
        cloudProvider === 'gcp'
          ? 'GCS Bucket Lock (7-Year Retention Policy)'
          : 'AWS S3 Object Lock (COMPLIANCE Mode, 7 Years)'
      }\n` +
      `Rotating KMS CMEK: ${kmsUri}`,
    maxWidth
  );
  doc.text(wormLines, margin, y);
  y += wormLines.length * 14 + 16;

  // 90-Day Drift Remediation Timeline Highlights
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('3. 90-Day Drift Detection & Automated HCL Remediation Log', margin, y);
  y += 18;

  const milestones = profile.timeline.filter((pt) => pt.milestoneId);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  for (const item of milestones) {
    const score = cloudProvider === 'gcp' ? item.gcpScore : item.awsScore;
    const block = doc.splitTextToSize(
      `[${item.milestoneLabel} - ${item.dateLabel}] Posture: ${score}% | ${item.driftTitle ?? ''}\n` +
        `Resolution: ${item.remediationAction ?? ''}`,
      maxWidth
    );
    doc.setTextColor(15, 23, 42);
    doc.text(block, margin, y);
    y += block.length * 13 + 8;
  }

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('4. Declarative Guardrails & Marketplace Procurement Track', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);

  for (const g of guardrails.slice(0, 5)) {
    if (y > 690) break;
    const line = doc.splitTextToSize(
      `- ${g.controlCode} [${g.status}] ${g.title} (${g.affectedTarget})`,
      maxWidth
    );
    doc.text(line, margin, y);
    y += line.length * 12 + 4;
  }

  y += 12;
  const offerNote = doc.splitTextToSize(
    `Procurement Path: Available via Google Cloud Marketplace Private Offer and AWS Marketplace CPPO. ` +
      `All artifacts are cryptographically sealed with zero customer payload custody.`,
    maxWidth
  );
  doc.setTextColor(30, 64, 175);
  doc.text(offerNote, margin, Math.min(y, 735));

  const fileName = `securebase-${profile.slug}-${frameworkName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}-remediation-brief.pdf`;
  doc.save(fileName);
  return fileName;
}
