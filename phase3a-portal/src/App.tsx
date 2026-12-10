import { useEffect, useState } from 'react';
import {
  Calculator,
  CalendarClock,
  CheckCircle2,
  FileCode2,
  FolderKanban,
  GitCommitHorizontal,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Vault,
  X,
} from 'lucide-react';
import { AccountsView } from './components/AccountsView';
import { ComplianceProspectView } from './components/ComplianceProspectView';
import { EvidenceView } from './components/EvidenceView';
import { ExaminerPortalView } from './components/ExaminerPortalView';
import { GuardrailsView } from './components/GuardrailsView';
import { IamView } from './components/IamView';
import { MarketplaceModal } from './components/MarketplaceModal';
import { OverviewView } from './components/OverviewView';
import { ProvenanceAndRoiView } from './components/ProvenanceAndRoiView';
import { TcoCalculatorView } from './components/TcoCalculatorView';
import { TerraformView } from './components/TerraformView';
import { INITIAL_ENVIRONMENTS } from './data/demoData';
import {
  BuyerFunnelContext,
  CloudProvider,
  CloudUnit,
  ComplianceFramework,
  DemoView,
  FrameworkSlug,
  OrgEnvironment,
  OrgEnvironmentId,
  ProspectSlug,
} from './types/securebase';
import { buildComplianceUrl, resolvePathRouteState } from './utils/routeState';

const STORAGE_KEY = 'securebase_multicloud_demo_v2';

interface StoredState {
  activeEnvId: OrgEnvironmentId;
  cloudProvider: CloudProvider;
  environments: Record<OrgEnvironmentId, OrgEnvironment>;
}

function loadInitialState(): StoredState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredState;
      if (parsed && parsed.environments && parsed.activeEnvId && parsed.cloudProvider) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean initial state
  }
  return {
    activeEnvId: 'regulated-fed',
    cloudProvider: 'gcp',
    environments: structuredClone(INITIAL_ENVIRONMENTS),
  };
}

