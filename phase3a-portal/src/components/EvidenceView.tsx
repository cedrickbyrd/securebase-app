import { Calculator, CheckCircle2, Clock, Download, FileCheck2 } from 'lucide-react';
import { AuditEvidenceItem, CloudProvider, OrgEnvironment } from '../types/securebase';

interface EvidenceViewProps {
  environment: OrgEnvironment;
  cloudProvider: CloudProvider;
  onChangeCloudProvider: (provider: CloudProvider) => void;
  onGenerateSnapshot: () => void;
  onOpenTco: () => void;
}

export function EvidenceView({
  environment,
  cloudProvider,
  onChangeCloudProvider,
  onGenerateSnapshot,
  onOpenTco,
}: EvidenceViewProps) {
  const handleDownloadJson = (item: AuditEvidenceItem) => {
    const payload = {
      generator: 'SecureBase by TxImhotep LLC',
      cloudProvider: cloudProvider.toUpperCase(),
      organizationId: cloudProvider === 'gcp' ? environment.gcpOrgId : environment.awsOrgId,
      environment: environment.name,
      region: cloudProvider === 'gcp' ? environment.gcpRegion : environment.awsRegion,
      evidencePackage: item.packageName,
      framework: item.framework,
      controlRange: item.controlRange,
      wormVaultUri: cloudProvider === 'gcp' ? item.gcpBucketUri : item.awsBucketUri,
      retentionLock: '7_YEARS_WORM_IMMUTABLE',
      collectedAt: item.collectedAt,
      sha256Prefix: item.sha256Prefix,
      managedUnitsCount: environment.units[cloudProvider].length,
      passingGuardrails: environment.guardrails.filter((g) => g.status === 'Passing').length,
      totalGuardrails: environment.guardrails.length,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${item.packageName.toLowerCase()}-${cloudProvider}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            7-Year Immutable WORM Evidence Vault
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cryptographically hashed compliance snapshots locked via GCS Bucket Lock (gs://) and AWS S3 Object Lock (s3://).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onChangeCloudProvider('gcp')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                cloudProvider === 'gcp'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              GCS Bucket Lock (gs://)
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
              S3 Object Lock (s3://)
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenTco}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            Compare 7-Year TCO
          </button>

          <button
            type="button"
            onClick={onGenerateSnapshot}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            Seal Fresh WORM Snapshot
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Evidence Package &amp; Vault URI</th>
                <th className="px-4 py-3">Framework &amp; Controls</th>
                <th className="px-4 py-3">Collected</th>
                <th className="px-4 py-3">SHA-256 Digest</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Export</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {environment.evidenceItems.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <span className="font-medium text-slate-900">{item.packageName}</span>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 break-all">
                      {cloudProvider === 'gcp' ? item.gcpBucketUri : item.awsBucketUri}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-700">
                    <div className="font-medium text-slate-900">{item.framework}</div>
                    <div className="font-mono text-slate-500">{item.controlRange}</div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {item.collectedAt}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {item.sha256Prefix}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {item.status === 'Verified' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        WORM Locked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Pending Refresh
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleDownloadJson(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download JSON
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
