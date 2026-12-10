import { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Play, ShieldCheck, XCircle } from 'lucide-react';
import {
  COMPETITOR_MATRIX,
  INITIAL_PROVENANCE_CHAIN,
  PRICING_TIERS,
} from '../data/examinerAndProvenanceData';
import {
  BuyerFunnelContext,
  ComplianceFramework,
  ProvenanceChainRecord,
} from '../types/securebase';

interface ProvenanceAndRoiViewProps {
  onToast: (message: string) => void;
  onOpenBuyerFunnel: (context: BuyerFunnelContext) => void;
}

export function ProvenanceAndRoiView({
  onToast,
  onOpenBuyerFunnel,
}: ProvenanceAndRoiViewProps) {
  const [chain, setChain] = useState<ProvenanceChainRecord[]>(INITIAL_PROVENANCE_CHAIN);
  const [sourceSystem, setSourceSystem] = useState<ProvenanceChainRecord['sourceSystem']>(
    'GCP WIF + GKE Policy'
  );
  const [framework, setFramework] = useState<ComplianceFramework>('FFIEC');
  const [grcTarget, setGrcTarget] = useState<ProvenanceChainRecord['grcTarget']>('Drata');
  const [runningPipeline, setRunningPipeline] = useState(false);

  const [selectedTierId, setSelectedTierId] = useState('fintech-pro');
  const [examsPerYear, setExamsPerYear] = useState(2);

  const selectedTier =
    PRICING_TIERS.find((t) => t.id === selectedTierId) ?? PRICING_TIERS[2];
  const annualHoursSaved = selectedTier.hoursSavedPerExam * examsPerYear;
  const grossExamPrepSavings = annualHoursSaved * 250;
  const annualLicenseCost = selectedTier.monthlyUsd * 12;
  const netAnnualValue = grossExamPrepSavings - annualLicenseCost;

  const handleRunProvenancePipeline = async () => {
    setRunningPipeline(true);
    const payloadString = `${sourceSystem}|${framework}|${grcTarget}|${Date.now()}`;
    let hashHex = '';
    try {
      const encoded = new TextEncoder().encode(payloadString);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      hashHex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      hashHex = Math.random().toString(16).slice(2) + '9f84b2c1e07a4419';
    }

    const newRecord: ProvenanceChainRecord = {
      id: `prov-${Date.now()}`,
      artifactTitle: `${framework} Verifiable Evidence Attestation`,
      sourceSystem,
      framework,
      sha256Hash: hashHex,
      kmsKeyId:
        sourceSystem === 'GCP WIF + GKE Policy'
          ? 'projects/txim-sec-vault/cryptoKeys/evidence-signer-v4'
          : 'arn:aws:kms:us-east-1:289104726190:key/evidence-signer-v4',
      kmsSignaturePrefix: `MEUCIQ${hashHex.slice(0, 6)}...${hashHex.slice(-6)}==`,
      grcTarget,
      grcSyncStatus: 'Delivered & Verified',
      anchoredAtUtc: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
    };

    window.setTimeout(() => {
      setChain((prev) => [newRecord, ...prev]);
      setRunningPipeline(false);
      onToast(`Signed SHA-256 attestation and pushed verified proof to ${grcTarget}.`);
    }, 350);
  };

  return (
    <div className="space-y-8">
      {/* Header: Strategic Positioning */}
      <div className="border-b border-slate-200 pb-6 space-y-2 max-w-3xl">
        <p className="text-xs font-medium text-slate-500">
          Cryptographically Verifiable Compliance Evidence Infrastructure · Executive-Risk Control Plane
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl text-balance">
          Provenance Chain, GRC Feed &amp; Executive ROI
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          SecureBase does not replace Drata or Vanta with another checklist—it serves as the higher-trust cryptographic evidence engine underneath, replacing mutable screenshots with KMS-signed, SHA-256 anchored proof.
        </p>
      </div>

      {/* 4-Step Evidence-to-Platform Workflow Simulator */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Evidence-to-GRC Provenance Pipeline
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Collect infrastructure snapshots, validate controls, sign with KMS, and feed authenticated proof directly into GRC platforms.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Evidence source system"
              value={sourceSystem}
              onChange={(e) =>
                setSourceSystem(e.target.value as ProvenanceChainRecord['sourceSystem'])
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
            >
              <option value="GCP WIF + GKE Policy">GCP WIF + GKE Policy</option>
              <option value="AWS IAM + Kubernetes OPA">AWS IAM + Kubernetes OPA</option>
              <option value="Texas DOB Ledger">Texas DOB Ledger</option>
            </select>

            <select
              aria-label="Validation framework"
              value={framework}
              onChange={(e) => setFramework(e.target.value as ComplianceFramework)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
            >
              <option value="FFIEC">FFIEC</option>
              <option value="HIPAA">HIPAA</option>
              <option value="Texas DOB">Texas DOB</option>
              <option value="SOC 2 Type II">SOC 2 Type II</option>
            </select>

            <select
              aria-label="Target GRC surface"
              value={grcTarget}
              onChange={(e) =>
                setGrcTarget(e.target.value as ProvenanceChainRecord['grcTarget'])
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
            >
              <option value="Drata">Push to Drata</option>
              <option value="Vanta">Push to Vanta</option>
              <option value="ServiceNow GRC">Push to ServiceNow GRC</option>
            </select>

            <button
              type="button"
              disabled={runningPipeline}
              onClick={handleRunProvenancePipeline}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {runningPipeline ? 'Signing & Anchoring...' : 'Certify & Push to GRC'}
            </button>
          </div>
        </div>

        {/* 4 Pipeline Stages */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01. Collect',
              title: 'Infrastructure & Ledger Snapshot',
              detail: 'Keyless 3600s WIF/OIDC metadata, K8s OPA policies, or TX DOB transaction proofs.',
            },
            {
              step: '02. Validate',
              title: 'Framework Control Mapping',
              detail: 'Evaluated against FFIEC, HIPAA 164.312, SOC 2 CC6-8, and Texas DOB TX-MT-R1..R4.',
            },
            {
              step: '03. Certify',
              title: 'KMS Sign & SHA-256 Anchor',
              detail: 'Digital KMS signature + immutable hash eliminates manual screenshot trust gaps.',
            },
            {
              step: '04. Distribute',
              title: 'Authenticated GRC Delivery',
              detail: 'Streams signed provenance payloads into Drata, Vanta, ServiceNow, or Examiner Portal.',
            },
          ].map((stage, idx) => (
            <div
              key={stage.step}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-[#1E40AF]">
                <span>{stage.step}</span>
                {idx < 3 && <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
              </div>
              <p className="text-sm font-semibold text-slate-900">{stage.title}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{stage.detail}</p>
            </div>
          ))}
        </div>

        {/* Signed Provenance Ledger */}
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Signed Artifact</th>
                <th className="px-4 py-3">Source &amp; Framework</th>
                <th className="px-4 py-3">SHA-256 Hash &amp; KMS Signature</th>
                <th className="px-4 py-3">GRC Delivery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {chain.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{rec.artifactTitle}</div>
                    <div className="font-mono text-xs text-slate-500">{rec.anchoredAtUtc}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                    <div>{rec.sourceSystem}</div>
                    <div className="text-slate-500">{rec.framework}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    <div>SHA256: {rec.sha256Hash.slice(0, 20)}...</div>
                    <div className="text-slate-500">
                      KMS Sig: {rec.kmsSignaturePrefix}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {rec.grcTarget} · {rec.grcSyncStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two-Column: Competitive Coverage Matrix + Executive-Risk ROI Calculator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Competitive Landscape */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Platform Positioning vs. Legacy GRC Tools
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Why SecureBase wins regulated fintech, banking, and healthcare procurement without displacing existing GRC workflows.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3 font-medium">Platform</th>
                    <th className="py-2.5 px-2 text-center font-medium">SOC2 / HIPAA</th>
                    <th className="py-2.5 px-2 text-center font-medium">TX DOB MT</th>
                    <th className="py-2.5 px-2 text-center font-medium">HB 1666 DASP</th>
                    <th className="py-2.5 pl-2 text-center font-medium">KMS Proof</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {COMPETITOR_MATRIX.map((row) => (
                    <tr key={row.platform}>
                      <td className="py-3 pr-3 font-medium text-slate-900">{row.platform}</td>
                      <td className="py-3 px-2 text-center">
                        {row.soc2 ? (
                          <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" aria-label="Supported" />
                        ) : (
                          <XCircle className="mx-auto h-4 w-4 text-slate-300" aria-label="Not supported" />
                        )}
                      </td>
                      <td className="py-3 px-2 text-center">
                        {row.txDobMt ? (
                          <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" aria-label="Supported" />
                        ) : (
                          <XCircle className="mx-auto h-4 w-4 text-red-400" aria-label="Gap" />
                        )}
                      </td>
                      <td className="py-3 px-2 text-center">
                        {row.txDasp ? (
                          <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" aria-label="Supported" />
                        ) : (
                          <XCircle className="mx-auto h-4 w-4 text-red-400" aria-label="Gap" />
                        )}
                      </td>
                      <td className="py-3 pl-2 text-center">
                        {row.kmsProof ? (
                          <Lock className="mx-auto h-4 w-4 text-[#1E40AF]" aria-label="KMS Signed" />
                        ) : (
                          <XCircle className="mx-auto h-4 w-4 text-slate-300" aria-label="Not supported" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Board &amp; Cyber Insurance Impact:</span>{' '}
            Cryptographically signed posture chains replace point-in-time screenshots and provide verifiable evidence during cyber insurance underwriting and state DOB exams.
          </div>
        </section>

        {/* Executive-Risk & Fintech ROI Calculator */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Executive Risk &amp; Exam Prep ROI Model
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Benchmark annual savings against manual exam prep ($250/hr compliance &amp; engineering effort).
                </p>
              </div>
              <ShieldCheck className="h-5 w-5 text-[#1E40AF] shrink-0" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {PRICING_TIERS.map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTierId(tier.id)}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    selectedTierId === tier.id
                      ? 'border-[#1E40AF] bg-blue-50/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">{tier.name}</span>
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      ${tier.monthlyUsd.toLocaleString()}/mo
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">{tier.audience}</p>
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="exams-per-year" className="font-medium text-slate-700">
                  Regulatory / Audit Examinations per Year
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {examsPerYear} {examsPerYear === 1 ? 'exam' : 'exams'} / yr
                </span>
              </div>
              <input
                id="exams-per-year"
                type="range"
                min={1}
                max={4}
                value={examsPerYear}
                onChange={(e) => setExamsPerYear(Number(e.target.value))}
                className="w-full accent-[#1E40AF]"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <span className="text-[11px] text-slate-500">Hours Reclaimed</span>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {annualHoursSaved}h
                </p>
              </div>
              <div>
                <span className="text-[11px] text-slate-500">Exam Labor Saved</span>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  ${(grossExamPrepSavings / 1000).toFixed(0)}K
                </p>
              </div>
              <div>
                <span className="text-[11px] text-slate-500">Net Annual Gain</span>
                <p
                  className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                    netAnnualValue >= 0 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {netAnnualValue >= 0 ? '+' : '-'}${Math.abs(netAnnualValue).toLocaleString()}
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 px-4 py-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs">
              <span className="font-medium text-slate-900">
                {selectedTier.gcpCommitNotes}
              </span>
              <span className="font-mono font-semibold text-[#1E40AF] tabular-nums whitespace-nowrap">
                ${selectedTier.annualPrivateOfferUsd.toLocaleString()}/yr Private Offer
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500 flex-1 min-w-[200px]">
                {selectedTier.summary}
              </p>
              <button
                type="button"
                onClick={() =>
                  onOpenBuyerFunnel({
                    sourceView: 'provenance',
                    recommendedSku: selectedTier.id,
                    preferredTrack: 'gcp-private-offer',
                    estimatedNetSavingsUsd: netAnnualValue,
                    contextSummary: `${selectedTier.name} · ${examsPerYear} exams/yr · ${annualHoursSaved}h reclaimed`,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                Lock In {selectedTier.name} (${selectedTier.monthlyUsd.toLocaleString()}/mo)
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
