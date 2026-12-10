import { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  FileDown,
  Lock,
  RotateCcw,
  Vault,
} from 'lucide-react';
import { PRICING_TIERS } from '../data/examinerAndProvenanceData';
import { BuyerFunnelContext, CloudProvider } from '../types/securebase';

interface TcoCalculatorViewProps {
  cloudProvider: CloudProvider;
  onChangeCloudProvider: (provider: CloudProvider) => void;
  onToast: (message: string) => void;
  onOpenBuyerFunnel: (context: BuyerFunnelContext) => void;
}

interface TcoPreset {
  id: string;
  label: string;
  cloudUnits: number;
  examsPerYear: number;
  manualHoursPerExam: number;
  hourlyRate: number;
  annualTb: number;
  tierId: string;
}

const TCO_PRESETS: TcoPreset[] = [
  {
    id: 'ffiec-bank',
    label: 'Community Bank (FFIEC)',
    cloudUnits: 18,
    examsPerYear: 2,
    manualHoursPerExam: 340,
    hourlyRate: 230,
    annualTb: 8,
    tierId: 'enterprise',
  },
  {
    id: 'hipaa-health',
    label: 'Healthcare System (HIPAA)',
    cloudUnits: 32,
    examsPerYear: 2,
    manualHoursPerExam: 380,
    hourlyRate: 245,
    annualTb: 16,
    tierId: 'enterprise',
  },
  {
    id: 'txdob-fintech',
    label: 'TX Money Transmitter (TX DOB)',
    cloudUnits: 14,
    examsPerYear: 3,
    manualHoursPerExam: 420,
    hourlyRate: 265,
    annualTb: 12,
    tierId: 'fintech-pro',
  },
  {
    id: 'multi-cloud-ent',
    label: 'Multi-Cloud Enterprise',
    cloudUnits: 65,
    examsPerYear: 4,
    manualHoursPerExam: 460,
    hourlyRate: 260,
    annualTb: 35,
    tierId: 'fintech-elite',
  },
];

