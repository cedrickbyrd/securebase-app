# ❓ SecureBase FAQ

**Executive risk intelligence and governance operations across AWS & GCP — frequently asked questions**

Can't find what you're looking for? [Submit a question to our team](https://securebase.tximhotep.com/contact?intent=sales&utm_source=faq_hero) and we'll respond within 2 business hours.

[🎯 Apply for 6-Month Executive Access](https://portal.securebase.tximhotep.com/pilot?utm_source=faq_hero) | [💼 View Platform Options](./pricing.md) | [🛡️ Security & Trust Center](./TRUST.md) | [📘 Product Overview](./README.md)

---

## General Questions

### 1. **Q: What is SecureBase?**
**A:** SecureBase is an executive-grade multi-cloud governance intelligence platform that turns fragmented AWS and GCP infrastructure, security, and compliance telemetry into clear, audit-defensible risk insight for boards, executive leadership, risk committees, and external auditors.

### 2. **Q: Who is SecureBase for?**
**A:** SecureBase is designed for regulated and oversight-heavy organizations—including fintech firms, digital health and PHI-sensitive operators, federal contractors, SaaS platforms preparing for SOC 2 or ISO 27001, and multi-account cloud teams that need board-ready visibility into operational risk and compliance posture.

### 3. **Q: What problem does SecureBase solve?**
**A:** Most organizations spend 6–12 weeks of engineering effort stitching together fragmented evidence, low-context security alerts, and manual spreadsheets that are too technical for executive stakeholders. SecureBase deploys in under 14 days to consolidate cloud signals into leadership-ready intelligence, automated control mappings, and immutable audit trails.

### 4. **Q: How is SecureBase different from a DIY AWS or GCP setup?**
**A:** A DIY cloud setup can enforce baseline configurations, but it rarely produces board-ready governance narratives, cross-framework control mappings, or cryptographically verifiable evidence vaults on its own. SecureBase layers automated posture scoring, evidentiary integrity, and executive reporting directly onto your existing cloud foundations.

### 5. **Q: How is SecureBase different from Terraform Cloud or infrastructure-as-code tooling?**
**A:** Terraform and OpenTofu provision and manage cloud resources. SecureBase sits above provisioning by continuously inspecting live control-plane state, detecting configuration drift, tracking compensating controls, and packaging defensible evidence for auditors and boards.

### 6. **Q: How is SecureBase different from traditional CSPM or monitoring platforms?**
**A:** Traditional monitoring and CSPM tools flood engineering teams with thousands of raw technical alerts. SecureBase organizes underlying telemetry into five executive risk domains—quantifying exposure trajectory, remediation velocity (MTTR), and audit readiness for leadership.

### 7. **Q: What governance domains does SecureBase focus on?**
**A:** SecureBase is structured around five strategic exposure domains:
1. **Data Sovereignty & Privacy Risk** (encryption, residency, PHI/PII boundaries)
2. **Access Governance & Privileged Identity Exposure** (SSO, MFA, least privilege)
3. **Regulatory Compliance Posture** (SOC 2, HIPAA, FedRAMP/NIST 800-53, PCI-DSS)
4. **Vendor & Sub-Processor Risk** (BAA tracking, third-party integration posture)
5. **Operational Resilience & Control Integrity** (immutable backups, drift recovery, WORM vaults)

### 8. **Q: Is there an executive briefing or pilot program?**
**A:** Yes. Qualified organizations can join our **Executive Access Program**, which provides **50% off for your first 6 months**, a 14-day First Report Guarantee, and direct onboarding with our governance team. [Apply for Executive Access](https://portal.securebase.tximhotep.com/pilot?utm_source=faq_q8) or [schedule a 20-minute executive briefing](https://securebase.tximhotep.com/contact?intent=briefing&utm_source=faq_q8).

---

## Technical & Multi-Cloud Platform Questions

### 9. **Q: Which cloud providers does SecureBase support?**
**A:** SecureBase supports both **Amazon Web Services (AWS)** and **Google Cloud Platform (GCP)** natively—including multi-cloud organizations running workloads across both providers simultaneously under a single executive portal and unified evidence vault.

### 10. **Q: How are "AWS / GCP cloud environments" counted toward tier limits?**
**A:** One cloud environment equals one actively monitored **AWS Account** or one **GCP Project**. Dedicated organization management/billing roots and centralized log-archive accounts/projects used solely to route telemetry do not count against your tier quota (`10` on Standard, `50` on Fintech, `100` on Healthcare, `Unlimited` on Government).

### 11. **Q: What access does SecureBase require in our AWS and GCP environments?**
**A:** Strictly **read-only metadata access**. SecureBase never accesses customer application payloads, S3/GCS object contents, database records, or Secrets Manager values.
* **AWS:** Uses keyless `sts:AssumeRole` protected by a tenant-unique `sts:ExternalId` and enforced TLS.
* **GCP:** Uses **Workload Identity Federation** bound to a least-privilege custom audit role—zero static service account JSON keys are ever created.

Inspect our exact IAM policies in the [Security & Trust Center](./TRUST.md).

### 12. **Q: How does SecureBase preserve evidentiary integrity?**
**A:** Every captured snapshot (CloudTrail, AWS Config, Security Hub, GuardDuty, GCP Cloud Audit Logs, Cloud Asset Inventory, and Security Command Center) is hashed with **SHA-256**, encrypted using dedicated KMS Customer Managed Keys (CMKs), and stored in **Write-Once-Read-Many (WORM)** vaults (`S3 Object Lock` / `GCS Bucket Lock`) for 1 to 10 years depending on your tier.

### 13. **Q: What does the executive portal show?**
**A:** The executive portal provides board-ready scorecards, multi-account risk heatmaps, 90-day exposure and MTTR trajectories, active exception logs with compensating controls, and one-click diligence exports (`PDF`, `CSV`, and raw `JSON` evidence manifests). [Download our 8-Page Sample Executive Governance Report](https://securebase.tximhotep.com/sample-report?utm_source=faq_q13) to inspect an exact output sample.

### 14. **Q: Can technical and security engineering teams still use SecureBase?**
**A:** Yes. Security engineers use SecureBase to pinpoint exact misconfigured resource ARNs/URIs, track IAM privilege drift, manage time-bound security exceptions, and automate evidence collection—freeing engineering hours while giving leadership an executive translation layer.

### 15. **Q: Can I export my configuration and evidence artifacts?**
**A:** Yes. At any time—and during offboarding—you can export structured compliance matrices (`CSV`), board reports (`PDF`), Terraform/OpenTofu guardrail definitions, and complete SHA-256 verified evidence bundles (`JSON` + raw vault archives).

---

## Compliance & Risk Questions

### 16. **Q: Does SecureBase guarantee compliance certification?**
**A:** No software platform alone can issue an audit opinion or guarantee certification. SecureBase continuously enforces, monitors, and documents your technical control posture and evidence chain of custody so your team passes external CPA audits, HIPAA assessments, and enterprise security reviews faster and with greater defensibility.

### 17. **Q: Which regulatory frameworks does SecureBase support?**
**A:** SecureBase maps technical cloud controls out of the box across **SOC 2 Type II** (all 5 Trust Services Criteria), **HIPAA Security Rule**, **CIS Benchmarks (AWS & GCP)**, **NIST 800-53 / FedRAMP-informed baselines**, and **PCI-DSS**—plus custom framework overlays (such as ISO 27001 and DORA) on Enterprise engagements.

### 18. **Q: Can SecureBase support board and investor diligence reporting?**
**A:** Yes. SecureBase is purpose-built for quarterly board packets, audit committee reviews, M&A technical diligence, and institutional fundraising—delivering plain-English risk narratives backed by verifiable technical telemetry.

### 19. **Q: How does SecureBase reduce audit preparation time?**
**A:** Instead of scrambling to capture manual screenshots at audit time, SecureBase continuously captures timestamped configuration states, access reviews, and remediation proofs across your entire audit window—reducing evidence gathering from weeks to a single export click.

### 20. **Q: What about HIPAA and healthcare-specific requirements?**
**A:** Our **Healthcare Tier** ($15,000/mo; $7,500/mo pilot) includes a **Business Associate Agreement (BAA) at no additional cost**, PHI encryption and network isolation monitoring, **7-year immutable evidence retention**, and 2-hour multi-channel support.

### 21. **Q: What about FedRAMP, FIPS 140-3, and government oversight?**
**A:** Our **Government Tier** ($25,000/mo) supports federal contractors and public-sector suppliers with NIST 800-53 control alignment, **10-year evidence retention**, dedicated single-tenant infrastructure options, and **FIPS 140-3 validated encryption** (aligned with NIST's September 21, 2026 sunset of FIPS 140-2 for new federal systems).

---

## Pricing & Commercial Questions

### 22. **Q: How does pricing work?**
**A:** SecureBase uses transparent tiered pricing based on your environment count, regulatory retention requirements, and executive reporting cadence:
* **Standard Tier:** $2,000/mo ($1,700/mo annual | **$1,000/mo** 6-mo pilot) — Up to 10 AWS/GCP environments
* **Fintech Tier:** $8,000/mo ($6,800/mo annual | **$4,000/mo** 6-mo pilot) — Up to 50 AWS/GCP environments
* **Healthcare Tier:** $15,000/mo ($12,750/mo annual | **$7,500/mo** 6-mo pilot) — Up to 100 AWS/GCP environments + BAA
* **Government Tier:** $25,000/mo ($21,250/mo annual) — Unlimited environments + NIST 800-53 / FIPS 140-3

See [pricing.md](./pricing.md) for the complete capability matrix.

### 23. **Q: How does the 6-month Executive Access Program transition at Month 7?**
**A:** Your 50% pilot discount applies automatically for your first six monthly billing cycles. At Month 5 (Day 135), your Governance Lead reviews your posture gains with you, and before Month 7 begins you can choose to:
1. **Lock in Annual Billing (Save 15%)** for the next 12 months, or
2. **Continue Month-to-Month** at standard tier rates with 30-day cancellation flexibility.

### 24. **Q: Are there setup or onboarding fees?**
**A:** No. SecureBase charges **$0 in setup fees**. Guided read-only IAM onboarding and our **14-Day First Report Guarantee** are included in every tier.

### 25. **Q: Can I upgrade or change tiers as we grow?**
**A:** Yes. You can upgrade tiers anytime (for example, moving from Standard to Fintech ahead of a SOC 2 audit, or expanding beyond 50 cloud environments) with prorated billing and zero downtime.

### 26. **Q: What payment methods and billing terms do you accept?**
**A:** We accept Credit Card, ACH (US), and Wire Transfer. **Net 30 invoice terms** are available on all annual contracts.

### 27. **Q: What is your cancellation policy?**
**A:** Both monthly and annual plans can be canceled anytime with **30-day written notice** and **zero cancellation fees** (annual commitments are non-refundable after the first 30 days). Full evidence vault and configuration export assistance is included during transition.

---

## Support & Engagement Questions

### 28. **Q: What support SLAs and channels are included?**
**A:** Support scales with your operational criticality:
* **Standard:** Email support (24-hour response SLA) | 99.5% uptime SLA
* **Fintech:** Priority Slack +
