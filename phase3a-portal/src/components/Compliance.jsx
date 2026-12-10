import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  ShieldCheck, 
  AlertTriangle, 
  Clock, 
  Database, 
  RefreshCw, 
  ExternalLink, 
  CheckCircle2 
} from 'lucide-react';
import ComplianceDrift from './ComplianceDrift';
import { fetchBufferedWormEvidence } from '../services/supabaseBridge';

// Hoisted initial fallback to prevent TDZ runtime crashes
const SAMPLE_COMPLIANCE_FALLBACK = [
  {
    id: 'ctrl-ffiec-d2b',
    controlId: 'FFIEC-D-2-B',
    controlName: 'S3 Bucket Public Access Block & Object Lock Verification',
    framework: 'ffiec',
    category: 'Data Security & Storage Hardening',
    severity: 'high',
    status: 'COMPLIANT_S3_LOCKED',
    evidenceHash: '4b635dd4fda6395e240b85fa61df6b80a8bbe36f3ab1fb0d4c0d50010edb10ff',
    lastAudited: '2026-11-08T20:27:27Z',
    remediation: ['Enable S3 Object Lock retention mode', 'Restrict public ACLs on audit logging buckets']
  },
  {
    id: 'ctrl-soc2-cc61',
    controlId: 'SOC2-CC6.1',
    controlName: 'Logical Access Controls & IAM Role Boundary Validation',
    framework: 'soc2',
    category: 'Access Management & Shift-Left Identity',
    severity: 'high',
    status: 'PENDING_S3_SYNC',
    evidenceHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    lastAudited: '2026-11-08T23:33:51Z',
    remediation: ['Enforce IAM boundary permissions on terraform/iam_roles.tf', 'Enforce MFA on production roles']
  },
  {
    id: 'ctrl-hipaa-164312',
    controlId: 'HIPAA-164.312',
    controlName: 'Technical Safeguards - Transmission Security & End-to-End Encryption',
    framework: 'hipaa',
    category: 'Data in Transit & Cryptographic Boundaries',
    severity: 'critical',
    status: 'COMPLIANT_S3_LOCKED',
    evidenceHash: 'b2c1d3e4f5a60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
    lastAudited: '2026-11-08T23:51:25Z',
    remediation: ['Enforce TLS 1.3 on API Gateway endpoints', 'Rotate cross-region KMS keys']
  }
];

