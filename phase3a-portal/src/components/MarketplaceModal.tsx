import { useEffect, useState } from 'react';
import { CheckCircle2, FileDown, Lock, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { PRICING_TIERS } from '../data/examinerAndProvenanceData';
import {
  FRAMEWORK_SLUG_TO_NAME,
  PROSPECT_PROFILES,
} from '../data/multicloudComplianceData';
import {
  BuyerFunnelContext,
  CloudProvider,
  FrameworkSlug,
  GuardrailControl,
  ProcurementTrack,
  ProspectSlug,
} from '../types/securebase';
import { downloadRemediationPdf } from '../utils/remediationPdf';

interface MarketplaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onResetDemo: () => void;
  cloudProvider: CloudProvider;
  prospect: ProspectSlug;
  framework: FrameworkSlug;
  guardrails: GuardrailControl[];
  funnelContext: BuyerFunnelContext | null;
  onToast: (message: string) => void;
}

export function MarketplaceModal({
  isOpen,
  onClose,
  onResetDemo,
  cloudProvider,
  prospect,
  framework,
  guardrails,
  funnelContext,
  onToast,
}: MarketplaceModalProps) {
  // Intentionally empty by default: zero client-side PII
  const [workEmail, setWorkEmail] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [targetTimeline, setTargetTimeline] = useState<'immediate' | 'this-quarter' | 'annual-renewal'>('immediate');
  const [procurementTrack, setProcurementTrack] = useState<ProcurementTrack>(
    cloudProvider === 'gcp' ? 'gcp-private-offer' : 'aws-cppo'
  );
  const [selectedSku, setSelectedSku] = useState(
    prospect === 'txdob' ? 'fintech-pro' : 'enterprise'
  );
  const [submitting, setSubmitting] = useState(false);
  const [deliveryResult, setDeliveryResult] = useState<{
    deliveryId: string;
    offerTrack: string;
    webhookStatus: string;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setDeliveryResult(null);
    setError('');
    setProcurementTrack(
      funnelContext?.preferredTrack ??
        (cloudProvider === 'gcp' ? 'gcp-private-offer' : 'aws-cppo')
    );
    setSelectedSku(
      funnelContext?.recommendedSku ??
        (prospect === 'txdob' ? 'fintech-pro' : 'enterprise')
    );
  }, [isOpen, funnelContext, cloudProvider, prospect]);

  if (!isOpen) return null;

  const activeSku = PRICING_TIERS.find((t) => t.id === selectedSku) ?? PRICING_TIERS[1];
  const effectiveCloud: CloudProvider =
    procurementTrack === 'aws-cppo'
      ? 'aws'
      : procurementTrack === 'gcp-private-offer'
        ? 'gcp'
        : cloudProvider;

  const handleDownloadExecutivePdf = () => {
    const profile = PROSPECT_PROFILES[prospect];
    const frameworkName = FRAMEWORK_SLUG_TO_NAME[framework];
    const fileName = downloadRemediationPdf({
      profile,
      frameworkName,
      cloudProvider: effectiveCloud,
      complianceScore: 99,
      guardrails,
    });
    onToast(`Downloaded ${fileName}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = workEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid corporate or agency work email address.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/compliance/deliver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workEmail: trimmedEmail,
          organizationName: organizationName.trim(),
          targetTimeline,
          prospect,
          framework,
          cloudProvider: effectiveCloud,
          procurementTrack,
          funnelSource: funnelContext?.sourceView ?? 'topbar',
          complianceScore: 99,
          sku: activeSku.id,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        deliveryId?: string;
        offerTrack?: string;
        webhookStatus?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'Unable to record pilot or Private Offer request.');
        return;
      }
      setDeliveryResult({
        deliveryId: data.deliveryId ?? 'sb-deliv-verified',
        offerTrack: data.offerTrack ?? 'Google Cloud Marketplace Private Offer',
        webhookStatus: data.webhookStatus ?? 'sandbox_recorded',
      });
      setWorkEmail('');
      onToast(
        procurementTrack === 'pilot-14d'
          ? '14-Day Keyless Pilot provisioning brief generated.'
          : `${data.offerTrack ?? 'Marketplace Private Offer'} request logged.`
      );
    } catch {
      setError('Network error reaching delivery service.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="marketplace-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              TxImhotep LLC · Zero-Data-Custody Procurement &amp; Pilot Onboarding
            </p>
            <h2 id="marketplace-modal-title" className="mt-0.5 text-lg font-semibold text-slate-900">
              Start 14-Day Keyless Pilot or Private Offer
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evaluation dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {deliveryResult ? (
          <div className="py-7 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
            <h3 className="text-base font-semibold text-slate-900">
              {deliveryResult.webhookStatus === 'dispatched'
                ? 'Pilot & Private Offer Packet Dispatched'
                : 'Buyer Request Recorded (Sandbox Mode)'}
            </h3>
            <p className="mx-auto max-w-md text-sm text-slate-600">
              {deliveryResult.offerTrack} ({activeSku.name} · ${activeSku.annualPrivateOfferUsd.toLocaleString()}/yr) logged via{' '}
              <span className="font-mono text-xs text-slate-800">/api/compliance/deliver</span>{' '}
              (Receipt: <span className="font-mono text-xs">{deliveryResult.deliveryId}</span>).
            </p>

            <div className="mx-auto max-w-md rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-left text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">Immediate Next Step (&lt; 15 min WIF Setup):</p>
              <p>
                Download the signed CISO &amp; Procurement packet below or share the zero-custody Terraform HCL module with your cloud engineering lead.
              </p>
            </div>

            {deliveryResult.webhookStatus !== 'dispatched' && (
              <p className="mx-auto max-w-md text-xs text-slate-500">
                Configure SECUREBASE_COSELL_WEBHOOK_URL on the server to forward live CRM/co-sell notifications.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleDownloadExecutivePdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4" aria-hidden="true" />
                Download CISO Brief PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeliveryResult(null);
                  onClose();
                }}
                className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
              >
                Return to Console
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {funnelContext?.contextSummary && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/50 px-3.5 py-2.5 text-xs text-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="h-4 w-4 text-[#1E40AF] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    <span className="font-semibold">Evaluation Context:</span>{' '}
                    {funnelContext.contextSummary}
                  </span>
                </div>
                {typeof funnelContext.estimatedNetSavingsUsd === 'number' &&
                  funnelContext.estimatedNetSavingsUsd > 0 && (
                    <span className="font-mono font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                      +${funnelContext.estimatedNetSavingsUsd.toLocaleString()}/yr ROI
                    </span>
                  )}
              </div>
            )}

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-2">
                Select Onboarding or Procurement Track
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setProcurementTrack('pilot-14d')}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    procurementTrack === 'pilot-14d'
                      ? 'border-[#1E40AF] bg-blue-50/60'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900">14-Day Keyless Pilot</p>
                  <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                    Read-only 3600s WIF / OIDC evaluation in &lt;15 min. Zero payload access.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setProcurementTrack('gcp-private-offer')}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    procurementTrack === 'gcp-private-offer'
                      ? 'border-[#1E40AF] bg-blue-50/60'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900">GCP Private Offer</p>
                  <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                    100% Google Cloud Committed-Spend (CUD) drawdown eligible.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setProcurementTrack('aws-cppo')}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    procurementTrack === 'aws-cppo'
                      ? 'border-[#1E40AF] bg-blue-50/60'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900">AWS Marketplace CPPO</p>
                  <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                    Channel Partner Private Offer with consolidated AWS EDP billing.
                  </p>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="modal-sku-select" className="block text-xs font-medium text-slate-700">
                Target Edition &amp; Deployment Scope
              </label>
              <select
                id="modal-sku-select"
                value={selectedSku}
                onChange={(e) => setSelectedSku(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {PRICING_TIERS.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.name} — ${tier.annualPrivateOfferUsd.toLocaleString()}/yr ({tier.audience})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">{activeSku.gcpCommitNotes}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="modal-org-name" className="block text-xs font-medium text-slate-700">
                  Organization Name (Optional)
                </label>
                <input
                  id="modal-org-name"
                  type="text"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="Acme Financial Corp"
                  maxLength={100}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="modal-timeline" className="block text-xs font-medium text-slate-700">
                  Target Timeline
                </label>
                <select
                  id="modal-timeline"
                  value={targetTimeline}
                  onChange={(e) =>
                    setTargetTimeline(
                      e.target.value as 'immediate' | 'this-quarter' | 'annual-renewal'
                    )
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                >
                  <option value="immediate">Immediate (&lt;15 min WIF Pilot)</option>
                  <option value="this-quarter">Upcoming Audit / DOB Exam</option>
                  <option value="annual-renewal">Cloud Commit / Annual Renewal</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="modal-work-email" className="block text-xs font-medium text-slate-700">
                Recipient Work Email
              </label>
              <input
                id="modal-work-email"
                type="email"
                value={workEmail}
                onChange={(e) => {
                  setWorkEmail(e.target.value);
                  setError('');
                }}
                placeholder="name@organization.com"
                autoComplete="email"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                Zero client-side PII stored. Used solely to dispatch your Private Offer &amp; WIF onboarding manifest.
              </p>
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Demo Sandbox
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadExecutivePdf}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  CISO Brief PDF
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                >
                  {submitting
                    ? 'Submitting...'
                    : procurementTrack === 'pilot-14d'
                      ? 'Request 14-Day Pilot'
                      : 'Request Private Offer'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
