import React, { useState, useMemo, useEffect } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import {
  Calculator,
  History,
  RotateCcw,
  BookmarkPlus,
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
  RefreshCw,
} from 'lucide-react';
import { ProviderToggle } from './ProviderToggle';
import { trackDemoEvent } from '../telemetry/demoBeacon';

ChartJS.register(ArcElement, Tooltip, Legend);

const CLOUD_CONFIG = {
  aws: {
    label: 'AWS Control Tower & Organizations',
    shortBadge: 'AWS Live (Phase 1–6)',
    edpLabel: 'AWS EDP & Savings Plans',
    tenantUnit: 'Isolated AWS Accounts',
    computeUnit: 'EKS / EC2 vCPUs per Account',
    vcpuRate: 26,
    platformPerTenant: 145,
    dbTiers: [
      { id: 'single', name: 'RDS PostgreSQL Single-AZ (db.r6i.large)', monthly: 220 },
      { id: 'multi', name: 'RDS PostgreSQL Multi-AZ (db.r6i.xlarge)', monthly: 480 },
      { id: 'global', name: 'Aurora PostgreSQL Global IO-Optimized', monthly: 890 },
    ],
    guardrails: [
      { id: 'vpc_lattice', name: 'VPC Lattice + Network Firewall', monthly: 160, defaultOn: true },
      { id: 'kms_cmk', name: 'AWS KMS CMK + 90-Day Rotation', monthly: 95, defaultOn: true },
      { id: 'guardduty', name: 'GuardDuty + Security Hub CIS/PCI', monthly: 140, defaultOn: true },
      { id: 'cloudtrail_worm', name: 'CloudTrail + S3 Object Lock (7-Yr Vault)', monthly: 110, defaultOn: true },
    ],
  },
  gcp: {
    label: 'GCP Landing Zone (Phase 7 Multi-Cloud Preview)',
    shortBadge: 'GCP Phase 7 Preview',
    edpLabel: 'GCP Committed Spend (CCPP)',
    tenantUnit: 'Isolated GCP Projects',
    computeUnit: 'GKE Autopilot / GCE vCPUs per Project',
    vcpuRate: 25,
    platformPerTenant: 145,
    dbTiers: [
      { id: 'single', name: 'Cloud SQL PostgreSQL Zonal (4 vCPU)', monthly: 210 },
      { id: 'multi', name: 'Cloud SQL PostgreSQL HA Regional (8 vCPU)', monthly: 460 },
      { id: 'global', name: 'AlloyDB Enterprise HA + Columnar', monthly: 860 },
    ],
    guardrails: [
      { id: 'vpc_sc', name: 'Shared VPC + VPC Service Controls', monthly: 150, defaultOn: true },
      { id: 'cloud_kms', name: 'Cloud KMS CMEK + Cloud HSM', monthly: 90, defaultOn: true },
      { id: 'scc_ent', name: 'Security Command Center Enterprise', monthly: 145, defaultOn: true },
      { id: 'bq_audit', name: 'BigQuery 7-Yr Immutable Audit Sink', monthly: 105, defaultOn: true },
    ],
  },
};

const COMPLIANCE_PROFILES = {
  SOC2: { label: 'SOC 2 Type II + ISO 27001', multiplier: 1.0, isBanking: false },
  HIPAA: { label: 'HIPAA / HITRUST (Healthcare PHI)', multiplier: 1.1, isBanking: false },
  PCI: { label: 'PCI-DSS v4.0 (FinTech)', multiplier: 1.12, isBanking: false },
  FFIEC: { label: 'Banking / FFIEC + Texas DOB (7 TAC 33)', multiplier: 1.18, isBanking: true },
  FEDRAMP: { label: 'FedRAMP High (GovCloud / Assured)', multiplier: 1.24, isBanking: false },
};

const WORKLOAD_PRESETS = {
  startup: { name: 'Seed / Sandbox', tenants: 2, vcpu: 8, spotPct: 45, dbIdx: 0 },
  growth: { name: 'Growth SaaS', tenants: 4, vcpu: 16, spotPct: 30, dbIdx: 1 },
  regulated: { name: 'Regulated Prod', tenants: 6, vcpu: 32, spotPct: 20, dbIdx: 1 },
  enterprise: { name: 'Enterprise AI', tenants: 12, vcpu: 64, spotPct: 15, dbIdx: 2 },
};

