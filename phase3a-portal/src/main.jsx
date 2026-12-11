import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { SovereignPlanEvaluator } from './components/demo/SovereignPlanEvaluator';
import './index.css';

function SovereignPortalRoot() {
  const [viewEvaluator, setViewEvaluator] = useState(
    () => window.location.hash === '#gcp-preflight' || window.location.search.includes('preflight=1')
  );

  return (
    <div className="min-h-screen bg-slate-950">
      {/* Persistent Top Sovereign GTM Bar */}
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-3">
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
            GCP SOVEREIGN ENCLAVE
          </span>
          <span className="text-slate-400 hidden sm:inline">
            GCS Bucket Lock (is_locked=true) // Cloud KMS HSM // WIF Zero-Keys
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewEvaluator(false)}
            className={`px-3 py-1 rounded transition ${
              !viewEvaluator
                ? 'bg-indigo-600 text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200 bg-slate-800/60'
            }`}
          >
            Customer Portal & Telemetry
          </button>
          <button
            type="button"
            onClick={() => setViewEvaluator(true)}
            className={`px-3 py-1 rounded transition ${
              viewEvaluator
                ? 'bg-emerald-600 text-white font-semibold'
                : 'text-emerald-400 hover:text-emerald-300 bg-emerald-950/50 border border-emerald-500/30'
            }`}
          >
            GCP Pre-Flight & WORM Evaluator (BYOP)
          </button>
        </div>
      </div>

      {viewEvaluator ? (
        <div className="max-w-7xl mx-auto px-4 py-6 md:px-8">
          <SovereignPlanEvaluator />
        </div>
      ) : (
        <App />
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SovereignPortalRoot />
  </React.StrictMode>
);
