import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Search, X } from 'lucide-react';
import { CloudProvider, CloudUnit, OrgEnvironment } from '../types/securebase';

interface AccountsViewProps {
  environment: OrgEnvironment;
  cloudProvider: CloudProvider;
  onChangeCloudProvider: (provider: CloudProvider) => void;
  onProvisionUnit: (newUnit: Omit<CloudUnit, 'id' | 'lastSynced'>) => void;
}

export function AccountsView({
  environment,
  cloudProvider,
  onChangeCloudProvider,
  onProvisionUnit,
}: AccountsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [nodeFilter, setNodeFilter] = useState<string>('All');
  const [showProvisionModal, setShowProvisionModal] = useState(false);

  const units = environment.units[cloudProvider];
  const hierarchyOptions = ['All', ...Array.from(new Set(units.map((u) => u.hierarchyNode)))];

  const [unitName, setUnitName] = useState('');
  const [selectedNode, setSelectedNode] = useState(
    cloudProvider === 'gcp' ? 'Workloads Folder' : 'Workloads OU'
  );
  const [selectedRegion, setSelectedRegion] = useState(
    cloudProvider === 'gcp' ? environment.gcpRegion : environment.awsRegion
  );
  const [enableTelemetry, setEnableTelemetry] = useState(true);
  const [formError, setFormError] = useState('');

  const filteredUnits = units.filter((u) => {
    const matchesNode = nodeFilter === 'All' || u.hierarchyNode === nodeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.unitId.toLowerCase().includes(q) ||
      u.primaryRegion.toLowerCase().includes(q);
    return matchesNode && matchesQuery;
  });

  const handleProvisionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = unitName.trim().toLowerCase().replace(/\s+/g, '-');
    if (!trimmed || trimmed.length < 3) {
      setFormError('Enter an alias of at least 3 characters.');
      return;
    }

    const generatedId =
      cloudProvider === 'gcp'
        ? `prj-${trimmed.slice(0, 18)}-${Math.floor(10 + Math.random() * 89)}`
        : String(Math.floor(100000000000 + Math.random() * 899999999999));

    onProvisionUnit({
      unitId: generatedId,
      name: trimmed,
      hierarchyNode: selectedNode,
      primaryRegion: selectedRegion,
      baselineVersion: '2026.4',
      policyEnforced: true,
      auditLogActive: true,
      threatDetectionEnabled: enableTelemetry,
      openFindings: enableTelemetry ? 0 : 1,
    });

    setUnitName('');
    setFormError('');
    setShowProvisionModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {cloudProvider === 'gcp'
              ? 'GCP Projects & Organization Folders'
              : 'AWS Accounts & Organizational Units'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Enrolled cloud units under{' '}
            {cloudProvider === 'gcp'
              ? `GCP Org ${environment.gcpOrgId}`
              : `AWS Org ${environment.awsOrgId}`}{' '}
            with keyless 3600s WIF/OIDC baseline provisioning.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                onChangeCloudProvider('gcp');
                setNodeFilter('All');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                cloudProvider === 'gcp'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google Cloud
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeCloudProvider('aws');
                setNodeFilter('All');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                cloudProvider === 'aws'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              AWS
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedNode(cloudProvider === 'gcp' ? 'Workloads Folder' : 'Workloads OU');
              setSelectedRegion(
                cloudProvider === 'gcp' ? environment.gcpRegion : environment.awsRegion
              );
              setShowProvisionModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Provision {cloudProvider === 'gcp' ? 'Project' : 'Account'}
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {hierarchyOptions.map((node) => (
            <button
              key={node}
              type="button"
              onClick={() => setNodeFilter(node)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                nodeFilter === node
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {node}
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
            placeholder={
              cloudProvider === 'gcp'
                ? 'Search project name or ID...'
                : 'Search account alias or 12-digit ID...'
            }
            aria-label="Search cloud units"
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
        </div>
      </div>

      {/* High-Density Cloud Units Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">
                  {cloudProvider === 'gcp' ? 'Project Name' : 'Account Alias'}
                </th>
                <th className="px-4 py-3">
                  {cloudProvider === 'gcp' ? 'Project ID' : 'Account ID'}
                </th>
                <th className="px-4 py-3">
                  {cloudProvider === 'gcp' ? 'Folder' : 'Organizational Unit'}
                </th>
                <th className="px-4 py-3">Region</th>
                <th className="px-4 py-3">Security Baseline</th>
                <th className="px-4 py-3">Posture</th>
                <th className="px-4 py-3 text-right">Open Findings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUnits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    No cloud units match the current filter.
                  </td>
                </tr>
              ) : (
                filteredUnits.map((unit) => (
                  <tr key={unit.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {unit.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {unit.unitId}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {unit.hierarchyNode}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {unit.primaryRegion}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      v{unit.baselineVersion} ·{' '}
                      {unit.policyEnforced ? 'Org Policy Locked' : 'Unattached'} ·{' '}
                      {unit.threatDetectionEnabled
                        ? cloudProvider === 'gcp'
                          ? 'SCC Active'
                          : 'GuardDuty On'
                        : 'Telemetry Off'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {unit.openFindings === 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Compliant
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Review Needed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {unit.openFindings}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Provision Cloud Unit Modal */}
      {showProvisionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="provision-unit-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 id="provision-unit-title" className="text-lg font-semibold text-slate-900">
                Provision {cloudProvider === 'gcp' ? 'GCP Project' : 'AWS Account'}
              </h2>
              <button
                type="button"
                onClick={() => setShowProvisionModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleProvisionSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="new-unit-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  {cloudProvider === 'gcp' ? 'Project Name' : 'AWS Account Alias'}
                </label>
                <input
                  id="new-unit-name"
                  type="text"
                  value={unitName}
                  onChange={(e) => {
                    setUnitName(e.target.value);
                    setFormError('');
                  }}
                  placeholder={
                    cloudProvider === 'gcp'
                      ? 'e.g. txim-prod-ledger'
                      : 'e.g. txim-prod-analytics'
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
                {formError && <p className="mt-1 text-xs text-red-600">{formError}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-unit-node" className="block text-xs font-medium text-slate-700">
                    Target {cloudProvider === 'gcp' ? 'Folder' : 'OU'}
                  </label>
                  <select
                    id="new-unit-node"
                    value={selectedNode}
                    onChange={(e) => setSelectedNode(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    {cloudProvider === 'gcp' ? (
                      <>
                        <option value="Workloads Folder">Workloads Folder</option>
                        <option value="Infrastructure Folder">Infrastructure Folder</option>
                        <option value="Security Folder">Security Folder</option>
                        <option value="Sandbox Folder">Sandbox Folder</option>
                      </>
                    ) : (
                      <>
                        <option value="Workloads OU">Workloads OU</option>
                        <option value="Infrastructure OU">Infrastructure OU</option>
                        <option value="Security OU">Security OU</option>
                        <option value="Sandbox OU">Sandbox OU</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="new-unit-region"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Primary Region
                  </label>
                  <select
                    id="new-unit-region"
                    value={selectedRegion}
                    onChange={(e) => setSelectedRegion(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    {cloudProvider === 'gcp' ? (
                      <>
                        <option value="us-south1">us-south1 (Dallas)</option>
                        <option value="us-central1">us-central1</option>
                        <option value="us-east1">us-east1</option>
                      </>
                    ) : (
                      <>
                        <option value="us-east-1">us-east-1</option>
                        <option value="us-east-2">us-east-2</option>
                        <option value="us-west-2">us-west-2</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableTelemetry}
                  onChange={(e) => setEnableTelemetry(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
                <span>
                  Enforce keyless 3600s WIF/OIDC federation, 7-year WORM sink, and SecureBase v2026.4 baseline.
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProvisionModal(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  Provision {cloudProvider === 'gcp' ? 'Project' : 'Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
