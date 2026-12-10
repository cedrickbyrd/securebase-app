import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FolderTree,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Vault,
} from 'lucide-react';
import {
  BuyerFunnelContext,
  CloudProvider,
  ComplianceFramework,
  DemoView,
  OrgEnvironment,
} from '../types/securebase';

interface OverviewViewProps {
  environment: OrgEnvironment;
  cloudProvider: CloudProvider;
  onChangeCloudProvider: (provider: CloudProvider) => void;
  onNavigate: (view: DemoView, frameworkFilter?: ComplianceFramework) => void;
  onSelectGuardrail: (guardrailId: string) => void;
  onOpenBuyerFunnel: (context: BuyerFunnelContext) => void;
}

export function OverviewView({
  environment,
  cloudProvider,
  onChangeCloudProvider,
  onNavigate,
  onSelectGuardrail,
  onOpenBuyerFunnel,
}: OverviewViewProps) {
  const units = environment.units[cloudProvider];
  const totalUnits = units.length;
  const protectedCount = units.filter((u) => u.policyEnforced).length;
  const totalGuardrails = environment.guardrails.length;
  const passingGuardrails = environment.guardrails.filter((g) => g.status === 'Passing').length;
  const compliancePct =
    totalGuardrails > 0 ? Math.round((passingGuardrails / totalGuardrails) * 100) : 100;
  const openFindings = environment.guardrails.filter((g) => g.status !== 'Passing');

  const frameworkStats = environment.primaryFrameworks.map((framework) => {
    const mapped = environment.guardrails.filter((g) => g.frameworks.includes(framework));
    const passing = mapped.filter((g) => g.status === 'Passing').length;
    const pct = mapped.length > 0 ? Math.round((passing / mapped.length) * 100) : 100;
    return {
      framework,
      total: mapped.length,
      passing,
      pct,
    };
  });

  const activeOrgId = cloudProvider === 'gcp' ? environment.gcpOrgId : environment.awsOrgId;
  const activeRegion = cloudProvider === 'gcp' ? environment.gcpRegion : environment.awsRegion;
  const unitNoun = cloudProvider === 'gcp' ? 'GCP Projects' : 'AWS Accounts';

  return (
    <div className="space-y-8">
      {/* Executive Intro Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-slate-500">
            SecureBase by TxImhotep LLC · {cloudProvider === 'gcp' ? 'Google Cloud' : 'AWS'} Organization {activeOrgId} · {activeRegion}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl text-balance">
            {environment.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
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
              Google Cloud (GCP)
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
              AWS Parity
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('compliance')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            Open 90-Day Compliance Brief
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Three Centered Architectural Capability Badges */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('iam')}
          className="inline-flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
        >
          <KeyRound className="h-4 w-4 text-[#1E40AF] shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium text-slate-900 whitespace-nowrap">
            Zero-Data-Custody · Keyless 3600s WIF / OIDC
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('guardrails')}
          className="inline-flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
        >
          <ShieldCheck className="h-4 w-4 text-[#1E40AF] shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium text-slate-900 whitespace-nowrap">
            Declarative HCL Guardrails (GCP &amp; AWS)
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('evidence')}
          className="inline-flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
        >
          <Vault className="h-4 w-4 text-[#1E40AF] shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium text-slate-900 whitespace-nowrap">
            7-Year Immutable WORM Evidence Vaults
          </span>
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Managed {unitNoun}</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {totalUnits}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {protectedCount}/{totalUnits} Policy Locked
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Baseline v2026.4 · Zero static credentials
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Control Compliance</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {compliancePct}%
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {passingGuardrails}/{totalGuardrails} Passing
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${compliancePct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Open Drift &amp; Findings</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {openFindings.length}
            </span>
            {openFindings.length === 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Zero Drift
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                HCL Diff Ready
              </span>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Multi-cloud {cloudProvider.toUpperCase()} remediation ready
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">7-Year WORM Vault</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
              {environment.evidenceItems.length}
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {cloudProvider === 'gcp' ? 'gs:// Lock' : 's3:// Lock'}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Rotating KMS CMEK · SHA-256 sealed
          </p>
        </div>
      </div>

      {/* Main Two-Column Section: Framework Readiness + Landing Zone Hierarchy */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Compliance Framework Readiness
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Click any framework to filter preventive org policies and detective telemetry.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('evidence')}
                className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap shrink-0"
              >
                WORM Vault
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {frameworkStats.map((item) => (
                <button
                  key={item.framework}
                  type="button"
                  onClick={() => onNavigate('guardrails', item.framework)}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:bg-slate-50/80 px-2 -mx-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-slate-700 shrink-0" aria-hidden="true" />
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {item.framework}
                      </span>
                    </div>
                    <p className="mt-1 pl-6 text-xs text-slate-500 tabular-nums">
                      {item.passing} of {item.total} mapped guardrails passing
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="hidden sm:block w-28 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          item.pct === 100
                            ? 'bg-emerald-600'
                            : item.pct >= 70
                              ? 'bg-amber-600'
                              : 'bg-red-600'
                        }`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-sm font-medium text-slate-900 tabular-nums w-11 text-right">
                      {item.pct}%
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Zero customer payload custody · Read-only control-plane metadata</span>
            <button
              type="button"
              onClick={() => onNavigate('terraform')}
              className="font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              View HCL Baseline
            </button>
          </div>
        </section>

        {/* Cloud Hierarchy Map */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {cloudProvider === 'gcp' ? 'GCP Folder Topology' : 'AWS OU Topology'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {cloudProvider === 'gcp'
                    ? 'Google Cloud Organization hierarchy and delegated security projects'
                    : 'AWS Organizations hierarchy and delegated security boundaries'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('accounts')}
                className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap shrink-0"
              >
                Manage {cloudProvider === 'gcp' ? 'Projects' : 'Accounts'}
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FolderTree className="h-4 w-4 text-slate-700" aria-hidden="true" />
                    <span className="text-xs font-semibold text-slate-900">
                      Organization Root
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {activeOrgId}
                  </span>
                </div>
              </div>

              <div className="ml-4 border-l border-slate-200 pl-4 space-y-2.5">
                {Array.from(new Set(units.map((u) => u.hierarchyNode))).map((node) => {
                  const nodeUnits = units.filter((u) => u.hierarchyNode === node);
                  const nodeFindings = nodeUnits.reduce((sum, u) => sum + u.openFindings, 0);
                  return (
                    <button
                      key={node}
                      type="button"
                      onClick={() => onNavigate('accounts')}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">{node}</span>
                        <span className="text-xs text-slate-500 tabular-nums">
                          {nodeUnits.length}{' '}
                          {cloudProvider === 'gcp'
                            ? nodeUnits.length === 1
                              ? 'project'
                              : 'projects'
                            : nodeUnits.length === 1
                              ? 'account'
                              : 'accounts'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="truncate">
                          {nodeUnits.map((u) => u.name).join(', ')}
                        </span>
                        {nodeFindings === 0 ? (
                          <span className="text-emerald-700 font-medium whitespace-nowrap shrink-0">
                            Nominal
                          </span>
                        ) : (
                          <span className="text-amber-700 font-medium whitespace-nowrap shrink-0 tabular-nums">
                            {nodeFindings} {nodeFindings === 1 ? 'finding' : 'findings'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="mt-5 text-xs text-slate-500">
            Keyless 3600s WIF/OIDC evaluation with zero storage payload access.
          </p>
        </section>
      </div>

      {/* Bottom Split: Actionable Findings Queue + Audit Activity Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Active Drift &amp; Remediation Queue
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Click any finding to inspect the affected resource URI and apply the {cloudProvider.toUpperCase()} HCL fix.
              </p>
            </div>
          </div>

          {openFindings.length === 0 ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-900">
                All guardrails are passing
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Zero configuration drift or policy violations remain in {environment.name}.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {openFindings.map((finding) => (
                <button
                  key={finding.id}
                  type="button"
                  onClick={() => onSelectGuardrail(finding.id)}
                  className="flex w-full items-start justify-between gap-4 py-4 text-left transition-colors hover:bg-slate-50/80 px-2 -mx-2 rounded-lg"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">
                        {finding.controlCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{finding.affectedTarget}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{finding.title}</p>
                    <p className="text-xs text-slate-500">{finding.frameworks.join(' · ')}</p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 pt-0.5">
                    {finding.status === 'Critical' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        Critical
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        Drift Detected
                      </span>
                    )}
                    <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Governance Activity</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Immutable ledger of guardrail evaluations and operator actions
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {environment.activityLog.slice(0, 6).map((event) => (
              <div key={event.id} className="py-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-900">{event.outcome}</span>
                  <span className="font-mono text-slate-500 tabular-nums">{event.timestamp}</span>
                </div>
                <p className="text-sm text-slate-700">{event.action}</p>
                <p className="font-mono text-xs text-slate-500 truncate">
                  {event.actor} · {event.target}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Buyer Conversion Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Sandbox Evaluation · Ready in &lt;15 Minutes via Keyless 3600s WIF / OIDC
          </p>
          <h2 className="text-base font-semibold text-slate-900">
            Validate SecureBase against your live {cloudProvider === 'gcp' ? 'Google Cloud Organization' : 'AWS Organization'}
          </h2>
          <p className="text-xs text-slate-600">
            Deploy read-only metadata evaluation with zero customer payload custody, or procure directly through GCP Committed-Spend (CUD) / AWS CPPO.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('tco')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            7-Year WORM TCO Calculator
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenBuyerFunnel({
                sourceView: 'overview',
                recommendedSku: 'enterprise',
                preferredTrack: 'pilot-14d',
                contextSummary: `${environment.name} · ${cloudProvider.toUpperCase()} (${compliancePct}% posture · ${totalUnits} ${unitNoun})`,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
          >
            Start 14-Day Keyless Pilot
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
