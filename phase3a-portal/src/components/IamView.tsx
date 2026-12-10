import { AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { OrgEnvironment } from '../types/securebase';

interface IamViewProps {
  environment: OrgEnvironment;
  onHardenPrincipal: (principalId: string) => void;
}

export function IamView({ environment, onHardenPrincipal }: IamViewProps) {
  const compliantCount = environment.iamPrincipals.filter(
    (p) => p.riskFlag === 'Compliant'
  ).length;
  const exceptionCount = environment.iamPrincipals.length - compliantCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Keyless Federation &amp; Zero-Trust IAM
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            3600-second Workload Identity Federation (GCP WIF) and IAM OIDC roles with read-only metadata scopes.
          </p>
        </div>
        <div className="text-xs text-slate-600 tabular-nums">
          {compliantCount} compliant · {exceptionCount} requiring keyless migration
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Principal / Federation Identity</th>
                <th className="px-4 py-3">Federation Type</th>
                <th className="px-4 py-3">Scope</th>
                <th className="px-4 py-3">Token Cap</th>
                <th className="px-4 py-3">MFA</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {environment.iamPrincipals.map((principal) => (
                <tr key={principal.id} className="transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="font-medium text-slate-900">{principal.name}</span>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {principal.privilegeLevel} · Last used {principal.lastActivity}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                    {principal.type}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">{principal.scope}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                    {principal.sessionDurationSeconds}s
                  </td>
                  <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                    {principal.mfaEnforced ? (
                      <span className="text-emerald-700 font-medium">Required</span>
                    ) : (
                      <span className="text-red-700 font-medium">Static Key</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {principal.riskFlag === 'Compliant' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Compliant
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        {principal.riskFlag}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    {principal.riskFlag === 'Compliant' ? (
                      <span className="text-xs text-slate-400">3600s Enforced</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onHardenPrincipal(principal.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        Enforce 3600s WIF
                      </button>
                    )}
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