export default function Compliance() {
  const [searchParams] = useSearchParams();
  const tenantId = searchParams.get('tenant') || 'tenant-sb-dogfood';

  const [controls, setControls] = useState(SAMPLE_COMPLIANCE_FALLBACK);
  const [bufferedCount, setBufferedCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(new Date().toLocaleTimeString());

  // Load telemetry from Supabase WORM buffer
  const loadBufferedTelemetry = async () => {
    setIsLoading(true);
    try {
      const bufferedRecords = await fetchBufferedWormEvidence(tenantId);
      if (bufferedRecords && bufferedRecords.length > 0) {
        setBufferedCount(bufferedRecords.length);

        // Merge buffered records with current view
        setControls(prevControls => {
          const merged = [...prevControls];
          bufferedRecords.forEach(buf => {
            const index = merged.findIndex(c => c.controlId === buf.controlId || c.id === buf.id);
            if (index >= 0) {
              merged[index] = { ...merged[index], ...buf };
            } else {
              merged.unshift(buf);
            }
          });
          return merged;
        });
      }
      setLastSyncTime(new Date().toLocaleTimeString());
    } catch (err) {
      console.warn('[SecureBase Compliance] Failed to fetch live Supabase buffer, serving fallback snapshot:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBufferedTelemetry();
    const interval = setInterval(loadBufferedTelemetry, 15000); // Poll every 15s during dogfooding
    return () => clearInterval(interval);
  }, [tenantId]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 lg:p-10 font-sans">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Top Header & Breadcrumbs */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-800 pb-6 gap-4">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <span>Executive Command Center</span>
              <span>/</span>
              <span>Audit Vault</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-white flex items-center gap-3">
              Institutional Governance & Continuous Compliance
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Active Tenant: <code className="text-cyan-300 font-mono bg-slate-900 px-2 py-0.5 rounded border border-slate-800">{tenantId}</code>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={loadBufferedTelemetry}
              disabled={isLoading}
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-slate-300 px-4 py-2 rounded-lg border border-slate-700 text-sm font-medium transition duration-150 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
              <span>Sync Buffer</span>
            </button>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">Overall Score</span>
              <span className="text-2xl font-black text-emerald-400">98%</span>
            </div>
          </div>
        </div>

        {/* High-Contrast Framework Score Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* FFIEC CAT Card */}
          <div className="bg-slate-900/90 rounded-xl p-6 border border-slate-800 shadow-xl relative overflow-hidden group hover:border-cyan-500/50 transition">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">FFIEC IT Handbook</span>
                <span className="text-3xl font-black text-white mt-2 block tracking-tight">98%</span>
              </div>
              <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20">
                <ShieldCheck className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400 border-t border-slate-800/80 pt-3">
              <span>Domain 2: Cyber Risk Services</span>
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Defensible
              </span>
            </div>
          </div>

          {/* SOC 2 Type II Card */}
          <div className="bg-slate-900/90 rounded-xl p-6 border border-slate-800 shadow-xl relative overflow-hidden group hover:border-cyan-500/50 transition">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">SOC 2 Type II</span>
                <span className="text-3xl font-black text-white mt-2 block tracking-tight">100%</span>
              </div>
              <div className="p-2.5 bg-cyan-500/10 text-cyan-400 rounded-lg border border-cyan-500/20">
                <ShieldCheck className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400 border-t border-slate-800/80 pt-3">
              <span>Trust Services Criteria (CC6.1)</span>
              <span className="text-cyan-400 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Shift-Left Verified
              </span>
            </div>
          </div>

          {/* HIPAA Safeguards Card */}
          <div className="bg-slate-900/90 rounded-xl p-6 border border-slate-800 shadow-xl relative overflow-hidden group hover:border-cyan-500/50 transition">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">HIPAA Security Rule</span>
                <span className="text-3xl font-black text-white mt-2 block tracking-tight">96%</span>
              </div>
              <div className="p-2.5 bg-amber-500/10 text-amber-400 rounded-lg border border-amber-500/20">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400 border-t border-slate-800/80 pt-3">
              <span>§164.312 Technical Safeguards</span>
              <span className="text-amber-400 font-semibold flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> 1 Sync Pending
              </span>
            </div>
          </div>
        </div>

        {/* Telemetry Status Strip */}
        <div className="bg-slate-900/60 rounded-xl p-4 border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-400" />
              <span className="text-slate-300 font-medium">PostgreSQL WORM Buffer:</span>
              <span className="text-slate-400 font-mono">public.buffered_worm_evidence</span>
            </div>
            {bufferedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                {bufferedCount} Records Pending S3 Sync
              </span>
            )}
          </div>
          <div className="text-slate-400">
            Last Telemetry Heartbeat: <span className="font-mono text-slate-300">{lastSyncTime}</span>
          </div>
        </div>

        {/* Compliance Drift & WORM Table */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span>Active Control Posture & Shift-Left Ingestion</span>
            </h2>
            <span className="text-xs text-slate-500 font-mono">
              Schema: JSONB Envelope (v1.0.2)
            </span>
          </div>
          
          <ComplianceDrift tenantId={tenantId} />
        </div>

      </div>

      {/* Active Provider WORM Vault & OPA Drift Remediation Panel */}
      <div className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              Immutable WORM Evidence Vault ({activeProviderConfig.label})
            </span>
            <p className="text-lg font-mono font-semibold mt-1">{activeProviderConfig.wormVaultUri}</p>
          </div>
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
            {activeProviderConfig.lockMode}
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-950/60 p-4 rounded-lg border border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                {activeProviderConfig.finding.id}
              </span>
              <span className="font-semibold text-sm">{activeProviderConfig.finding.title}</span>
            </div>
            <p className="text-xs text-slate-400">{activeProviderConfig.finding.summary}</p>
            <p className="text-xs font-mono text-slate-500">Resource: {activeProviderConfig.finding.resource}</p>
          </div>

          <button
            type="button"
            data-testid={`remediate-btn-${activeProviderConfig.finding.id}`}
            onClick={handleSimulatedRemediation}
            disabled={isCurrentFindingRemediated}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              isCurrentFindingRemediated
                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                : 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm'
            }`}
          >
            {isCurrentFindingRemediated ? '✓ OPA Policy Enforced' : 'Simulate OPA Auto-Remediation'}
          </button>
        </div>
      </div>

      {/* Pre-Footer Enterprise Conversion Band */}
      <section className="rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-700 p-6 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <span className="text-xs font-mono uppercase tracking-wider text-blue-400">
            Zero-Data-Custody Multi-Cloud Governance · {utmDomain}
          </span>
          <h2 className="text-xl font-bold">
            Deploy SecureBase Directly Into Your Cloud Billing Perimeter
          </h2>
          <p className="text-sm text-slate-300">
            Provision keyless OIDC/WIF compliance automation with 7-year WORM audit evidence directly through Google Cloud Marketplace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="https://console.cloud.google.com/marketplace/product/tximhotep-public/securebase"
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleMarketplaceClick}
            className="px-5 py-2.5 rounded-lg bg-[#4285F4] hover:bg-blue-500 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            Deploy via Google Cloud Marketplace →
          </a>
        </div>
      </section>
    </div>
  );
}