function formatCompactUsd(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000).toLocaleString()}K`;
  }
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

export function TcoCalculatorView({
  cloudProvider,
  onChangeCloudProvider,
  onToast,
  onOpenBuyerFunnel,
}: TcoCalculatorViewProps) {
  const [activePresetId, setActivePresetId] = useState<string>('ffiec-bank');
  const [horizonYears, setHorizonYears] = useState<1 | 3 | 7>(7);
  const [cloudUnits, setCloudUnits] = useState(18);
  const [examsPerYear, setExamsPerYear] = useState(2);
  const [manualHoursPerExam, setManualHoursPerExam] = useState(340);
  const [hourlyRate, setHourlyRate] = useState(230);
  const [annualTb, setAnnualTb] = useState(8);
  const [selectedTierId, setSelectedTierId] = useState('enterprise');
  const [includeEngMaint, setIncludeEngMaint] = useState(true);
  const [includeAuditorFees, setIncludeAuditorFees] = useState(true);

  const selectedTier =
    PRICING_TIERS.find((t) => t.id === selectedTierId) ?? PRICING_TIERS[1];

  const applyPreset = (preset: TcoPreset) => {
    setActivePresetId(preset.id);
    setCloudUnits(preset.cloudUnits);
    setExamsPerYear(preset.examsPerYear);
    setManualHoursPerExam(preset.manualHoursPerExam);
    setHourlyRate(preset.hourlyRate);
    setAnnualTb(preset.annualTb);
    setSelectedTierId(preset.tierId);
  };

  const handleResetDefaults = () => {
    applyPreset(TCO_PRESETS[0]);
    setHorizonYears(7);
    setIncludeEngMaint(true);
    setIncludeAuditorFees(true);
    onToast('TCO calculator restored to FFIEC baseline defaults.');
  };

  const model = useMemo(() => {
    const computeYearCosts = (yearIndex: number) => {
      // Cumulative TB stored at yearIndex (uncompressed manual vs 3.2x compressed WORM manifests)
      const rawTbAtYear = annualTb * yearIndex;
      const wormTbAtYear = rawTbAtYear / 3.2;

      const manualLabor = examsPerYear * manualHoursPerExam * hourlyRate;
      const manualMaint = includeEngMaint
        ? (cloudUnits * 12 + 90) * hourlyRate
        : 0;
      // Unoptimized multi-region standard retention + manual snapshot copies + indexing overhead (~$275/TB-yr)
      const manualStorage = Math.round(rawTbAtYear * 275);
      const manualAuditOverhead = includeAuditorFees
        ? examsPerYear * Math.round(18000 + manualHoursPerExam * 35)
        : 0;
      const manualYearTotal =
        manualLabor + manualMaint + manualStorage + manualAuditOverhead;

      // SecureBase cuts evidence collection & screenshot prep by 88% via automated HCL + KMS WORM snapshots
      const sbResidualHours = Math.round(manualHoursPerExam * 0.12);
      const sbLicense = selectedTier.annualPrivateOfferUsd;
      const sbReviewLabor = examsPerYear * sbResidualHours * hourlyRate;
      const sbMaint = includeEngMaint
        ? Math.round((cloudUnits * 1.5 + 16) * hourlyRate)
        : 0;
      // GCS Archive Bucket Lock ($15/TB-yr) or S3 Glacier Instant Object Lock ($18/TB-yr) + $1,200/yr KMS CMEK ops
      const wormStorageRate = cloudProvider === 'gcp' ? 15 : 18;
      const sbStorage = Math.round(wormTbAtYear * wormStorageRate + 1200);
      const sbYearTotal = sbLicense + sbReviewLabor + sbMaint + sbStorage;

      const annualHoursManual =
        examsPerYear * manualHoursPerExam +
        (includeEngMaint ? cloudUnits * 12 + 90 : 0);
      const annualHoursSb =
        examsPerYear * sbResidualHours +
        (includeEngMaint ? Math.round(cloudUnits * 1.5 + 16) : 0);

      return {
        yearIndex,
        rawTbAtYear,
        wormTbAtYear,
        manualLabor,
        manualMaint,
        manualStorage,
        manualAuditOverhead,
        manualYearTotal,
        sbLicense,
        sbReviewLabor,
        sbMaint,
        sbStorage,
        sbYearTotal,
        annualHoursReclaimed: Math.max(0, annualHoursManual - annualHoursSb),
      };
    };

    const schedule: Array<{
      year: number;
      manualCumulative: number;
      sbCumulative: number;
      netSavingsCumulative: number;
      annualNetSavings: number;
      wormLockedTb: number;
    }> = [];

    let cumManual = 0;
    let cumSb = 0;

    let horizonManualLabor = 0;
    let horizonManualMaint = 0;
    let horizonManualStorage = 0;
    let horizonManualAudit = 0;
    let horizonSbLicense = 0;
    let horizonSbLabor = 0;
    let horizonSbMaint = 0;
    let horizonSbStorage = 0;
    let horizonHoursReclaimed = 0;

    for (let yr = 1; yr <= 7; yr += 1) {
      const yData = computeYearCosts(yr);
      cumManual += yData.manualYearTotal;
      cumSb += yData.sbYearTotal;

      schedule.push({
        year: yr,
        manualCumulative: cumManual,
        sbCumulative: cumSb,
        netSavingsCumulative: cumManual - cumSb,
        annualNetSavings: yData.manualYearTotal - yData.sbYearTotal,
        wormLockedTb: yData.wormTbAtYear,
      });

      if (yr <= horizonYears) {
        horizonManualLabor += yData.manualLabor;
        horizonManualMaint += yData.manualMaint;
        horizonManualStorage += yData.manualStorage;
        horizonManualAudit += yData.manualAuditOverhead;
        horizonSbLicense += yData.sbLicense;
        horizonSbLabor += yData.sbReviewLabor;
        horizonSbMaint += yData.sbMaint;
        horizonSbStorage += yData.sbStorage;
        horizonHoursReclaimed += yData.annualHoursReclaimed;
      }
    }

    const manualTotal =
      horizonManualLabor +
      horizonManualMaint +
      horizonManualStorage +
      horizonManualAudit;
    const sbTotal =
      horizonSbLicense + horizonSbLabor + horizonSbMaint + horizonSbStorage;
    const netSavings = manualTotal - sbTotal;
    const annualizedNetSavings = Math.round(netSavings / horizonYears);
    const grossManualBenefit = manualTotal - (horizonSbLabor + horizonSbMaint + horizonSbStorage);
    const roiMultiple =
      horizonSbLicense > 0 ? Math.max(0, netSavings / horizonSbLicense) : 0;
    const paybackMonths =
      grossManualBenefit > 0
        ? Math.max(
            0.7,
            (selectedTier.annualPrivateOfferUsd /
              (grossManualBenefit / horizonYears)) *
              12
          )
        : 0;
    const storageReductionPct =
      horizonManualStorage > 0
        ? Math.round(
            ((horizonManualStorage - horizonSbStorage) / horizonManualStorage) *
              100
          )
        : 0;

    return {
      horizonManualLabor,
      horizonManualMaint,
      horizonManualStorage,
      horizonManualAudit,
      manualTotal,
      horizonSbLicense,
      horizonSbLabor,
      horizonSbMaint,
      horizonSbStorage,
      sbTotal,
      netSavings,
      annualizedNetSavings,
      roiMultiple,
      paybackMonths,
      horizonHoursReclaimed,
      storageReductionPct,
      wormYear7Tb: Number(((annualTb * 7) / 3.2).toFixed(1)),
      rawYear7Tb: annualTb * 7,
      schedule,
    };
  }, [
    annualTb,
    cloudProvider,
    cloudUnits,
    examsPerYear,
    horizonYears,
    hourlyRate,
    includeAuditorFees,
    includeEngMaint,
    manualHoursPerExam,
    selectedTier.annualPrivateOfferUsd,
  ]);

  const handleExportTcoPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 48;
    const maxWidth = pageWidth - margin * 2;
    let y = 52;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(15, 23, 42);
    doc.text('SecureBase 7-Year WORM Vault TCO & Cost-Savings Brief', margin, y);

    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Prepared by SecureBase by TxImhotep LLC | Cloud Target: ${cloudProvider.toUpperCase()} | Horizon: ${horizonYears}-Year Model`,
      margin,
      y
    );

    y += 14;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);

    y += 22;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text('1. Executive Financial Summary', margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    const execLines = doc.splitTextToSize(
      `Selected Edition: ${selectedTier.name} ($${selectedTier.annualPrivateOfferUsd.toLocaleString()}/yr Private Offer)\n` +
        `${horizonYears}-Year Manual Audit Prep TCO: $${model.manualTotal.toLocaleString()}\n` +
        `${horizonYears}-Year SecureBase + 7-Year WORM TCO: $${model.sbTotal.toLocaleString()}\n` +
        `Net ${horizonYears}-Year Cost Savings: $${model.netSavings.toLocaleString()} (${model.roiMultiple.toFixed(1)}x ROI, ~${model.paybackMonths.toFixed(1)} mo payback)\n` +
        `Engineering & Compliance Hours Reclaimed: ${model.horizonHoursReclaimed.toLocaleString()} hrs\n` +
        `7-Year WORM Storage Footprint: ${model.wormYear7Tb} TB compressed vs. ${model.rawYear7Tb} TB manual (${model.storageReductionPct}% storage cost reduction)`,
      maxWidth
    );
    doc.text(execLines, margin, y);
    y += execLines.length * 14 + 16;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text('2. Modeling Assumptions', margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const assumptionLines = doc.splitTextToSize(
      `Managed Projects / Accounts: ${cloudUnits} | Exams per Year: ${examsPerYear} | Manual Effort / Exam: ${manualHoursPerExam} hrs\n` +
        `Blended Rate: $${hourlyRate}/hr | Annual Audit Evidence Volume: ${annualTb} TB/yr\n` +
        `WORM Vault Mode: ${cloudProvider === 'gcp' ? 'GCS Archive Bucket Lock ($15/TB-yr)' : 'AWS S3 Glacier Instant Object Lock ($18/TB-yr)'} with 90-day KMS CMEK rotation`,
      maxWidth
    );
    doc.text(assumptionLines, margin, y);
    y += assumptionLines.length * 13 + 16;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text('3. 7-Year Cumulative Cashflow & Break-Even Schedule', margin, y);
    y += 16;

    doc.setFont('courier', 'normal');
    doc.setFontSize(9);
    for (const row of model.schedule) {
      doc.text(
        `Year ${row.year}: Manual $${row.manualCumulative.toLocaleString().padStart(10, ' ')} | SecureBase $${row.sbCumulative.toLocaleString().padStart(9, ' ')} | Net Saved $${row.netSavingsCumulative.toLocaleString().padStart(10, ' ')} | ${row.wormLockedTb.toFixed(1)} TB WORM`,
        margin,
        y
      );
      y += 14;
    }

    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 64, 175);
    const foot = doc.splitTextToSize(
      `Procurement Note: ${selectedTier.gcpCommitNotes}. Zero customer payload custody via keyless 3600s WIF / OIDC federation.`,
      maxWidth
    );
    doc.text(foot, margin, Math.min(y, 735));

    doc.save('securebase-tco-7yr-worm-business-case.pdf');
    onToast('Downloaded CFO & CISO TCO Business Case PDF.');
  };

  const maxComparisonTotal = Math.max(model.manualTotal, model.sbTotal, 1);

  const costCategories = [
    {
      label: 'Exam Evidence Prep & Review Labor',
      manual: model.horizonManualLabor,
      secureBase: model.horizonSbLabor,
      note: '88% effort reduction via automated control evaluation & KMS-signed packs',
    },
    {
      label: 'Custom Script & Drift Remediation Maint.',
      manual: model.horizonManualMaint,
      secureBase: model.horizonSbMaint,
      note: 'Declarative Terraform HCL replaces ad-hoc cross-account audit scripts',
    },
    {
      label: '7-Year Retention Storage & KMS Sealing',
      manual: model.horizonManualStorage,
      secureBase: model.horizonSbStorage,
      note: `3.2x compressed WORM manifests (${cloudProvider === 'gcp' ? 'GCS Bucket Lock' : 'S3 Object Lock'})`,
    },
    {
      label: 'Auditor Re-Testing & Findings Overhead',
      manual: model.horizonManualAudit,
      secureBase: 0,
      note: 'SHA-256 verifiable evidence eliminates mutable screenshot re-sampling',
    },
    {
      label: `SecureBase ${selectedTier.name} Subscription`,
      manual: 0,
      secureBase: model.horizonSbLicense,
      note: '100% eligible for GCP CUD / AWS EDP Marketplace drawdown',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Presets */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-slate-500">
            Financial &amp; Operational Benchmark · Manual Audit Prep vs. SecureBase 7-Year WORM Vaults
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl text-balance">
            TCO &amp; 7-Year WORM Compliance Savings Calculator
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Model multi-year engineering labor, 7-year immutable WORM retention storage, and external examination overhead across Google Cloud and AWS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onChangeCloudProvider('gcp')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                cloudProvider === 'gcp'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              GCS Bucket Lock (CUD)
            </button>
            <button
              type="button"
              onClick={() => onChangeCloudProvider('aws')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                cloudProvider === 'aws'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              S3 Object Lock (EDP)
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportTcoPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            Export CFO / CISO PDF
          </button>
        </div>
      </div>

      {/* Benchmark Presets + Evaluation Horizon */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {TCO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activePresetId === preset.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-slate-500">Horizon:</span>
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            {([1, 3, 7] as const).map((yrs) => (
              <button
                key={yrs}
                type="button"
                onClick={() => setHorizonYears(yrs)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  horizonYears === yrs
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {yrs === 7 ? '7-Year WORM' : `${yrs}-Year`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Column Executive Financial KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Net {horizonYears}-Year TCO Savings
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span
              className={`font-display text-3xl font-semibold tabular-nums ${
                model.netSavings >= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {formatCompactUsd(model.netSavings)}
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {formatCompactUsd(model.annualizedNetSavings)}/yr
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Manual {formatCompactUsd(model.manualTotal)} vs. SecureBase {formatCompactUsd(model.sbTotal)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">ROI Multiple &amp; Payback</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {model.roiMultiple.toFixed(1)}x
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 tabular-nums">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {model.paybackMonths > 0 ? `${model.paybackMonths.toFixed(1)} mo payback` : 'Custom'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Eligible for 100% {cloudProvider === 'gcp' ? 'GCP CUD' : 'AWS EDP'} drawdown
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Engineering Hours Reclaimed
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {model.horizonHoursReclaimed.toLocaleString()}h
            </span>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {Math.round(model.horizonHoursReclaimed / horizonYears)}h/yr
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            88% reduction in manual audit &amp; evidence toil
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            7-Year WORM Storage Advantage
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {model.storageReductionPct}%
            </span>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {model.wormYear7Tb} TB WORM
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            vs. {model.rawYear7Tb} TB uncompressed raw retention
          </p>
        </div>
      </div>

      {/* Main Two-Column Split: Parameter Controls + Cost Comparison Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Left: Interactive Inputs */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Organization &amp; Vault Parameters
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Adjust workload footprint, exam cadence, and 7-year log volume.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="tco-cloud-units" className="font-medium text-slate-700">
                    Managed GCP Projects / AWS Accounts
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {cloudUnits} units
                  </span>
                </div>
                <input
                  id="tco-cloud-units"
                  type="range"
                  min={5}
                  max={150}
                  step={1}
                  value={cloudUnits}
                  onChange={(e) => {
                    setActivePresetId('custom');
                    setCloudUnits(Number(e.target.value));
                  }}
                  className="w-full accent-[#1E40AF]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="tco-exams-yr" className="font-medium text-slate-700">
                    Audits &amp; Regulatory Exams / Year
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {examsPerYear} / yr
                  </span>
                </div>
                <input
                  id="tco-exams-yr"
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={examsPerYear}
                  onChange={(e) => {
                    setActivePresetId('custom');
                    setExamsPerYear(Number(e.target.value));
                  }}
                  className="w-full accent-[#1E40AF]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="tco-manual-hrs" className="font-medium text-slate-700">
                    Manual Prep Hours per Exam
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {manualHoursPerExam} hrs
                  </span>
                </div>
                <input
                  id="tco-manual-hrs"
                  type="range"
                  min={100}
                  max={800}
                  step={10}
                  value={manualHoursPerExam}
                  onChange={(e) => {
                    setActivePresetId('custom');
                    setManualHoursPerExam(Number(e.target.value));
                  }}
                  className="w-full accent-[#1E40AF]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="tco-hourly-rate" className="font-medium text-slate-700">
                    Blended Engineering &amp; GRC Rate
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    ${hourlyRate}/hr
                  </span>
                </div>
                <input
                  id="tco-hourly-rate"
                  type="range"
                  min={150}
                  max={350}
                  step={5}
                  value={hourlyRate}
                  onChange={(e) => {
                    setActivePresetId('custom');
                    setHourlyRate(Number(e.target.value));
                  }}
                  className="w-full accent-[#1E40AF]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <label htmlFor="tco-annual-tb" className="font-medium text-slate-700">
                    Annual Audit &amp; Evidence Volume (7-Yr Lock)
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {annualTb} TB/yr
                  </span>
                </div>
                <input
                  id="tco-annual-tb"
                  type="range"
                  min={1}
                  max={80}
                  step={1}
                  value={annualTb}
                  onChange={(e) => {
                    setActivePresetId('custom');
                    setAnnualTb(Number(e.target.value));
                  }}
                  className="w-full accent-[#1E40AF]"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-2.5">
              <label htmlFor="tco-tier-select" className="block text-xs font-medium text-slate-700">
                SecureBase Private Offer Edition
              </label>
              <select
                id="tco-tier-select"
                value={selectedTierId}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setSelectedTierId(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {PRICING_TIERS.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.name} — ${tier.annualPrivateOfferUsd.toLocaleString()}/yr ({tier.audience})
                  </option>
                ))}
              </select>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeEngMaint}
                    onChange={(e) => setIncludeEngMaint(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                  />
                  Include custom script &amp; drift remediation maintenance
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAuditorFees}
                    onChange={(e) => setIncludeAuditorFees(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                  />
                  Include external auditor re-sampling &amp; delay fees
                </label>
              </div>
            </div>
          </div>

          <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
            Zero-data-custody metadata mode · KMS CMEK rotated every 90 days.
          </p>
        </section>

        {/* Right: Side-by-Side TCO Breakdown & Conversion CTA */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {horizonYears}-Year Cost Comparison: Manual Prep vs. 7-Year WORM Vault
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Line-by-line economic breakdown across labor, infrastructure scripts, retention storage, and audit friction.
                </p>
              </div>
              <Calculator className="h-5 w-5 text-[#1E40AF] shrink-0" aria-hidden="true" />
            </div>

            {/* Aggregate Visual Comparison Bars */}
            <div className="space-y-3 bg-slate-50 rounded-lg p-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700">
                    Manual Audit Prep ({horizonYears}-Year Total)
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    ${model.manualTotal.toLocaleString()}
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-slate-600 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (model.manualTotal / maxComparisonTotal) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#1E40AF]">
                    SecureBase + 7-Year WORM Vault ({horizonYears}-Year Total)
                  </span>
                  <span className="font-mono font-semibold text-[#1E40AF] tabular-nums">
                    ${model.sbTotal.toLocaleString()}
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E40AF] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (model.sbTotal / maxComparisonTotal) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Category Line-Item Breakdown */}
            <div className="divide-y divide-slate-100">
              {costCategories.map((cat) => {
                const diff = cat.manual - cat.secureBase;
                return (
                  <div
                    key={cat.label}
                    className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{cat.label}</p>
                      <p className="text-xs text-slate-500">{cat.note}</p>
                    </div>
                    <div className="flex items-center gap-4 font-mono text-xs tabular-nums shrink-0">
                      <div className="text-right">
                        <span className="block text-[11px] text-slate-400">Manual</span>
                        <span className="text-slate-700">${cat.manual.toLocaleString()}</span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] text-slate-400">SecureBase</span>
                        <span className="text-slate-900 font-medium">
                          ${cat.secureBase.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-right min-w-[78px]">
                        <span className="block text-[11px] text-slate-400">Delta</span>
                        <span
                          className={`font-semibold ${
                            diff >= 0 ? 'text-emerald-700' : 'text-slate-600'
                          }`}
                        >
                          {diff >= 0 ? `-$${diff.toLocaleString()}` : `+$${Math.abs(diff).toLocaleString()}`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Buyer Funnel Conversion Footer inside TCO Breakdown */}
          <div className="border-t border-slate-100 pt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Lock className="h-4 w-4 text-[#1E40AF] shrink-0" aria-hidden="true" />
              <span>
                {selectedTier.gcpCommitNotes}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenBuyerFunnel({
                  sourceView: 'tco',
                  recommendedSku: selectedTier.id,
                  preferredTrack:
                    cloudProvider === 'gcp' ? 'gcp-private-offer' : 'aws-cppo',
                  estimatedNetSavingsUsd: Math.max(0, model.annualizedNetSavings),
                  contextSummary: `${horizonYears}-Yr TCO: ${formatCompactUsd(model.netSavings)} saved · ${model.roiMultiple.toFixed(1)}x ROI · ${selectedTier.name}`,
                })
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              Lock In {selectedTier.name} Private Offer
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

      {/* 7-Year Cumulative Cashflow & WORM Retention Schedule Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              7-Year Cumulative Cashflow &amp; WORM Retention Schedule
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Year-by-year cumulative spend trajectory aligned with mandatory 5-year to 7-year FFIEC, HIPAA, and Texas DOB retention locks.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
            <Vault className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
            {cloudProvider === 'gcp'
              ? 'GCS Archive Bucket Lock ($15/TB-yr)'
              : 'S3 Glacier Instant Object Lock ($18/TB-yr)'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Retention Year</th>
                <th className="px-4 py-3 text-right">WORM Vault Locked</th>
                <th className="px-4 py-3 text-right">Cumulative Manual Cost</th>
                <th className="px-4 py-3 text-right">Cumulative SecureBase</th>
                <th className="px-4 py-3 text-right">Annual Net Savings</th>
                <th className="px-4 py-3 text-right">Cumulative Net Savings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-xs tabular-nums">
              {model.schedule.map((row) => {
                const isSelectedHorizon = row.year === horizonYears;
                return (
                  <tr
                    key={row.year}
                    className={
                      isSelectedHorizon
                        ? 'bg-blue-50/40 font-semibold text-slate-900'
                        : 'hover:bg-slate-50/70 text-slate-700'
                    }
                  >
                    <td className="px-4 py-3 font-sans font-medium text-slate-900 whitespace-nowrap">
                      Year {row.year}
                      {isSelectedHorizon && (
                        <span className="ml-2 text-xs font-normal text-[#1E40AF]">
                          · Active Horizon
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {row.wormLockedTb.toFixed(1)} TB
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      ${row.manualCumulative.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      ${row.sbCumulative.toLocaleString()}
                    </td>
                    <td
                      className={`px-4 py-3 text-right whitespace-nowrap ${
                        row.annualNetSavings >= 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {row.annualNetSavings >= 0 ? '+' : '-'}$
                      {Math.abs(row.annualNetSavings).toLocaleString()}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                        row.netSavingsCumulative >= 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {row.netSavingsCumulative >= 0 ? '+' : '-'}$
                      {Math.abs(row.netSavingsCumulative).toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
