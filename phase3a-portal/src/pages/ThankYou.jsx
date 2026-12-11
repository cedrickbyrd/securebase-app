import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { trackPurchase } from '../utils/analytics';

const STEPS = [
  { icon: '🛡️', label: 'Sovereign Pilot / GCP Marketplace Private Offer registered' },
  { icon: '☁️', label: 'GCP Cloud Storage Bucket Lock (WORM) Blueprint ready' },
  { icon: '🔑', label: 'Cloud KMS HSM CMEK & RSA-PSS Signer configured' },
  { icon: '🔐', label: 'Workload Identity Federation (Zero Static Keys) active' },
];

const ThankYou = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = params.get('session_id') || 'SB-GCP-SOVEREIGN';
  const plan = params.get('plan') || 'gcp_sovereign_pilot';

  useEffect(() => {
    const rawValue = parseFloat(params.get('value'));
    const value = Number.isNaN(rawValue) ? 0 : rawValue;
    if (sessionId) {
      trackPurchase(sessionId, plan, value);
    }
  }, [params, sessionId, plan]);

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 text-center"
      style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)' }}
    >
      <div className="w-full max-w-lg bg-slate-900/90 border border-slate-800 rounded-2xl p-8 shadow-2xl">
        <div className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-xs mb-4">
          ORDER ID: {sessionId} // PLAN: {plan.toUpperCase()}
        </div>
        <h1 className="text-3xl font-bold text-white mb-3">
          GCP Sovereign Enclave Ready
        </h1>
        <p className="text-sm text-slate-300 mb-6">
          Your 14-Day GCP Sovereign BYOC Pilot is registered. 100% of pilot and annual fees carry full conversion credit to a Google Cloud Marketplace Private Offer.
        </p>

        <div className="bg-slate-950 rounded-xl border border-slate-800 p-5 mb-6 text-left space-y-3">
          {STEPS.map((step) => (
            <div key={step.label} className="flex items-center gap-3">
              <span className="text-lg">{step.icon}</span>
              <span className="text-slate-200 text-xs font-medium">{step.label}</span>
              <span className="ml-auto text-emerald-400 text-xs font-mono font-bold">READY</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <a
            href="/gcp-sovereign/main.tf"
            download="securebase-gcp-sovereign-main.tf"
            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 px-5 rounded-xl text-sm shadow-lg transition text-center"
          >
            Download GCP Terraform Blueprint
          </a>
          <button
            type="button"
            onClick={() => navigate(`/setup?session_id=${encodeURIComponent(sessionId)}`)}
            className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 px-5 rounded-xl text-sm shadow-lg transition"
          >
            Complete Enclave Setup
          </button>
        </div>

        <p className="text-slate-400 text-xs">
          Need live onboarding assistance?{' '}
          <a
            href="https://calendly.com/cedrickjbyrd/white-glove-pilot"
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-400 hover:text-emerald-300 underline font-semibold"
          >
            Schedule your 30-minute GCP BYOC deployment call
          </a>
          .
        </p>
      </div>
    </div>
  );
};

export default ThankYou;
