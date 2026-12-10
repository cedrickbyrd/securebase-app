import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Download } from 'lucide-react';
import {
  BuyerFunnelContext,
  CloudProvider,
  OrgEnvironment,
} from '../types/securebase';

interface TerraformViewProps {
  environment: OrgEnvironment;
  cloudProvider: CloudProvider;
  onChangeCloudProvider: (provider: CloudProvider) => void;
  onOpenBuyerFunnel: (context: BuyerFunnelContext) => void;
}

export function TerraformView({
  environment,
  cloudProvider,
  onChangeCloudProvider,
  onOpenBuyerFunnel,
}: TerraformViewProps) {
  const [overlay, setOverlay] = useState<'ffiec' | 'hipaa' | 'fedramp-moderate' | 'soc2'>(
    'ffiec'
  );
  const [modules, setModules] = useState({
    wifFederation: true,
    wormVault7Yr: true,
    kmsCmekRotation: true,
    vpcPerimeter: true,
    orgAuditLogs: true,
    threatTelemetry: true,
  });
  const [copied, setCopied] = useState(false);

  const toggleModule = (key: keyof typeof modules) => {
    setModules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const generatedHcl = useMemo(() => {
    const enabledList = Object.entries(modules)
      .filter(([, enabled]) => enabled)
      .map(([name]) => `    "${name}"`)
      .join(',\n');

    if (cloudProvider === 'gcp') {
      return `# SecureBase by TxImhotep LLC — Google Cloud (GCP) Landing Zone Baseline
# Organization: ${environment.gcpOrgId} (${environment.name})
# Keyless 3600s Workload Identity Federation · Zero Customer Data Custody

terraform {
  required_version = ">= 1.9.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.12"
    }
  }
}

provider "google" {
  region = "${environment.gcpRegion}"
}

module "securebase_gcp_foundation" {
  source  = "tximhotep/securebase-landing-zone/google"
  version = "2026.4.0"

  organization_id          = "${environment.gcpOrgId}"
  compliance_overlay       = "${overlay}"
  primary_region           = "${environment.gcpRegion}"
  wif_token_ttl_seconds    = 3600
  data_custody_mode        = "metadata-only-zero-payload"
  worm_vault_retention_yrs = 7
  kms_cmek_rotation_period = "7776000s"

  enabled_guardrails = [
${enabledList}
  ]
}`;
    }

    return `# SecureBase by TxImhotep LLC — AWS Landing Zone Baseline (Multi-Cloud Parity)
# Organization: ${environment.awsOrgId} (${environment.name})
# Keyless 3600s IAM OIDC Federation · Zero Customer Data Custody

terraform {
  required_version = ">= 1.9.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
  }
}

provider "aws" {
  region = "${environment.awsRegion}"
}

module "securebase_aws_foundation" {
  source  = "tximhotep/securebase-landing-zone/aws"
  version = "2026.4.0"

  organization_id          = "${environment.awsOrgId}"
  compliance_overlay       = "${overlay}"
  primary_region           = "${environment.awsRegion}"
  oidc_max_session_seconds = 3600
  data_custody_mode        = "metadata-only-zero-payload"
  s3_object_lock_years     = 7
  kms_cmek_rotation_days   = 90

  enabled_guardrails = [
${enabledList}
  ]
}`;
  }, [cloudProvider, environment, modules, overlay]);

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(generatedHcl);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadTf = () => {
    const blob = new Blob([generatedHcl], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `securebase-${cloudProvider}-${overlay}-main.tf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const moduleItems: Array<{ key: keyof typeof modules; label: string; desc: string }> = [
    {
      key: 'wifFederation',
      label: 'Keyless 3600s WIF / OIDC Federation',
      desc: 'Disables static IAM/SA keys and caps federated tokens at 3600 seconds.',
    },
    {
      key: 'wormVault7Yr',
      label: '7-Year Immutable WORM Vault',
      desc: 'Locks GCS Bucket Lock / AWS S3 Object Lock in Compliance retention mode.',
    },
    {
      key: 'kmsCmekRotation',
      label: 'Rotating KMS CMEK Baseline',
      desc: 'Enforces 90-day automatic key rotation across storage, databases, and logs.',
    },
    {
      key: 'vpcPerimeter',
      label: 'VPC Service Controls / IMDSv2 Guard',
      desc: 'Isolates sensitive workloads and eliminates unencrypted public egress.',
    },
    {
      key: 'orgAuditLogs',
      label: 'Organization Audit Sink & CloudTrail',
      desc: 'Streams metadata-only control-plane audit logs with SHA-256 digests.',
    },
    {
      key: 'threatTelemetry',
      label: 'SCC Premium / Delegated GuardDuty',
      desc: 'Continuously detects posture drift across all folders and member OUs.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Declarative Terraform HCL Baseline
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compose your multi-cloud SecureBase Landing Zone in Google Cloud or AWS and export ready-to-plan HCL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
              Google Cloud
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
              AWS Parity
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Copied HCL
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy HCL
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadTf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download main.tf
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenBuyerFunnel({
                sourceView: 'terraform',
                recommendedSku: 'enterprise',
                preferredTrack: 'pilot-14d',
                targetOverlay: overlay,
                contextSummary: `${cloudProvider.toUpperCase()} Terraform v2026.4 (${overlay.toUpperCase()} overlay)`,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap"
          >
            Deploy via Keyless Pilot
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Compliance Overlay</h2>
            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
              {[
                { id: 'ffiec', label: 'FFIEC' },
                { id: 'hipaa', label: 'HIPAA' },
                { id: 'fedramp-moderate', label: 'FedRAMP' },
                { id: 'soc2', label: 'SOC 2' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setOverlay(
                      item.id as 'ffiec' | 'hipaa' | 'fedramp-moderate' | 'soc2'
                    )
                  }
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    overlay === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Zero-Custody Modules</h2>
            <div className="divide-y divide-slate-100">
              {moduleItems.map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-3 py-3 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={modules[item.key]}
                    onChange={() => toggleModule(item.key)}
                    className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-[#0F172A]">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3 text-xs text-slate-400">
            <span className="font-mono">
              {cloudProvider === 'gcp' ? 'gcp_main.tf' : 'aws_main.tf'} · Terraform &gt;= 1.9
            </span>
            <span className="font-mono">
              {cloudProvider === 'gcp' ? environment.gcpRegion : environment.awsRegion}
            </span>
          </div>
          <pre className="flex-1 overflow-x-auto p-5 font-mono text-xs leading-relaxed text-slate-100">
            <code>{generatedHcl}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
