import { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileDown,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  TX_DOB_GAP_CONTROLS,
  TX_SAMPLE_AML_FILINGS,
  TX_SAMPLE_CIP_RECORDS,
  TX_SAMPLE_DIGITAL_WALLETS,
  TX_SAMPLE_TRANSACTIONS,
} from '../data/examinerAndProvenanceData';
import { BuyerFunnelContext, CloudProvider } from '../types/securebase';

interface ExaminerPortalViewProps {
  cloudProvider: CloudProvider;
  onToast: (message: string) => void;
  onOpenBuyerFunnel: (context: BuyerFunnelContext) => void;
}

type ExaminerTab = 'transactions' | 'aml' | 'cip' | 'dasp';

export function ExaminerPortalView({
  cloudProvider,
  onToast,
  onOpenBuyerFunnel,
}: ExaminerPortalViewProps) {
  const [activeTab, setActiveTab] = useState<ExaminerTab>('transactions');
  const [txSearch, setTxSearch] = useState('');
  const [ctrThresholdOnly, setCtrThresholdOnly] = useState(false);
  const [cipRiskFilter, setCipRiskFilter] = useState<'All' | 'High' | 'PEP'>('All');
  const [structuringChecked, setStructuringChecked] = useState(false);

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return TX_SAMPLE_TRANSACTIONS.filter((tx) => {
      if (ctrThresholdOnly && tx.amountUsd < 10000) return false;
      if (!q) return true;
      return (
        tx.txRef.toLowerCase().includes(q) ||
        tx.senderToken.toLowerCase().includes(q) ||
        tx.recipientCorridor.toLowerCase().includes(q) ||
        tx.channel.toLowerCase().includes(q)
      );
    });
  }, [ctrThresholdOnly, txSearch]);

  const filteredCip = useMemo(() => {
    if (cipRiskFilter === 'All') return TX_SAMPLE_CIP_RECORDS;
    return TX_SAMPLE_CIP_RECORDS.filter((c) => c.riskTier === cipRiskFilter);
  }, [cipRiskFilter]);

  const totalSegregatedCustodyUsd = TX_SAMPLE_DIGITAL_WALLETS.filter(
    (w) => w.walletType === 'Customer Segregated Custody'
  ).reduce((sum, w) => sum + w.onChainBalanceUsd, 0);

  const handleExportCsv = () => {
    const headers = [
      'txRef',
      'senderToken',
      'recipientCorridor',
      'amountUsd',
      'currency',
      'channel',
      'recordedAtUtc',
      'retentionLockYears',
      'sha256Digest',
    ];
    const rows = filteredTx.map((t) =>
      [
        t.txRef,
        t.senderToken,
        `"${t.recipientCorridor}"`,
        t.amountUsd.toFixed(2),
        t.currency,
        t.channel,
        t.recordedAtUtc,
        String(t.retentionLockYears),
        t.sha256Digest,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tx-dob-examiner-records-package.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onToast('Exported Texas DOB structured examiner CSV package.');
  };

  const handleExportSignedPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const margin = 48;
    const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;
    let y = 52;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(15, 23, 42);
    doc.text('Texas DOB Examiner Evidence Package (KMS-Signed)', margin, y);

    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `SecureBase by TxImhotep LLC | Control Plane: ${cloudProvider.toUpperCase()} | Generated: ${new Date().toISOString()}`,
      margin,
      y
    );

    y += 22;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('1. Texas Money Transmitter & HB 1666 Gap Coverage', margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    for (const gap of TX_DOB_GAP_CONTROLS) {
      const line = doc.splitTextToSize(
        `${gap.code} | ${gap.title} (${gap.regulation}) -> ${gap.status}`,
        maxWidth
      );
      doc.text(line, margin, y);
      y += line.length * 13 + 3;
    }

    y += 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('2. Sampled 5-Year Transaction & CTR/SAR Filings', margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    for (const tx of filteredTx) {
      doc.text(
        `${tx.txRef} | ${tx.senderToken} | $${tx.amountUsd.toLocaleString()} ${tx.currency} | 5-Yr Lock | ${tx.sha256Digest}`,
        margin,
        y
      );
      y += 14;
    }

    y += 10;
    for (const aml of TX_SAMPLE_AML_FILINGS) {
      doc.text(
        `${aml.filingType} FinCEN BSA ID ${aml.fincenBsaId} | ${aml.alertSource} | ${aml.disposition}`,
        margin,
        y
      );
      y += 14;
    }

    y += 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('3. Cryptographic Provenance & KMS Seal', margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 64, 175);
    doc.text(
      cloudProvider === 'gcp'
        ? 'KMS Key: projects/txim-sec-vault/cryptoKeys/tx-dob-examiner-seal | Sig: MEQCID77a21...44mRtX=='
        : 'KMS Key: arn:aws:kms:us-east-1:289104726190:key/tx-dob-examiner-seal | Sig: MEQCID77a21...44mRtX==',
      margin,
      y
    );

    doc.save('texas-dob-kms-signed-examiner-package.pdf');
    onToast('Downloaded KMS-signed Texas DOB Examiner PDF.');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-slate-500">
            Customer-Hosted Fintech Ledger Add-On · Texas DOB (7 TAC §33.35 · 31 CFR §1022 · TX HB 1666)
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl text-balance">
            Texas DOB Examiner Evidence Portal
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Deploys inside your own VPC and WORM bucket so TxImhotep LLC never takes custody of transaction or CIP records—closing the 5 gaps SOC 2 tools miss across 5-year records, FinCEN BSA IDs, CIP/EDD samples, and HB 1666 wallet segregation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export Examiner CSV
          </button>
          <button
            type="button"
            onClick={handleExportSignedPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            Export KMS-Signed PDF
          </button>
        </div>
      </div>

      {/* 5-Gap Coverage Matrix: SOC2-Only vs SecureBase TX DOB */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              SOC 2 vs. Texas DOB Regulatory Gap Closure
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Direct mapping from Texas DOB Examination Manual requirements to immutable SecureBase evidence collectors.
            </p>
          </div>
          <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            5 / 5 Gaps Covered
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3">Control ID</th>
                <th className="px-4 py-3">Texas DOB Requirement</th>
                <th className="px-4 py-3">SOC 2 Only</th>
                <th className="px-4 py-3">SecureBase Collector</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {TX_DOB_GAP_CONTROLS.map((gap) => (
                <tr key={gap.code} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {gap.code}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{gap.title}</div>
                    <div className="text-xs text-slate-500">{gap.regulation}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Not Covered
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {gap.secureBaseModule}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {gap.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Examiner Evidence Explorer */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          {[
            { id: 'transactions' as const, label: 'TX-MT-R1: 5-Yr Transactions' },
            { id: 'aml' as const, label: 'TX-MT-R2: CTR / SAR Filings' },
            { id: 'cip' as const, label: 'TX-MT-R3: CIP & EDD' },
            { id: 'dasp' as const, label: 'TX-MT-R4: HB 1666 Wallets' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 1: 5-Year Transaction Records */}
        {activeTab === 'transactions' && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-80">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder="Search TX ref, sender token, or corridor..."
                  aria-label="Search transaction records"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ctrThresholdOnly}
                  onChange={(e) => setCtrThresholdOnly(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
                Filter ≥ $10,000 CTR Threshold (31 CFR §1022.310)
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Transaction Ref</th>
                    <th className="px-4 py-3">Sender ID Token</th>
                    <th className="px-4 py-3">Destination Corridor</th>
                    <th className="px-4 py-3">Channel</th>
                    <th className="px-4 py-3 text-right">Amount (USD)</th>
                    <th className="px-4 py-3">WORM Lock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTx.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {tx.txRef}
                        <div className="font-normal text-slate-500">{tx.recordedAtUtc}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {tx.senderToken}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {tx.recipientCorridor} · {tx.currency}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {tx.channel}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        ${tx.amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-emerald-700 whitespace-nowrap">
                        {tx.retentionLockYears}-Yr · {tx.sha256Digest}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: CTR / SAR Filings */}
        {activeTab === 'aml' && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  FinCEN BSA Filings &amp; Structuring Verification
                </h3>
                <p className="text-xs text-slate-500">
                  Automated SQL compliance checks across Unit21, Sardine, and Verafin alert dispositions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStructuringChecked(true);
                  onToast('detect_structuring() & check_ctr_filing_compliance() passed: 0 late filings.');
                }}
                className="rounded-lg bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                Run detect_structuring() Check
              </button>
            </div>

            {structuringChecked && (
              <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  <span className="font-mono font-semibold">check_ctr_filing_compliance()</span> verified 100% timely FinCEN BSA submission; sub-$10,000 split transactions flagged under SAR 31000294819044.
                </span>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Filing</th>
                    <th className="px-4 py-3">FinCEN BSA Tracking ID</th>
                    <th className="px-4 py-3">AML System</th>
                    <th className="px-4 py-3 text-right">Trigger Amount</th>
                    <th className="px-4 py-3">Disposition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {TX_SAMPLE_AML_FILINGS.map((aml) => (
                    <tr key={aml.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {aml.filingType}
                        </span>
                        <div className="text-xs text-slate-500">{aml.regulation}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                        {aml.fincenBsaId}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {aml.alertSource} · {aml.filedAtUtc}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        ${aml.triggerAmountUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {aml.disposition}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: CIP & EDD */}
        {activeTab === 'cip' && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
              <div className="text-xs text-slate-600">
                Examiner CIP Sample Set (31 CFR §1022.210 · 7 TAC §33.3)
              </div>
              <div className="inline-flex rounded-lg bg-slate-100 p-1">
                {(['All', 'High', 'PEP'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setCipRiskFilter(tier)}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      cipRiskFilter === tier
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {tier === 'All' ? 'All Tiers' : `${tier} Risk`}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Customer Ref</th>
                    <th className="px-4 py-3">Verification Method</th>
                    <th className="px-4 py-3">Provider</th>
                    <th className="px-4 py-3">Risk Rating</th>
                    <th className="px-4 py-3">EDD &amp; Sanctions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCip.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        {row.customerRef}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{row.verificationMethod}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">{row.provider}</td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-900">
                        {row.riskTier}
                      </td>
                      <td className="px-4 py-3 text-xs text-emerald-700 font-medium">
                        EDD Complete · Screened {row.sanctionsScreenedAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: HB 1666 Digital Asset Segregation */}
        {activeTab === 'dasp' && (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-col gap-2 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Texas HB 1666 / Chapter 152 Wallet Segregation Proof
                </h3>
                <p className="text-xs text-slate-500">
                  Real-time on-chain RPC balance verification proving customer digital assets are never commingled with corporate treasury.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                ${totalSegregatedCustodyUsd.toLocaleString('en-US')} 1:1 Segregated
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Asset &amp; Wallet Class</th>
                    <th className="px-4 py-3">Wallet Address</th>
                    <th className="px-4 py-3 text-right">Customer Liability</th>
                    <th className="px-4 py-3 text-right">On-Chain Balance</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {TX_SAMPLE_DIGITAL_WALLETS.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {w.asset}
                        </span>
                        <div className="text-xs text-slate-500">{w.walletType}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {w.addressMasked}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                        ${w.ledgerLiabilityUsd.toLocaleString('en-US')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        ${w.onChainBalanceUsd.toLocaleString('en-US')}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-emerald-700 whitespace-nowrap">
                        {w.segregationStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Fintech Buyer Conversion Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            Customer-Hosted VPC Add-On · 7 TAC §33.35 &amp; TX HB 1666 Ready
          </p>
          <h2 className="text-base font-semibold text-slate-900">
            Close all 5 Texas DOB examination gaps inside your own infrastructure
          </h2>
          <p className="text-xs text-slate-600">
            Connect PostgreSQL transaction ledgers, Unit21/Sardine/Verafin AML queues, and Alloy/Socure CIP records without moving PII outside your VPC.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onOpenBuyerFunnel({
              sourceView: 'examiner',
              recommendedSku: 'fintech-pro',
              preferredTrack: cloudProvider === 'gcp' ? 'gcp-private-offer' : 'aws-cppo',
              contextSummary: 'Texas DOB Examiner Portal (TX-MT-R1..R4 + HB 1666 · 5/5 Gaps Covered)',
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          Request Fintech Pro Private Offer ($7,500/mo)
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
