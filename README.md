# 🛡️ SecureBase

### Executive Risk Intelligence & Multi-Cloud Governance Operations (AWS & GCP)
**Deployment:** [securebase.tximhotep.com](https://securebase.tximhotep.com/?utm_source=github&utm_medium=readme&utm_campaign=overview) | **Interactive Demo:** [demo.securebase.tximhotep.com](https://demo.securebase.tximhotep.com/?utm_source=github&utm_medium=readme&utm_campaign=demo)  
**Developer:** [Cedrick J. Byrd / TxImhotep LLC](https://tximhotep.com)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-demo.securebase.tximhotep.com-blue?style=for-the-badge)](https://demo.securebase.tximhotep.com/?utm_source=github&utm_medium=readme&utm_campaign=demo)
[![Executive Access](https://img.shields.io/badge/Executive%20Access-50%25%20Off%20Pilot-orange?style=for-the-badge)](https://portal.securebase.tximhotep.com/pilot?utm_source=github&utm_medium=readme&utm_campaign=pilot)
[![Schedule Briefing](https://img.shields.io/badge/Executive%20Briefing-Schedule%20Now-green?style=for-the-badge)](https://securebase.tximhotep.com/contact?intent=briefing&utm_source=github&utm_medium=readme&utm_campaign=book_demo)

---

## Overview

**SecureBase** is an executive-grade governance intelligence platform that transforms fragmented security telemetry, compliance signals, and cloud infrastructure evidence into clear, audit-defensible risk insight for boards, executive leadership, risk committees, and external auditors.

Originally conceived as an AWS landing zone orchestrator, SecureBase now operates as a **multi-cloud governance layer across AWS and GCP**—deploying in under **14 days** via verifiable, keyless read-only access without touching customer application payloads.

In an era where multi-cloud infrastructure, AI workloads, and non-human identities introduce compounding operational risk, SecureBase provides a single command center for executive accountability, institutional resilience, and defensible audit narratives.

📋 **[Full Project Roadmap →](ROADMAP.md)** | 💼 **[Platform Tiers & Pricing →](./pricing.md)** | 🛡️ **[Security & Trust Center →](./TRUST.md)** | ❓ **[FAQ →](./FAQ.md)**

---

## 🌐 The Two Portals & Mid-Funnel Evaluation Assets

We maintain two distinct portal environments alongside self-serve evaluation tools for institutional buyers, CISOs, and governance stakeholders:

### 1. Interactive Executive Demo (Public — No Signup Required)
**URL:** [demo.securebase.tximhotep.com](https://demo.securebase.tximhotep.com/?utm_source=github&utm_medium=readme&utm_campaign=demo)
* **Purpose:** A high-fidelity, read-only executive command center for exploring board-ready risk intelligence.
* **Features:** Pre-populated governance scenarios for **Healthcare (HIPAA)**, **Fintech (SOC 2)**, and **Gov-Tech (FedRAMP / NIST 800-53)**.

### 2. Production Governance Portal
**URL:** [tximhotep.com/compliance](https://tximhotep.com/compliance?utm_source=github&utm_medium=readme&utm_campaign=portal)
* **Purpose:** The live system of record for SecureBase customers.
* **Live Data:** Fetches real-time, cryptographically signed evidence from private WORM vaults (`S3 Object Lock` / `GCS Bucket Lock`). Displays daily compliance scores across SOC 2, HIPAA, and FedRAMP frameworks with 90-day trend history.
* **Security:** Enforces customer SSO authentication and AWS KMS (`RSASSA-PSS`) signature verification prior to rendering.

### 3. Self-Serve Evaluation Tools
* **[📥 Download 8-Page Sample Executive Governance Report (PDF)](https://securebase.tximhotep.com/sample-report?utm_source=github&utm_medium=readme&utm_campaign=sample_report)** — Inspect real SOC 2 / HIPAA control matrices, exception tracking, and SHA-256 evidence manifests.
* **[📊 Take the 2-Minute Board & Auditor Readiness Assessment](https://securebase.tximhotep.com/readiness?utm_source=github&utm_medium=readme&utm_campaign=readiness)** — Benchmark your current AWS/GCP posture on our 100-point institutional scale.

---

## Phase Status (December 2026)

| Phase | Description | Status |
|-------|-------------|--------|
| Phase 1 | AWS Landing Zone (Terraform IaC) | ✅ Complete |
| Phase 2 | Serverless Database & API Backend | ✅ Complete |
| Phase 3a | Executive Portal (React) | ✅ Complete |
| Phase 3b | Support Tickets, Webhooks & Cost Forecasting | ✅ Complete |
| Phase 4 | Enterprise Governance Features (RBAC, Analytics, Notifications) | ✅ Complete |
| Phase 5 | Observability, Multi-Region DR & Incident Response | ✅ Complete |
| Phase 6.1 | Immutable Audit Vault + Evidence Baseline | ✅ Complete |
| Phase 6.1.1 | Scheduled Evidence Runs (Repeatable Vault) | ✅ Complete |
| Phase 6.2 | Compliance Score Engine (54 Config rules, SOC2/HIPAA/FedRAMP) | ✅ Complete |
| Phase 6.3 | Scalability to 10,000+ concurrent users | 📅 Planned |
| Phase 6.4 | Build debt cleanup | 📅 Planned |
| Phase 6.5 | Developer experience hardening & GCP WIF parity | 🔨 In Progress |

---

## Strategic Capabilities

* **Unified Multi-Cloud Governance Visibility:** Consolidates AWS (`CloudTrail`, `Config`, `Security Hub`, `GuardDuty`, `IAM Identity Center`) and GCP (`Cloud Audit Logs`, `Cloud Asset Inventory`, `Security Command Center`, `Cloud IAM`) telemetry into a single executive view.
* **Board-Ready Risk Intelligence:** Organizes telemetry around five institutional exposure domains leadership can review, defend, and act upon.
* **Defensible Audit Accountability:** Preserves immutable evidence, time-bound governance snapshots, and historical risk posture reconstruction (1 to 10 years retention by tier).
* **Regulatory Posture Monitoring:** Visualizes trajectory across SOC 2, HIPAA, PCI DSS, SOX, FedRAMP / NIST 800-53, and FIPS 140-3 aligned control environments with daily automated scoring.
* **Compliance Score Engine:** 54 organization-level rules evaluate continuously across tenant OUs/folders. Weighted scoring (`Critical 3×`, `High 2×`, `Medium 1×`, `Low 0.5×`) produces daily framework scores with 90-day trend history visible in the customer portal.
* **Operational Resilience:** Tracks remediation velocity (MTTR), exposure concentration, and time-bound security exceptions with documented compensating controls.

---

## Strategic Exposure Domains

SecureBase organizes intelligence around five executive governance lenses:

1. **Data Sovereignty & Privacy Risk**
2. **Access Governance & Privileged Identity Exposure**
3. **Regulatory Compliance Posture**
4. **Vendor & Third-Party Risk**
5. **Operational Resilience & Control Integrity**

---

## 🛠️ The Integrity Loop Architecture

SecureBase is built on a zero-trust audit model designed for evidentiary integrity and institutional defensibility:

* **Evaluate:** 54 organization-level rules continuously evaluate controls across all tenant AWS OUs and GCP folders (`SOC 2`, `HIPAA`, `FedRAMP`, `CIS`).
* **Score:** The `compliance_score_recalculator` Lambda fires daily at `02:00 UTC`, applies weighted scoring per framework, and writes snapshots to DynamoDB (365-day hot retention).
* **Collect:** The `ComplianceEvidenceCollector` (Python 3.11) probes 20+ control points across AWS, GCP, macOS, and Linux weekly via EventBridge using keyless read-only roles (`sts:ExternalId` on AWS; Workload Identity Federation on GCP).
* **Vault:** Evidence is hashed (`SHA-256`) and stored in a private vault with immutable WORM retention (`AWS S3 Object Lock` / `GCS Bucket Lock`).
* **Sign:** Every audit manifest is digitally signed via AWS KMS (`RSASSA-PSS`).
* **Verify:** The Production Portal verifies the cryptographic signature before rendering risk and compliance posture to customers.
* **Surface:** Customer portal displays SOC 2 / HIPAA / FedRAMP scorecards, 90-day trend charts, control violation tables, active exception logs, and `Improving / Stable / Declining` trajectory indicators.

---

## 💼 Platform Tiers & Executive Access Program

**Executive Access Status:** Active — Limited cohort availability (December 2026)

| Tier | Standard Monthly | Annual (Save 15%) | Executive Access Pilot (First 6 Mos.) | Cloud Environments | Audit Retention |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Standard** | $2,000/mo | $1,700/mo | **$1,000/mo** *(Save $6,000)* | Up to 10 AWS/GCP | 1 year |
| **Fintech** | $8,000/mo | $6,800/mo | **$4,000/mo** *(Save $24,000)* | Up to 50 AWS/GCP | 3 years |
| **Healthcare** *(Includes BAA)* | $15,000/mo | $12,750/mo | **$7,500/mo** *(Save $45,000)* | Up to 100 AWS/GCP | 7 years |
| **Government** *(NIST 800-53 / FIPS 140-3)* | $25,000/mo | $21,250/mo | **Custom Scoping** | Unlimited | 10 years |

* **14-Day First Report Guarantee:** Connect your read-only role on Day 1; receive your first board-ready Executive Governance Report by Day 14.
* **Zero Setup Fees & 30-Day Flexibility:** Cancel anytime with 30-day notice, or lock in 15% annual savings at Month 6.
* 👉 **[See Full Tier Comparison in `pricing.md` →](./pricing.md)** | **[🎯 Apply for Executive Access →](https://portal.securebase.tximhotep.com/pilot?utm_source=github&utm_medium=readme&utm_campaign=pricing_table)**

---

## Tech Stack

* **Frontend:** React 18+ (Vite), Tailwind CSS, Chart.js, Recharts
* **Data Visualization:** `react-chartjs-2` + `chart.js` + `recharts`
* **Cloud Infrastructure & IaC:** AWS (`Organizations`, `Lambda`, `Aurora Serverless v2`, `DynamoDB`, `API Gateway`, `CloudWatch`, `X-Ray`, `AWS Config`, `KMS`) + GCP (`Cloud Asset Inventory`, `Security Command Center`, `Workload Identity Federation`) via Terraform
* **Compliance Engine:** 54 org-level rules, Security Hub, GuardDuty, weighted scoring model
* **Deployment:** Netlify (portal) + AWS (backend)

---

## Getting Started (Local Development)

### Prerequisites
* Node.js (LTS)
* npm

### Installation
Clone the repository and install dependencies. To ensure environment stability with our visualization suite, use the legacy peer dependency flag:

```bash
git clone [https://github.com/cedrickbyrd/securebase-app.git](https://github.com/cedrickbyrd/securebase-app.git)
cd securebase-app
npm install react-chartjs-2 chart.js --save --legacy-peer-deps
