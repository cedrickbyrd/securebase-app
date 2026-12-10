import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  Lock,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  FRAMEWORK_SLUG_TO_NAME,
  PROSPECT_PROFILES,
} from '../data/multicloudComplianceData';
import {
  BuyerFunnelContext,
  CloudProvider,
  FrameworkSlug,
  GuardrailControl,
  OrgEnvironment,
  ProspectSlug,
  TimelineDayPoint,
} from '../types/securebase';
import { downloadRemediationPdf } from '../utils/remediationPdf';

interface ComplianceProspectViewProps {
  cloudProvider: CloudProvider;
  onChangeCloudProvider: (provider: CloudProvider) => void;
  prospect: ProspectSlug;
  framework: FrameworkSlug;
  onChangeProspectAndFramework: (prospect: ProspectSlug, framework: FrameworkSlug) => void;
  environment: OrgEnvironment;
  onRemediateGuardrail: (guardrailId: string) => void;
  onToast: (message: string) => void;
  onOpenBuyerFunnel: (context: BuyerFunnelContext) => void;
}

export function ComplianceProspectView({
  cloudProvider,
  onChangeCloudProvider,
  prospect,
  framework,
  onChangeProspectAndFramework,
  environment,
  onRemediateGuardrail,
  onToast,
  onOpenBuyerFunnel,
}: ComplianceProspectViewProps) {
  const profile = PROSPECT_PROFILES[prospect];
  const frameworkName = FRAMEWORK_SLUG_TO_NAME[framework];

  const [selectedMilestoneId, setSelectedMilestoneId] = useState<
    'day-24-drift' | 'day-58-drift' | 'today'
  >('today');
  const [simulatedFixApplied, setSimulatedFixApplied] = useState(false);

  // Intentionally empty by default: zero client-side PII in bundle or DOM
  const [workEmail, setWorkEmail] = useState('');
  const [sendingBrief, setSendingBrief] = useState(false);
  const [deliveryReceipt, setDeliveryReceipt] = useState<{
    deliveryId: string;
    offerTrack: string;
    timestamp: string;
    webhookStatus: string;
  } | null>(null);
  const [deliveryError, setDeliveryError] = useState('');
  const [copiedHcl, setCopiedHcl] = useState(false);

  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const dayRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const relevantGuardrails: GuardrailControl[] = useMemo(() => {
    const matched = environment.guardrails.filter((g) =>
      g.frameworks.includes(frameworkName)
    );
    return matched.length > 0 ? matched : environment.guardrails;
  }, [environment.guardrails, frameworkName]);

  const passingCount = relevantGuardrails.filter((g) => g.status === 'Passing').length;
  const baseScore =
    relevantGuardrails.length > 0
      ? Math.round((passingCount / relevantGuardrails.length) * 100)
      : 98;
  const displayScore = simulatedFixApplied ? Math.max(99, baseScore) : Math.max(baseScore, 94);

  const activeMilestone: TimelineDayPoint = useMemo(() => {
    return (
      profile.timeline.find((pt) => pt.milestoneId === selectedMilestoneId) ??
      profile.timeline[profile.timeline.length - 1]
    );
  }, [profile.timeline, selectedMilestoneId]);

  const handleJumpToMilestone = (milestoneId: 'day-24-drift' | 'day-58-drift' | 'today') => {
    setSelectedMilestoneId(milestoneId);
    const targetEl = dayRefs.current[milestoneId];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const handleDownloadPdf = () => {
    const fileName = downloadRemediationPdf({
      profile,
      frameworkName,
      cloudProvider,
      complianceScore: displayScore,
      guardrails: relevantGuardrails,
    });
    onToast(`Downloaded ${fileName}`);
  };

  const handleDownloadWormJson = () => {
    const receipt = {
      generator: 'SecureBase by TxImhotep LLC',
      receiptId: profile.wormReceiptId,
      organization: profile.organizationName,
      framework: frameworkName,
      cloudProvider: cloudProvider.toUpperCase(),
      retentionYears: profile.wormRetentionYears,
      vaultUri: cloudProvider === 'gcp' ? profile.gcpVaultUri : profile.awsVaultUri,
      kmsKey: cloudProvider === 'gcp' ? profile.gcpKmsKeyUri : profile.awsKmsKeyArn,
      federationMode:
        cloudProvider === 'gcp'
          ? 'Workload Identity Federation (3600s cap)'
          : 'IAM OIDC Role Assumption (3600s cap)',
      dataCustody: 'ZERO_CUSTOMER_DATA_CUSTODY_METADATA_ONLY',
      postureScorePct: displayScore,
      sealedAtUtc: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${profile.wormReceiptId.toLowerCase()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onToast(`Exported signed WORM receipt ${profile.wormReceiptId}`);
  };

  const handleSimulateRemediation = () => {
    const firstDrifted = relevantGuardrails.find((g) => g.status !== 'Passing');
    if (firstDrifted) {
      onRemediateGuardrail(firstDrifted.id);
    }
    setSimulatedFixApplied(true);
    handleJumpToMilestone('today');
    onToast(`Simulated automated HCL remediation for ${frameworkName}.`);
  };

  const handleAutomateSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = workEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setDeliveryError('Enter a valid work email address to dispatch the brief.');
      return;
    }

    setDeliveryError('');
    setSendingBrief(true);
    try {
      const response = await fetch('/api/compliance/deliver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workEmail: email,
          prospect,
          framework,
          cloudProvider,
          complianceScore: displayScore,
          wormReceiptId: profile.wormReceiptId,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        deliveryId?: string;
        offerTrack?: string;
        timestamp?: string;
        webhookStatus?: string;
      };
      if (!response.ok || !data.ok) {
        setDeliveryError(data.error ?? 'Delivery request could not be completed.');
        return;
      }
      setDeliveryReceipt({
        deliveryId: data.deliveryId ?? 'sb-deliv-verified',
        offerTrack: data.offerTrack ?? 'Google Cloud Marketplace Private Offer',
        timestamp: data.timestamp ?? new Date().toISOString(),
        webhookStatus: data.webhookStatus ?? 'sandbox_recorded',
      });
      setWorkEmail('');
      onToast(
        data.webhookStatus === 'dispatched'
          ? 'Compliance brief & Private Offer dispatched via webhook.'
          : 'Brief delivery recorded in sandbox telemetry (configure SECUREBASE_COSELL_WEBHOOK_URL for live dispatch).'
      );
    } catch {
      setDeliveryError('Network error reaching delivery service.');
    } finally {
      setSendingBrief(false);
    }
  };

  const activeVaultUri = cloudProvider === 'gcp' ? profile.gcpVaultUri : profile.awsVaultUri;
  const activeKmsKey = cloudProvider === 'gcp' ? profile.gcpKmsKeyUri : profile.awsKmsKeyArn;
  const activeHclSample =
    cloudProvider === 'gcp'
      ? relevantGuardrails[0]?.gcpHclSnippet ?? ''
      : relevantGuardrails[0]?.awsHclSnippet ?? '';

  const handleCopyHcl = () => {
    if (navigator.clipboard && activeHclSample) {
      navigator.clipboard.writeText(activeHclSample);
    }
    setCopiedHcl(true);
    window.setTimeout(() => setCopiedHcl(false), 1500);
  };

  return (
    <div className="space-y-8">
      {/* Prospect Context & Multi-Cloud Parity Toolbar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-slate-500">
            {prospect === 'txdob'
              ? 'Customer-Hosted Fintech Ledger Vault Add-On'
              : 'Cloud Control-Plane Edition · Metadata-Only Zero Custody'}{' '}
            · {profile.organizationName} · {profile.cityLabel}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl text-balance">
            {profile.headline}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">{profile.subheadline}</p>
        </div>

        {/* Cloud Control Plane Switcher (Default: Google Cloud + Live AWS Parity) */}
        <div className="flex flex-col items-start gap-2 lg:items-end shrink-0">
          <span className="text-xs font-medium text-slate-500">Active Control Plane</span>
          <div
            className="inline-flex rounded-lg bg-slate-100 p-1"
            role="group"
            aria-label="Cloud provider parity switch"
          >
            <button
              type="button"
              onClick={() => onChangeCloudProvider('gcp')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                cloudProvider === 'gcp'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google Cloud (GCP)
            </button>
            <button
              type="button"
              onClick={() => onChangeCloudProvider('aws')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                cloudProvider === 'aws'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              AWS Parity
            </button>
          </div>
        </div>
      </div>

      {/* Prospect & Framework Route Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {[
            { id: 'cnb' as const, fw: 'ffiec' as const, label: 'Citizens National Bank (FFIEC)' },
            { id: 'parkland' as const, fw: 'hipaa' as const, label: 'Parkland Health (HIPAA)' },
            { id: 'txdob' as const, fw: 'txdob' as const, label: 'Texas DOB MT / DASP' },
            { id: 'enterprise' as const, fw: 'soc2' as const, label: 'Enterprise Multi-Cloud' },
          ].map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeProspectAndFramework(preset.id, preset.fw)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                prospect === preset.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="framework-select" className="text-xs font-medium text-slate-500">
            Framework:
          </label>
          <select
            id="framework-select"
            value={framework}
            onChange={(e) =>
              onChangeProspectAndFramework(prospect, e.target.value as FrameworkSlug)
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none"
          >
            <option value="ffiec">FFIEC Cloud Examination</option>
            <option value="hipaa">HIPAA 45 CFR 164.312</option>
            <option value="txdob">Texas DOB (TX-MT / HB 1666)</option>
            <option value="soc2">SOC 2 Type II</option>
            <option value="fedramp">FedRAMP Moderate</option>
            <option value="pci">PCI-DSS v4.0</option>
          </select>
        </div>
      </div>

      {/* 4-Column Executive Posture Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">{frameworkName} Readiness</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {displayScore}%
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Audit Ready
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Synced across {cloudProvider === 'gcp' ? 'Google Cloud' : 'AWS'} control plane
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Keyless Onboarding</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              &lt;15m
            </span>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              3600s WIF / OIDC
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Zero static credentials · {profile.onboardingMinutes} min median
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Data Custody Boundary</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              0 B
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Metadata Only
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {prospect === 'parkland'
              ? 'Zero access to ePHI payloads'
              : 'Zero customer payload custody'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Immutable WORM Vault</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {profile.wormRetentionYears} Yrs
            </span>
            <span className="font-mono text-xs text-slate-600">
              {cloudProvider === 'gcp' ? 'gs:// Lock' : 's3:// Lock'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Rotating KMS CMEK cryptographic seal
          </p>
        </div>
      </div>

      {/* Horizontally Scrollable 90-Day Posture Timeline + Milestone Jump Buttons */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              90-Day Continuous Posture Timeline
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Scroll horizontally or jump directly to drift detection and automated HCL remediation milestones.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'day-24-drift', label: 'Day 24 Drift' },
                { id: 'day-58-drift', label: 'Day 58 Drift' },
                { id: 'today', label: 'Today' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handleJumpToMilestone(btn.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedMilestoneId === btn.id
                    ? 'border-[#1E40AF] bg-blue-50 text-[#1E40AF]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {btn.label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleSimulateRemediation}
              className="rounded-lg bg-[#1E40AF] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              Simulate Auto-Remediation
            </button>
          </div>
        </div>

        {/* Scrollable 90-Day Bar Timeline */}
        <div
          ref={timelineScrollRef}
          className="overflow-x-auto pb-2"
          aria-label="Scrollable 90-day compliance posture timeline"
        >
          <div className="flex items-end gap-1.5 min-w-[920px] h-36 px-2 pt-6 pb-2 border-b border-slate-200">
            {profile.timeline.map((pt) => {
              const score = cloudProvider === 'gcp' ? pt.gcpScore : pt.awsScore;
              const isMilestone = Boolean(pt.milestoneId);
              const isSelected = pt.milestoneId === selectedMilestoneId;
              const barColor =
                pt.milestoneId === 'day-24-drift' || pt.milestoneId === 'day-58-drift'
                  ? 'bg-amber-500'
                  : isSelected
                    ? 'bg-[#1E40AF]'
                    : 'bg-emerald-600/80';

              if (isMilestone && pt.milestoneId) {
                return (
                  <button
                    key={pt.day}
                    ref={(el) => {
                      dayRefs.current[pt.milestoneId!] = el;
                    }}
                    type="button"
                    onClick={() => setSelectedMilestoneId(pt.milestoneId!)}
                    title={`Day ${pt.day} (${pt.dateLabel}): ${score}%`}
                    className={`group relative flex flex-col items-center justify-end h-full w-3 shrink-0 rounded-t focus-visible:outline-2 focus-visible:outline-blue-700 ${
                      isSelected ? 'ring-2 ring-blue-700 ring-offset-1' : ''
                    }`}
                  >
                    <span className="absolute -top-5 font-mono text-[10px] font-semibold text-slate-700 whitespace-nowrap">
                      D{pt.day}
                    </span>
                    <div
                      className={`w-full rounded-t transition-all ${barColor}`}
                      style={{ height: `${score}%` }}
                    />
                  </button>
                );
              }

              return (
                <div
                  key={pt.day}
                  title={`Day ${pt.day} (${pt.dateLabel}): ${score}%`}
                  className="flex flex-col items-center justify-end h-full w-2 shrink-0"
                >
                  <div
                    className="w-full rounded-t bg-slate-300/80"
                    style={{ height: `${score}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between min-w-[920px] px-2 pt-2 text-[11px] font-mono text-slate-500 tabular-nums">
            <span>Day 1 ({profile.timeline[0]?.dateLabel})</span>
            <span>Day 30</span>
            <span>Day 60</span>
            <span>Day 90 ({profile.timeline[89]?.dateLabel})</span>
          </div>
        </div>

        {/* Selected Milestone Inspection Strip */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              {activeMilestone.milestoneId === 'today' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
              )}
              <span className="font-semibold text-slate-900">
                {activeMilestone.milestoneLabel} · {activeMilestone.dateLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {cloudProvider === 'gcp' ? 'GCP' : 'AWS'}{' '}
                {cloudProvider === 'gcp'
                  ? activeMilestone.gcpScore
                  : activeMilestone.awsScore}
                %
              </span>
            </div>
            <p className="text-sm font-medium text-slate-900">{activeMilestone.driftTitle}</p>
            <p className="text-xs text-slate-600">{activeMilestone.remediationAction}</p>
          </div>
          {activeMilestone.remediatedInSeconds !== undefined &&
            activeMilestone.remediatedInSeconds > 0 && (
              <div className="text-left sm:text-right shrink-0">
                <span className="text-xs text-slate-500">Auto-Remediated</span>
                <p className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                  {activeMilestone.remediatedInSeconds}s via HCL
                </p>
              </div>
            )}
        </div>
      </section>

      {/* Two-Column: 7-Year WORM Vault Card + Self-Serve PDF & Automate Send */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* 7-Year Immutable WORM Vault Card */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  7-Year Immutable WORM Evidence Vault
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {cloudProvider === 'gcp'
                    ? 'Google Cloud Storage Bucket Lock synced with AWS S3 Object Lock parity'
                    : 'AWS S3 Object Lock (COMPLIANCE mode) synced with GCS Bucket Lock parity'}
                </p>
              </div>
              <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Active Vault URI ({cloudProvider.toUpperCase()})</span>
                  <span className="font-mono text-emerald-700 font-medium">LOCKED · 7 YRS</span>
                </div>
                <p className="font-mono text-slate-900 break-all">{activeVaultUri}</p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-slate-500">
                  <span>Parity Mirror ({cloudProvider === 'gcp' ? 'AWS' : 'GCP'})</span>
                  <span className="font-mono text-slate-600">SHA-256 Synced</span>
                </div>
                <p className="font-mono text-slate-700 break-all">
                  {cloudProvider === 'gcp' ? profile.awsVaultUri : profile.gcpVaultUri}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                <span className="text-slate-500">Rotating KMS CMEK Key</span>
                <p className="font-mono text-slate-900 break-all">{activeKmsKey}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <span className="font-mono text-xs text-slate-500">{profile.wormReceiptId}</span>
            <button
              type="button"
              onClick={handleDownloadWormJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download WORM JSON Receipt
            </button>
          </div>
        </section>

        {/* Self-Serve Remediation PDF & Automate Send Conversion Card */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Self-Serve Remediation PDF &amp; Private Offer Delivery
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                No walkthrough required. Download the signed {frameworkName} brief directly or dispatch it with a Google Cloud Marketplace Private Offer summary.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Signed {frameworkName} Remediation PDF
                </p>
                <p className="text-xs text-slate-500">
                  Direct client-side PDF export for IT, Audit, and Procurement
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <FileDown className="h-4 w-4" aria-hidden="true" />
                Download Remediation PDF
              </button>
            </div>

            <form onSubmit={handleAutomateSend} className="space-y-3 pt-1">
              <div>
                <label
                  htmlFor="recipient-work-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Recipient Work Email
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="recipient-work-email"
                    type="email"
                    value={workEmail}
                    onChange={(e) => {
                      setWorkEmail(e.target.value);
                      setDeliveryError('');
                    }}
                    placeholder="name@organization.com"
                    autoComplete="email"
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingBrief}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {sendingBrief ? 'Dispatching...' : 'Automate Send'}
                  </button>
                </div>
                {deliveryError && (
                  <p className="mt-1.5 text-xs text-red-600">{deliveryError}</p>
                )}
              </div>
            </form>

            {deliveryReceipt && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  {deliveryReceipt.webhookStatus === 'dispatched'
                    ? 'Dispatched via /api/compliance/deliver'
                    : 'Recorded via /api/compliance/deliver (Sandbox Mode)'}
                </div>
                <p className="font-mono">
                  Receipt: {deliveryReceipt.deliveryId} · {deliveryReceipt.offerTrack}
                </p>
                {deliveryReceipt.webhookStatus !== 'dispatched' && (
                  <p className="text-emerald-800">
                    Set SECUREBASE_COSELL_WEBHOOK_URL on the server to trigger live CRM/email dispatch.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              100% GCP Committed-Spend (CUD) Drawdown Eligible · Zero client-side PII
            </span>
            <button
              type="button"
              onClick={() =>
                onOpenBuyerFunnel({
                  sourceView: 'compliance',
                  recommendedSku: prospect === 'txdob' ? 'fintech-pro' : 'enterprise',
                  preferredTrack: 'pilot-14d',
                  contextSummary: `${profile.organizationName} · ${frameworkName} (${displayScore}% ready on ${cloudProvider.toUpperCase()})`,
                })
              }
              className="inline-flex items-center gap-1 font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
            >
              Start 14-Day Keyless Pilot
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {/* Declarative HCL Parity & Control Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {frameworkName} Declarative HCL &amp; Live Guardrails ({cloudProvider.toUpperCase()})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Inspect live policy enforcement and Terraform HCL synced across Google Cloud and AWS.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyHcl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copiedHcl ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied HCL
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy {cloudProvider.toUpperCase()} HCL
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-6 divide-y divide-slate-100">
            {relevantGuardrails.map((g) => (
              <div key={g.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800">
                      {g.controlCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{g.category}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">{g.title}</p>
                </div>
                {g.status === 'Passing' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Passing
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRemediateGuardrail(g.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 whitespace-nowrap shrink-0"
                  >
                    Remediate
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="lg:col-span-6 overflow-hidden rounded-xl bg-[#0F172A] border border-slate-800 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs text-slate-400 font-mono">
              <span>
                {cloudProvider === 'gcp'
                  ? 'gcp_guardrail_baseline.tf'
                  : 'aws_guardrail_baseline.tf'}
              </span>
              <span>Terraform &gt;= 1.9</span>
            </div>
            <pre className="flex-1 overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-100">
              <code>{activeHclSample}</code>
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
