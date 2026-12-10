import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  BuyerFunnelContext,
  CloudProvider,
  ComplianceFramework,
  GuardrailControl,
  GuardrailStatus,
  OrgEnvironment,
} from '../types/securebase';

interface GuardrailsViewProps {
  environment: OrgEnvironment;
  cloudProvider: CloudProvider;
  onChangeCloudProvider: (provider: CloudProvider) => void;
  initialFrameworkFilter: ComplianceFramework | 'All';
  selectedGuardrailId: string | null;
  onSelectGuardrail: (id: string | null) => void;
  onRemediateGuardrail: (guardrailId: string) => void;
  onOpenBuyerFunnel: (context: BuyerFunnelContext) => void;
}

export function GuardrailsView({
  environment,
  cloudProvider,
  onChangeCloudProvider,
  initialFrameworkFilter,
  selectedGuardrailId,
  onSelectGuardrail,
  onRemediateGuardrail,
  onOpenBuyerFunnel,
}: GuardrailsViewProps) {
  const [frameworkFilter, setFrameworkFilter] = useState<ComplianceFramework | 'All'>(
    initialFrameworkFilter
  );
  const [statusFilter, setStatusFilter] = useState<GuardrailStatus | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const frameworkOptions: Array<ComplianceFramework | 'All'> = [
    'All',
    'FFIEC',
    'HIPAA',
    'FedRAMP Moderate',
    'SOC 2 Type II',
    'PCI-DSS v4.0',
    'CIS Benchmark',
  ];

  const statusOptions: Array<GuardrailStatus | 'All'> = [
    'All',
    'Critical',
    'Drift Detected',
    'Passing',
  ];

  const filtered = environment.guardrails.filter((g) => {
    const matchesFramework =
      frameworkFilter === 'All' || g.frameworks.includes(frameworkFilter);
    const matchesStatus = statusFilter === 'All' || g.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      g.controlCode.toLowerCase().includes(q) ||
      g.title.toLowerCase().includes(q) ||
      g.affectedTarget.toLowerCase().includes(q);
    return matchesFramework && matchesStatus && matchesSearch;
  });

  const activeGuardrail: GuardrailControl | null =
    environment.guardrails.find((g) => g.id === selectedGuardrailId) ?? null;

  const getActiveSnippet = (g: GuardrailControl) =>
    cloudProvider === 'gcp' ? g.gcpHclSnippet : g.awsHclSnippet;

  const handleApplyFix = (guardrailId: string) => {
    setApplyingId(guardrailId);
    window.setTimeout(() => {
      onRemediateGuardrail(guardrailId);
      setApplyingId(null);
    }, 350);
  };

  const handleCopyTerraform = (guardrail: GuardrailControl) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(getActiveSnippet(guardrail));
    }
    setCopiedId(guardrail.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Security Guardrails &amp; Declarative Controls
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Preventive GCP Organization Policies / AWS SCPs and detective telemetry mapped across frameworks.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeCloudProvider('gcp')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              cloudProvider === 'gcp'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Google Cloud HCL
          </button>
          <button
            type="button"
            onClick={() => onChangeCloudProvider('aws')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              cloudProvider === 'aws'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AWS HCL Parity
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {frameworkOptions.map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() => setFrameworkFilter(fw)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  frameworkFilter === fw
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {fw}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search control ID, title, or target..."
              aria-label="Search guardrails"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Status:</span>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {statusOptions.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-slate-500 tabular-nums">
            Showing {filtered.length} of {environment.guardrails.length} controls
          </span>
        </div>
      </div>

      {/* Guardrails Data Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Control</th>
                <th className="px-4 py-3">Policy &amp; Scope</th>
                <th className="px-4 py-3">Frameworks</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                    No guardrails match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {item.controlCode}
                      </span>
                      <p className="mt-0.5 text-xs text-slate-500">{item.category}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-md">
                      <p className="font-medium text-slate-900">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.affectedTarget} · {item.region}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                      {item.frameworks.join(' · ')}
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      {item.status === 'Passing' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Passing
                        </span>
                      )}
                      {item.status === 'Drift Detected' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Drift Detected
                        </span>
                      )}
                      {item.status === 'Critical' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          Critical
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectGuardrail(item.id)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
                      >
                        {item.status === 'Passing' ? 'Inspect HCL' : 'Inspect & Remediate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect & Remediate Slide-Over Drawer */}
      {activeGuardrail && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guardrail-drawer-title"
        >
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl border-l border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <p className="font-mono text-xs font-medium text-slate-500">
                  {activeGuardrail.controlCode} · {activeGuardrail.category}
                </p>
                <h2
                  id="guardrail-drawer-title"
                  className="mt-1 text-lg font-semibold text-slate-900"
                >
                  {activeGuardrail.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectGuardrail(null)}
                aria-label="Close guardrail inspector"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div>
                  <span className="text-slate-500">Current State</span>
                  <div className="mt-1 font-medium text-slate-900">
                    {activeGuardrail.status}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Severity &amp; Evaluated</span>
                  <div className="mt-1 font-mono text-slate-900 tabular-nums">
                    {activeGuardrail.severity} · {activeGuardrail.lastEvaluated}
                  </div>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Target Resource URI</span>
                  <div className="mt-1 break-all font-mono text-xs text-slate-800">
                    {activeGuardrail.affectedResourceUri}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Control Evaluation Detail
                </h3>
                <p className="text-sm leading-relaxed text-slate-700">
                  {activeGuardrail.description}
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Remediation Plan
                </h3>
                <p className="text-sm leading-relaxed text-slate-700">
                  {activeGuardrail.remediationSummary}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => onChangeCloudProvider('gcp')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        cloudProvider === 'gcp'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      GCP HCL
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeCloudProvider('aws')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        cloudProvider === 'aws'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      AWS HCL
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyTerraform(activeGuardrail)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    {copiedId === activeGuardrail.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy HCL
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-100">
                  <code>{getActiveSnippet(activeGuardrail)}</code>
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 bg-slate-50">
              <span className="text-xs text-slate-500">
                Mapped: {activeGuardrail.frameworks.join(', ')}
              </span>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const g = activeGuardrail;
                    onSelectGuardrail(null);
                    onOpenBuyerFunnel({
                      sourceView: 'guardrails',
                      recommendedSku: 'enterprise',
                      preferredTrack: 'pilot-14d',
                      contextSummary: `${g.controlCode} (${g.frameworks.join(' · ')}) · Org-Wide HCL Guardrail Pilot`,
                    });
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Deploy Org-Wide Pilot
                </button>
                {activeGuardrail.status !== 'Passing' && (
                  <button
                    type="button"
                    disabled={applyingId === activeGuardrail.id}
                    onClick={() => handleApplyFix(activeGuardrail.id)}
                    className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    {applyingId === activeGuardrail.id
                      ? 'Applying Guardrail...'
                      : 'Apply Guardrail Fix'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