export default function App() {
  const initialRoute = resolvePathRouteState(
    window.location.pathname,
    window.location.search
  );

  const [state, setState] = useState<StoredState>(loadInitialState);
  const [activeView, setActiveView] = useState<DemoView>(initialRoute.initialView);
  const [prospect, setProspect] = useState<ProspectSlug>(initialRoute.prospect);
  const [frameworkSlug, setFrameworkSlug] = useState<FrameworkSlug>(initialRoute.framework);
  const [guardrailFrameworkFilter, setGuardrailFrameworkFilter] = useState<
    ComplianceFramework | 'All'
  >('All');
  const [selectedGuardrailId, setSelectedGuardrailId] = useState<string | null>(null);
  const [showMarketplaceModal, setShowMarketplaceModal] = useState(false);
  const [funnelContext, setFunnelContext] = useState<BuyerFunnelContext | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Sync environment preset when deep-linking directly to /compliance?prospect=parkland&framework=hipaa
  useEffect(() => {
    if (initialRoute.prospect === 'parkland') {
      setState((prev) => ({ ...prev, activeEnvId: 'commercial-saas' }));
    } else if (initialRoute.prospect === 'cnb') {
      setState((prev) => ({ ...prev, activeEnvId: 'regulated-fed' }));
    }
  }, [initialRoute.prospect]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3400);
  };

  const activeEnv = state.environments[state.activeEnvId];
  const cloudProvider = state.cloudProvider;

  const openBuyerFunnel = (context?: BuyerFunnelContext) => {
    setFunnelContext(
      context ?? {
        sourceView: activeView,
        recommendedSku: prospect === 'txdob' ? 'fintech-pro' : 'enterprise',
        preferredTrack: 'pilot-14d',
        contextSummary: `${activeEnv.name} · ${cloudProvider.toUpperCase()} Control Plane`,
      }
    );
    setShowMarketplaceModal(true);
  };

  const handleChangeCloudProvider = (provider: CloudProvider) => {
    setState((prev) => ({ ...prev, cloudProvider: provider }));
  };

  const handleSelectEnv = (envId: OrgEnvironmentId) => {
    setState((prev) => ({ ...prev, activeEnvId: envId }));
    setSelectedGuardrailId(null);
    setGuardrailFrameworkFilter('All');
    setMobileMenuOpen(false);
  };

  const handleChangeProspectAndFramework = (
    nextProspect: ProspectSlug,
    nextFramework: FrameworkSlug
  ) => {
    setProspect(nextProspect);
    setFrameworkSlug(nextFramework);
    if (nextProspect === 'parkland') {
      setState((prev) => ({ ...prev, activeEnvId: 'commercial-saas' }));
    } else if (nextProspect === 'cnb') {
      setState((prev) => ({ ...prev, activeEnvId: 'regulated-fed' }));
    }
    const nextUrl = buildComplianceUrl(nextProspect, nextFramework);
    window.history.replaceState(null, '', nextUrl);
  };

  const handleNavigate = (view: DemoView, frameworkFilter?: ComplianceFramework) => {
    setActiveView(view);
    if (view === 'compliance') {
      const nextUrl = buildComplianceUrl(prospect, frameworkSlug);
      window.history.replaceState(null, '', nextUrl);
    } else if (view === 'examiner') {
      window.history.replaceState(null, '', '/examiner');
    } else if (view === 'provenance') {
      window.history.replaceState(null, '', '/provenance');
    } else if (view === 'tco') {
      window.history.replaceState(null, '', '/tco');
    } else {
      window.history.replaceState(null, '', '/');
    }

    if (frameworkFilter) {
      setGuardrailFrameworkFilter(frameworkFilter);
    } else if (view !== 'guardrails') {
      setGuardrailFrameworkFilter('All');
    }
    setMobileMenuOpen(false);
  };

  const handleSelectGuardrailFromOverview = (guardrailId: string) => {
    setSelectedGuardrailId(guardrailId);
    setGuardrailFrameworkFilter('All');
    setActiveView('guardrails');
  };

  const handleRemediateGuardrail = (guardrailId: string) => {
    const target = activeEnv.guardrails.find((g) => g.id === guardrailId);
    if (!target) return;

    const nowUtc = new Date().toISOString().slice(11, 16) + ' UTC';

    setState((prev) => {
      const env = prev.environments[prev.activeEnvId];
      const updatedGuardrails = env.guardrails.map((g) =>
        g.id === guardrailId
          ? { ...g, status: 'Passing' as const, lastEvaluated: 'Just now' }
          : g
      );

      const updateUnits = (list: CloudUnit[]) =>
        list.map((unit) => {
          if (target.affectedTarget.includes(unit.name) && unit.openFindings > 0) {
            return {
              ...unit,
              openFindings: Math.max(0, unit.openFindings - 1),
              threatDetectionEnabled:
                target.controlCode === 'SB-DET-021' ? true : unit.threatDetectionEnabled,
            };
          }
          return unit;
        });

      const newActivity = {
        id: `act-${Date.now()}`,
        timestamp: nowUtc,
        actor: 'SecureBase HCL Engine',
        action: `Applied ${prev.cloudProvider.toUpperCase()} remediation for ${target.controlCode}`,
        target: target.affectedTarget,
        outcome: 'Remediated' as const,
      };

      return {
        ...prev,
        environments: {
          ...prev.environments,
          [prev.activeEnvId]: {
            ...env,
            guardrails: updatedGuardrails,
            units: {
              gcp: updateUnits(env.units.gcp),
              aws: updateUnits(env.units.aws),
            },
            activityLog: [newActivity, ...env.activityLog],
          },
        },
      };
    });

    showToast(`Remediated ${target.controlCode} across ${cloudProvider.toUpperCase()} parity.`);
  };

  const handleProvisionUnit = (newUnit: Omit<CloudUnit, 'id' | 'lastSynced'>) => {
    const nowUtc = new Date().toISOString().slice(11, 16) + ' UTC';
    const created: CloudUnit = {
      ...newUnit,
      id: `unit-${Date.now()}`,
      lastSynced: 'Just now',
    };

    setState((prev) => {
      const env = prev.environments[prev.activeEnvId];
      const provider = prev.cloudProvider;
      return {
        ...prev,
        environments: {
          ...prev.environments,
          [prev.activeEnvId]: {
            ...env,
            units: {
              ...env.units,
              [provider]: [...env.units[provider], created],
            },
            activityLog: [
              {
                id: `act-${Date.now()}`,
                timestamp: nowUtc,
                actor: 'Keyless Account Factory',
                action: `Provisioned ${provider.toUpperCase()} ${created.name} in ${created.hierarchyNode}`,
                target: created.unitId,
                outcome: 'Provisioned',
              },
              ...env.activityLog,
            ],
          },
        },
      };
    });

    showToast(`Provisioned ${created.name} (${created.unitId}).`);
  };

  const handleHardenPrincipal = (principalId: string) => {
    const target = activeEnv.iamPrincipals.find((p) => p.id === principalId);
    if (!target) return;
    const nowUtc = new Date().toISOString().slice(11, 16) + ' UTC';

    setState((prev) => {
      const env = prev.environments[prev.activeEnvId];
      const updatedIam = env.iamPrincipals.map((p) =>
        p.id === principalId
          ? {
              ...p,
              type: 'WIF / OIDC Federation' as const,
              mfaEnforced: true,
              sessionDurationSeconds: 3600,
              riskFlag: 'Compliant' as const,
            }
          : p
      );

      return {
        ...prev,
        environments: {
          ...prev.environments,
          [prev.activeEnvId]: {
            ...env,
            iamPrincipals: updatedIam,
            activityLog: [
              {
                id: `act-${Date.now()}`,
                timestamp: nowUtc,
                actor: 'WIF / OIDC Governance',
                action: `Migrated ${target.name} to keyless 3600s federation`,
                target: target.scope,
                outcome: 'Enforced',
              },
              ...env.activityLog,
            ],
          },
        },
      };
    });

    showToast(`Enforced 3600s keyless WIF/OIDC on ${target.name}.`);
  };

  const handleGenerateSnapshot = () => {
    const now = new Date();
    const timestamp = now.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    const timeShort = now.toISOString().slice(11, 16) + ' UTC';
    const primaryFw = activeEnv.primaryFrameworks[0] ?? 'FFIEC';
    const hashHex = Math.random().toString(16).slice(2, 14);

    setState((prev) => {
      const env = prev.environments[prev.activeEnvId];
      const newEvidence = {
        id: `ev-${Date.now()}`,
        packageName: `${primaryFw.replace(/\s+/g, '-')}-OnDemand-WORM-Snapshot`,
        framework: primaryFw,
        controlRange: '7-Year Immutable Verification',
        collectedAt: timestamp,
        artifactCount: env.units[prev.cloudProvider].length * 12 + env.guardrails.length,
        sha256Prefix: `${hashHex}...9a4c`,
        gcpBucketUri: `gs://sb-worm-vault-ent-us-south1/${primaryFw.toLowerCase().replace(/\s+/g, '')}-${Date.now()}.json`,
        awsBucketUri: `s3://sb-worm-vault-ent-us-east-1/${primaryFw.toLowerCase().replace(/\s+/g, '')}-${Date.now()}.json`,
        status: 'Verified' as const,
      };

      return {
        ...prev,
        environments: {
          ...prev.environments,
          [prev.activeEnvId]: {
            ...env,
            evidenceItems: [newEvidence, ...env.evidenceItems],
            activityLog: [
              {
                id: `act-${Date.now()}`,
                timestamp: timeShort,
                actor: '7-Year WORM Vault',
                action: `Sealed SHA-256 ${primaryFw} evidence snapshot`,
                target: newEvidence.packageName,
                outcome: 'Exported',
              },
              ...env.activityLog,
            ],
          },
        },
      };
    });

    showToast('Sealed fresh 7-year WORM evidence package.');
  };

  const handleResetDemo = () => {
    const fresh: StoredState = {
      activeEnvId: state.activeEnvId,
      cloudProvider: 'gcp',
      environments: structuredClone(INITIAL_ENVIRONMENTS),
    };
    setState(fresh);
    setSelectedGuardrailId(null);
    showToast('Multi-cloud sandbox restored to initial posture.');
  };

  const navItems: Array<{ id: DemoView; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Multi-Cloud Overview', icon: LayoutDashboard },
    { id: 'compliance', label: '90-Day Compliance Brief', icon: CalendarClock },
    { id: 'examiner', label: 'Texas DOB Examiner', icon: Landmark },
    { id: 'provenance', label: 'KMS Provenance & GRC', icon: GitCommitHorizontal },
    { id: 'tco', label: 'TCO & WORM Savings', icon: Calculator },
    {
      id: 'accounts',
      label: cloudProvider === 'gcp' ? 'GCP Projects & Folders' : 'AWS Accounts & OUs',
      icon: FolderKanban,
    },
    { id: 'guardrails', label: 'Guardrails & Controls', icon: ShieldCheck },
    { id: 'iam', label: 'Keyless WIF / OIDC', icon: KeyRound },
    { id: 'evidence', label: '7-Year WORM Vault', icon: Vault },
    { id: 'terraform', label: 'Terraform HCL Baseline', icon: FileCode2 },
  ];

  const activeViewLabel =
    navItems.find((item) => item.id === activeView)?.label ?? 'Multi-Cloud Overview';

  const openDriftCount = activeEnv.guardrails.filter((g) => g.status !== 'Passing').length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center px-6 border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            SecureBase
          </button>
        </div>

        <div className="p-4 border-b border-slate-100">
          <label
            htmlFor="org-env-selector"
            className="block text-xs font-medium text-slate-500 mb-1.5"
          >
            Multi-Cloud Organization
          </label>
          <select
            id="org-env-selector"
            value={state.activeEnvId}
            onChange={(e) => handleSelectEnv(e.target.value as OrgEnvironmentId)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none"
          >
            <option value="regulated-fed">Financial &amp; Public Sector</option>
            <option value="commercial-saas">Healthcare (HIPAA / PCI)</option>
            <option value="sandbox-eval">Sandbox Evaluation Org</option>
          </select>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'guardrails' && openDriftCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-slate-300' : 'text-amber-700'
                    }`}
                  >
                    {openDriftCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500 space-y-1">
          <p className="font-medium text-slate-700">Sandbox Demo · Synthetic Telemetry</p>
          <p>TxImhotep LLC · GCP &amp; AWS Private Offers</p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-72 max-w-full flex-col bg-white border-r border-slate-200">
            <div className="flex h-14 items-center justify-between px-5 border-b border-slate-200">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                SecureBase
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100">
              <label
                htmlFor="mobile-org-selector"
                className="block text-xs font-medium text-slate-500 mb-1.5"
              >
                Multi-Cloud Organization
              </label>
              <select
                id="mobile-org-selector"
                value={state.activeEnvId}
                onChange={(e) => handleSelectEnv(e.target.value as OrgEnvironmentId)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900"
              >
                <option value="regulated-fed">Financial &amp; Public Sector</option>
                <option value="commercial-saas">Healthcare (HIPAA / PCI)</option>
                <option value="sandbox-eval">Sandbox Evaluation Org</option>
              </select>
            </div>

            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-30 flex h-14 lg:h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 sm:px-8 backdrop-blur-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-500 hidden sm:inline whitespace-nowrap">
                demo.securebase.tximhotep.com
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">{activeViewLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openBuyerFunnel()}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Start Keyless Pilot
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8 max-w-[1280px] w-full mx-auto">
          {activeView === 'compliance' && (
            <ComplianceProspectView
              cloudProvider={cloudProvider}
              onChangeCloudProvider={handleChangeCloudProvider}
              prospect={prospect}
              framework={frameworkSlug}
              onChangeProspectAndFramework={handleChangeProspectAndFramework}
              environment={activeEnv}
              onRemediateGuardrail={handleRemediateGuardrail}
              onToast={showToast}
              onOpenBuyerFunnel={openBuyerFunnel}
            />
          )}

          {activeView === 'examiner' && (
            <ExaminerPortalView
              cloudProvider={cloudProvider}
              onToast={showToast}
              onOpenBuyerFunnel={openBuyerFunnel}
            />
          )}

          {activeView === 'provenance' && (
            <ProvenanceAndRoiView
              onToast={showToast}
              onOpenBuyerFunnel={openBuyerFunnel}
            />
          )}

          {activeView === 'tco' && (
            <TcoCalculatorView
              cloudProvider={cloudProvider}
              onChangeCloudProvider={handleChangeCloudProvider}
              onToast={showToast}
              onOpenBuyerFunnel={openBuyerFunnel}
            />
          )}

          {activeView === 'overview' && (
            <OverviewView
              environment={activeEnv}
              cloudProvider={cloudProvider}
              onChangeCloudProvider={handleChangeCloudProvider}
              onNavigate={handleNavigate}
              onSelectGuardrail={handleSelectGuardrailFromOverview}
              onOpenBuyerFunnel={openBuyerFunnel}
            />
          )}

          {activeView === 'accounts' && (
            <AccountsView
              environment={activeEnv}
              cloudProvider={cloudProvider}
              onChangeCloudProvider={handleChangeCloudProvider}
              onProvisionUnit={handleProvisionUnit}
            />
          )}

          {activeView === 'guardrails' && (
            <GuardrailsView
              key={`${state.activeEnvId}-${guardrailFrameworkFilter}`}
              environment={activeEnv}
              cloudProvider={cloudProvider}
              onChangeCloudProvider={handleChangeCloudProvider}
              initialFrameworkFilter={guardrailFrameworkFilter}
              selectedGuardrailId={selectedGuardrailId}
              onSelectGuardrail={setSelectedGuardrailId}
              onRemediateGuardrail={handleRemediateGuardrail}
              onOpenBuyerFunnel={openBuyerFunnel}
            />
          )}

          {activeView === 'iam' && (
            <IamView
              environment={activeEnv}
              onHardenPrincipal={handleHardenPrincipal}
            />
          )}

          {activeView === 'evidence' && (
            <EvidenceView
              environment={activeEnv}
              cloudProvider={cloudProvider}
              onChangeCloudProvider={handleChangeCloudProvider}
              onGenerateSnapshot={handleGenerateSnapshot}
              onOpenTco={() => handleNavigate('tco')}
            />
          )}

          {activeView === 'terraform' && (
            <TerraformView
              environment={activeEnv}
              cloudProvider={cloudProvider}
              onChangeCloudProvider={handleChangeCloudProvider}
              onOpenBuyerFunnel={openBuyerFunnel}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-4 sm:px-8">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-2 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Sandbox Demo (Synthetic Data) · SecureBase by TxImhotep LLC · Zero-Data-Custody Multi-Cloud Compliance
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleResetDemo}
                className="text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                Reset Sandbox Data
              </button>
              <button
                type="button"
                onClick={() =>
                  openBuyerFunnel({
                    sourceView: activeView,
                    recommendedSku: prospect === 'txdob' ? 'fintech-pro' : 'enterprise',
                    preferredTrack: cloudProvider === 'gcp' ? 'gcp-private-offer' : 'aws-cppo',
                    contextSummary: `${activeEnv.name} · ${cloudProvider.toUpperCase()} Marketplace Private Offer`,
                  })
                }
                className="font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
              >
                Marketplace Private Offer
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Action Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      <MarketplaceModal
        isOpen={showMarketplaceModal}
        onClose={() => setShowMarketplaceModal(false)}
        onResetDemo={handleResetDemo}
        cloudProvider={cloudProvider}
        prospect={prospect}
        framework={frameworkSlug}
        guardrails={activeEnv.guardrails}
        funnelContext={funnelContext}
        onToast={showToast}
      />
    </div>
  );
}