const STORAGE_KEY = 'sb_demo_estimator_revisions_v1';

const fmtUSD = (val) => `$${Math.round(val).toLocaleString('en-US')}`;

export default function LandingZoneEstimator({
  releaseTag = import.meta.env.VITE_APP_VERSION || 'demo-v1',
  domain = 'demo.securebase.tximhotep.com',
}) {
  const [provider, setProvider] = useState('aws');
  const [compliance, setCompliance] = useState('PCI');
  const [preset, setPreset] = useState('regulated');
  const [tenants, setTenants] = useState(6);
  const [vcpu, setVcpu] = useState(32);
  const [spotPct, setSpotPct] = useState(20);
  const [dbIdx, setDbIdx] = useState(1);
  const [commitDiscount, setCommitDiscount] = useState(0.22);
  const [offHoursPark, setOffHoursPark] = useState(true);
  const [edpActive, setEdpActive] = useState(true);
  const [enabledGuardrails, setEnabledGuardrails] = useState({
    vpc_lattice: true,
    kms_cmk: true,
    guardduty: true,
    cloudtrail_worm: true,
    vpc_sc: true,
    cloud_kms: true,
    scc_ent: true,
    bq_audit: true,
  });

  const [driftStatus, setDriftStatus] = useState('compliant');
  const [copiedHcl, setCopiedHcl] = useState(false);

  const [revisions, setRevisions] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activeRevNumber, setActiveRevNumber] = useState(1);

  const activeCloud = CLOUD_CONFIG[provider] || CLOUD_CONFIG.aws;
  const activeCompliance = COMPLIANCE_PROFILES[compliance] || COMPLIANCE_PROFILES.SOC2;

  const metrics = useMemo(() => {
    const rawCompute = vcpu * activeCloud.vcpuRate * tenants;
    const spotFactor = 1 - (spotPct / 100) * 0.55;
    const commitFactor = 1 - commitDiscount;
    const parkFactor = offHoursPark ? 0.82 : 1.0;

    const netCompute = rawCompute * spotFactor * commitFactor * parkFactor;
    const dbObj = activeCloud.dbTiers[dbIdx] || activeCloud.dbTiers[1];
    const netDb = dbObj.monthly * (1 - commitDiscount * 0.5) * tenants;

    let guardrailBase = 0;
    activeCloud.guardrails.forEach((g) => {
      if (enabledGuardrails[g.id]) {
        guardrailBase += g.monthly * (1 + (tenants - 1) * 0.22);
      }
    });
    const netGuardrails = guardrailBase * activeCompliance.multiplier;
    const platformFee = activeCloud.platformPerTenant * tenants;

    const totalMonthly = netCompute + netDb + netGuardrails + platformFee;
    const unoptimizedMonthly = rawCompute + dbObj.monthly * tenants + netGuardrails + platformFee;
    const monthlySavings = Math.max(0, unoptimizedMonthly - totalMonthly);
    const annualCommitBurn = totalMonthly * 12;

    return {
      dbName: dbObj.name,
      netCompute,
      netDb,
      netGuardrails,
      platformFee,
      totalMonthly,
      monthlySavings,
      annualCommitBurn,
    };
  }, [
    activeCloud,
    activeCompliance,
    tenants,
    vcpu,
    spotPct,
    dbIdx,
    commitDiscount,
    offHoursPark,
    enabledGuardrails,
  ]);

  useEffect(() => {
    if (revisions.length === 0) {
      const initialSnap = {
        rev: 1,
        label: 'Baseline Regulated Blueprint',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        state: {
          provider,
          compliance,
          preset,
          tenants,
          vcpu,
          spotPct,
          dbIdx,
          commitDiscount,
          offHoursPark,
          edpActive,
          enabledGuardrails,
        },
        annualUsd: Math.round(metrics.annualCommitBurn),
      };
      setRevisions([initialSnap]);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([initialSnap]));
      } catch {
        // ignore storage errors
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveSnapshot = () => {
    const nextRev = (revisions[0]?.rev || revisions.length) + 1;
    const snapshot = {
      rev: nextRev,
      label: `${provider.toUpperCase()} • ${tenants} Enclaves (${compliance})`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      state: {
        provider,
        compliance,
        preset,
        tenants,
        vcpu,
        spotPct,
        dbIdx,
        commitDiscount,
        offHoursPark,
        edpActive,
        enabledGuardrails,
      },
      annualUsd: Math.round(metrics.annualCommitBurn),
    };

    const updated = [snapshot, ...revisions].slice(0, 8);
    setRevisions(updated);
    setActiveRevNumber(nextRev);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }

    trackDemoEvent('ESTIMATOR_SNAPSHOT_SAVED', {
      rev: nextRev,
      provider,
      compliance,
      domain,
    });
  };

  const handleRollbackSnapshot = (snapshot) => {
    const s = snapshot.state;
    setProvider(s.provider);
    setCompliance(s.compliance);
    setPreset(s.preset);
    setTenants(s.tenants);
    setVcpu(s.vcpu);
    setSpotPct(s.spotPct);
    setDbIdx(s.dbIdx);
    setCommitDiscount(s.commitDiscount);
    setOffHoursPark(s.offHoursPark);
    setEdpActive(s.edpActive);
    setEnabledGuardrails(s.enabledGuardrails);
    setActiveRevNumber(snapshot.rev);

    trackDemoEvent('ESTIMATOR_SNAPSHOT_ROLLBACK', {
      restoredRev: snapshot.rev,
      provider: s.provider,
      compliance: s.compliance,
      domain,
    });
  };

  const handleApplyPreset = (key) => {
    const p = WORKLOAD_PRESETS[key];
    if (!p) return;
    setPreset(key);
    setTenants(p.tenants);
    setVcpu(p.vcpu);
    setSpotPct(p.spotPct);
    setDbIdx(p.dbIdx);
    trackDemoEvent('ESTIMATOR_PRESET_APPLIED', { preset: key, provider, domain });
  };

  const handleSimulateDrift = () => {
    if (driftStatus !== 'compliant') return;
    setDriftStatus('drifted');
    trackDemoEvent('DRIFT_SIMULATION_TRIGGERED', { provider, compliance, domain });
    setTimeout(() => {
      setDriftStatus('remediated');
      setTimeout(() => setDriftStatus('compliant'), 3000);
    }, 1800);
  };

  const generatedTfvars = useMemo(() => {
    const activeIds = activeCloud.guardrails
      .filter((g) => enabledGuardrails[g.id])
      .map((g) => `"${g.id}"`)
      .join(', ');

    return `# SecureBase Landing Zone Blueprint (Rev v${activeRevNumber} | Build ${releaseTag})
cloud_provider         = "${provider}"
compliance_framework   = "${compliance}"
tenant_enclave_count   = ${tenants}
compute_vcpu_per_unit  = ${vcpu}
spot_preemptible_pct   = ${spotPct}
database_tier          = "${metrics.dbName}"
off_hours_park_enabled = ${offHoursPark}
enabled_guardrails     = [${activeIds}]

marketplace_procurement = {
  channel              = "${provider === 'aws' ? 'AWS_MARKETPLACE_EDP' : 'GCP_MARKETPLACE_PHASE7_PREVIEW'}"
  edp_commit_drawdown  = ${edpActive}
  estimated_annual_usd = ${Math.round(metrics.annualCommitBurn)}
}`;
  }, [
    activeRevNumber,
    releaseTag,
    provider,
    compliance,
    tenants,
    vcpu,
    spotPct,
    metrics.dbName,
    metrics.annualCommitBurn,
    offHoursPark,
    activeCloud.guardrails,
    enabledGuardrails,
    edpActive,
  ]);

  const handleCopyHcl = () => {
    navigator.clipboard?.writeText(generatedTfvars);
    setCopiedHcl(true);
    setTimeout(() => setCopiedHcl(false), 2000);
  };

  const conversionHref = useMemo(() => {
    const params = new URLSearchParams({
      source: 'demo_estimator',
      rev: String(activeRevNumber),
      cloud: provider,
      compliance,
      tenants: String(tenants),
      edp: String(edpActive),
    });

    if (activeCompliance.isBanking) {
      return `https://securebase.tximhotep.com/contact-sales?vertical=banking&${params.toString()}`;
    }
    return `https://securebase.tximhotep.com/pricing?${params.toString()}`;
  }, [activeCompliance.isBanking, activeRevNumber, provider, compliance, tenants, edpActive]);

  const chartData = {
    labels: ['Compute', 'Managed DB', 'Guardrails', 'SecureBase Control Plane'],
    datasets: [
      {
        data: [
          Math.round(metrics.netCompute),
          Math.round(metrics.netDb),
          Math.round(metrics.netGuardrails),
          Math.round(metrics.platformFee),
        ],
        backgroundColor: ['#3B82F6', '#6366F1', '#06B6D4', '#10B981'],
        borderColor: '#0F172A',
        borderWidth: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '66%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#CBD5E1', font: { size: 11 }, boxWidth: 10 },
      },
    },
  };

  return (
    <section
      aria-label="Multi-Cloud Landing Zone & EDP Commit Simulator"
      className="bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden mb-8"
    >
      <div className="px-6 py-4 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-white shadow">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Multi-Cloud Landing Zone &amp; EDP Commit Simulator
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-blue-500/15 text-blue-300 border border-blue-500/30">
                Rev v{activeRevNumber}
              </span>
              <span className="hidden md:inline-flex px-2 py-0.5 rounded-full text-[11px] font-mono bg-slate-800 text-slate-400">
                Build {releaseTag}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {activeCloud.label} • Interactive FinOps, Drift Auto-Remediation &amp; IaC Preview
            </p>
          </div>
        </div>

        <ProviderToggle
          currentProvider={provider}
          onProviderChange={(next) => setProvider(next)}
          domain={domain}
        />
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-900/70 p-4 rounded-xl border border-slate-800">
            <div>
              <label
                htmlFor="sim-compliance-select"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1"
              >
                Compliance Framework
              </label>
              <select
                id="sim-compliance-select"
                value={compliance}
                onChange={(e) => setCompliance(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
              >
                {Object.entries(COMPLIANCE_PROFILES).map(([key, cfg]) => (
                  <option key={key} value={key}>
                    {cfg.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <div>
                <div className="text-xs font-semibold text-white">{activeCloud.edpLabel}</div>
                <div className="text-[11px] font-mono text-emerald-400">
                  100% Marketplace Drawdown
                </div>
              </div>
              <input
                type="checkbox"
                checked={edpActive}
                onChange={(e) => setEdpActive(e.target.checked)}
                aria-label="Toggle Committed Spend Drawdown"
                className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Object.entries(WORKLOAD_PRESETS).map(([key, item]) => {
              const active = preset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleApplyPreset(key)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-blue-500 bg-blue-500/15 text-blue-200'
                      : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold">{item.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {item.tenants} Units • {item.vcpu} vCPU
                  </div>
                </button>
              );
            })}
          </div>

          <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-800 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{activeCloud.tenantUnit}</span>
                  <span className="font-mono font-bold text-blue-400">{tenants}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={tenants}
                  onChange={(e) => setTenants(Number(e.target.value))}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{activeCloud.computeUnit}</span>
                  <span className="font-mono font-bold text-blue-400">{vcpu} vCPU</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={128}
                  step={4}
                  value={vcpu}
                  onChange={(e) => setVcpu(Number(e.target.value))}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Spot / Preemptible Mix</span>
                  <span className="font-mono font-bold text-emerald-400">{spotPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={5}
                  value={spotPct}
                  onChange={(e) => setSpotPct(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <label
                  htmlFor="sim-db-select"
                  className="block text-xs text-slate-300 mb-1"
                >
                  Managed Database Tier
                </label>
                <select
                  id="sim-db-select"
                  value={dbIdx}
                  onChange={(e) => setDbIdx(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none"
                >
                  {activeCloud.dbTiers.map((tier, idx) => (
                    <option key={tier.id} value={idx}>
                      {tier.name} (${tier.monthly}/mo)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-800">
              {activeCloud.guardrails.map((g) => (
                <label
                  key={g.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-950/90 border border-slate-800 text-xs cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={Boolean(enabledGuardrails[g.id])}
                      onChange={(e) =>
                        setEnabledGuardrails((prev) => ({ ...prev, [g.id]: e.target.checked }))
                      }
                      className="rounded border-slate-700 bg-slate-900 text-blue-500"
                    />
                    <span>{g.name}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">+${g.monthly}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
              <div className="flex items-center gap-1.5">
                {[
                  { label: 'On-Demand', val: 0 },
                  { label: '1-Yr Commit (-22%)', val: 0.22 },
                  { label: '3-Yr Commit (-38%)', val: 0.38 },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setCommitDiscount(opt.val)}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border ${
                      commitDiscount === opt.val
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={offHoursPark}
                  onChange={(e) => setOffHoursPark(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-blue-500"
                />
                <span>Off-Hours Non-Prod Park (-18%)</span>
              </label>
            </div>
          </div>

          <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-blue-400" />
                <span className="text-xs font-bold text-white">
                  Architecture Version Control &amp; Instant Rollback
                </span>
              </div>
              <button
                type="button"
                onClick={handleSaveSnapshot}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save Revision Snapshot</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {revisions.map((snap) => {
                const isCurrent = snap.rev === activeRevNumber;
                return (
                  <div
                    key={snap.rev}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${
                      isCurrent
                        ? 'bg-blue-500/15 border-blue-500/50 text-blue-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <span className="font-mono font-bold">v{snap.rev}</span>
                    <span className="text-slate-400">{snap.label}</span>
                    <span className="font-mono text-emerald-400">{fmtUSD(snap.annualUsd)}/yr</span>
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => handleRollbackSnapshot(snap)}
                        className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-amber-300"
                        title={`Roll back to Revision v${snap.rev}`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Rollback</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-slate-900/70 p-5 rounded-xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-mono uppercase text-slate-400">
                  Blended Monthly Run-Rate
                </span>
                <div className="text-2xl font-extrabold text-white">
                  {fmtUSD(metrics.totalMonthly)}
                  <span className="text-xs font-normal text-slate-400"> /mo</span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                FinOps Savings: {fmtUSD(metrics.monthlySavings)}/mo
              </span>
            </div>

            <div className="h-44 w-full">
              <Doughnut data={chartData} options={chartOptions} />
            </div>

            <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-emerald-300">
                  {edpActive ? 'Annual Commit Retired ($0 Net-New)' : 'Annual Marketplace Spend'}
                </div>
                <div className="text-[11px] text-slate-300">
                  {activeCloud.shortBadge} • {tenants} Enclaves
                </div>
              </div>
              <div className="text-lg font-mono font-extrabold text-emerald-400">
                {fmtUSD(metrics.annualCommitBurn)}/yr
              </div>
            </div>

            <a
              href={conversionHref}
              onClick={() =>
                trackDemoEvent('ESTIMATOR_FUNNEL_CTA_CLICKED', {
                  destination: activeCompliance.isBanking ? 'contact-sales' : 'pricing',
                  provider,
                  compliance,
                  rev: activeRevNumber,
                  domain,
                })
              }
              className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 shadow-lg flex items-center justify-center gap-2 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {activeCompliance.isBanking
                  ? 'Request FFIEC / Banking Architecture Review'
                  : 'Ready to Deploy? See Pricing & EDP Options'}
              </span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>

          <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className={`w-5 h-5 shrink-0 ${
                  driftStatus === 'drifted' ? 'text-amber-400 animate-pulse' : 'text-emerald-400'
                }`}
              />
              <div className="text-xs">
                <div className="font-bold text-white">
                  {driftStatus === 'compliant' && 'Continuous Guardrail Posture: 99.6% Compliant'}
                  {driftStatus === 'drifted' && 'Drift Detected: Public Storage ACL Blocked...'}
                  {driftStatus === 'remediated' && 'Auto-Remediated in 1.8s (SOC2 / KMS Restored)'}
                </div>
                <div className="text-[11px] text-slate-400">
                  Event-driven policy-as-code enforcement across {tenants} enclaves
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSimulateDrift}
              disabled={driftStatus !== 'compliant'}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-amber-300 border border-slate-700 shrink-0 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${driftStatus === 'drifted' ? 'animate-spin' : ''}`} />
              <span>Simulate Drift</span>
            </button>
          </div>

          <div className="bg-slate-900/70 p-4 rounded-xl border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-blue-300">
                terraform.tfvars (Rev v{activeRevNumber})
              </span>
              <button
                type="button"
                onClick={handleCopyHcl}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200"
              >
                {copiedHcl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedHcl ? 'Copied' : 'Copy HCL'}</span>
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">
              {generatedTfvars}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
