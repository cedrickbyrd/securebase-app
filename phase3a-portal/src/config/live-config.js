// Archived Stripe SDK — Switched to GCP Marketplace import { loadStripe } from '@stripe/stripe-js'; Direct Sovereign Billing

const LIVE_STRIPE_PUBLIC_KEY = import.meta.env.VITE_STRIPE_PUBLIC_KEY || 'GCP_MARKETPLACE_SOVEREIGN_OFFER';

if (LIVE_STRIPE_PUBLIC_KEY === 'GCP_MARKETPLACE_SOVEREIGN_OFFER') {
  // Sovereign Billing Mode Active
}

const stripePromise = Promise.resolve(null);
const API_BASE_URL = 'https://api.securebase.tximhotep.com';

// Compliance Jumpstart one-time pilot product ($495, SKU: pilot_compliance)
// Stripe product : prod_UMibaH3IqO1SJD  (nickname: SecureBase_Price_pilot_compliance)
// Stripe price   : price_1TNzAi5bg6XXXrmN5GGfPrtq
const PILOT_COMPLIANCE_ID = 'price_1TNzAi5bg6XXXrmN5GGfPrtq';

// HIPAA Readiness Assessment one-time product ($1,995, SKU: hipaa_assessment)
// Stripe product : "Securebase HIPAA Assessment"
// Stripe price   : price_1TT9545bg6XXXrmNpB3Zcz79
const HIPAA_ASSESSMENT_ID = 'price_1TT9545bg6XXXrmNpB3Zcz79';

const PRICING_TIERS = {
  pilot_compliance: {
    name: 'Compliance Jumpstart',
    price: 495,
    priceId: PILOT_COMPLIANCE_ID,
    billingType: 'payment',
    description: 'One-time compliance pilot — auto-enrolled in Fintech tier ($4,000/mo pilot, billing deferred 30 days, $495 credited)',
    features: [
      'CIS AWS Foundations compliance scan',
      'AWS Landing Zone audit report',
      'Security Hub baseline assessment',
      'CloudTrail configuration review',
      '30-day email support',
      'Auto-enrolled in Fintech tier — $4,000/mo pilot billing starts after 30 days, $495 credited to first invoice',
    ],
  },
  hipaa_assessment: {
    name: 'HIPAA Readiness Assessment',
    price: 1995,
    priceId: HIPAA_ASSESSMENT_ID,
    billingType: 'payment',
    description: 'One-time HIPAA gap assessment — auto-enrolled in Healthcare tier ($7,500/mo pilot, billing deferred 30 days, $1,995 credited)',
    features: [
      'Scored §164.308 / §164.310 / §164.312 safeguards',
      'PHI controls mapped across 67 AWS services',
      'Findings report with remediation owners & days-open',
      'Auditor-ready HTML export',
      'BAA readiness checklist',
      'Auto-enrolled in Healthcare tier — $7,500/mo pilot billing starts after 30 days, $1,995 credited to first invoice',
    ],
  },
  standard: {
    name: 'Standard',
    price: 2000,
    pilotPrice: 1000,
    priceId: 'price_1TNygX5bg6XXXrmNBtIT7j1P',
    billingType: 'subscription',
    description: 'CIS Foundations compliant AWS Landing Zone',
    features: [
      'CIS AWS Foundations Benchmark',
      'Security Hub monitoring', 
      'CloudTrail audit logging',
      'Config compliance tracking',
      '90-day log retention',
      'Email support',
    ],
  },
  fintech: {
    name: 'Fintech',
    price: 8000,
    pilotPrice: 4000,
    priceId: 'price_1SrgoQ5bg6XXXrmNwsdnTwrW',
    billingType: 'subscription',
    description: 'SOC2 Type II compliant infrastructure',
    features: [
      'SOC2 Type II controls',
      'All Standard features',
      'GuardDuty threat detection',
      '1-year log retention',
      'Quarterly compliance reports',
      'Priority support',
    ],
  },
  healthcare: {
    name: 'Healthcare',
    price: 15000,
    pilotPrice: 7500,
    priceId: 'price_1SrgoQ5bg6XXXrmNQvC2YnmT',
    billingType: 'subscription',
    description: 'HIPAA-compliant AWS Landing Zone',
    features: [
      'HIPAA compliance framework',
      'All Fintech features',
      '7-year audit log retention',
      'Encrypted EBS volumes',
      'Monthly compliance reports',
      'Dedicated support engineer',
    ],
  },
  government: {
    name: 'Government', 
    price: 25000,
    pilotPrice: 12500,
    priceId: 'price_1SrgoR5bg6XXXrmNUUveBMDw',
    billingType: 'subscription',
    description: 'FedRAMP-aligned AWS Landing Zone',
    features: [
      'FedRAMP compliance framework',
      'All Healthcare features',
      'Government cloud hosting',
      'FIPS 140-2 encryption',
      'Weekly compliance reports',
      '24/7 dedicated support',
    ],
  },
};

const PILOT_COUPON_ID = import.meta.env.VITE_STRIPE_PILOT_COUPON || 'coupon_PILOT_LIVE_ID';

export {
  stripePromise,
  API_BASE_URL,
  PRICING_TIERS,
  PILOT_COUPON_ID,
  PILOT_COMPLIANCE_ID,
  HIPAA_ASSESSMENT_ID,
  LIVE_STRIPE_PUBLIC_KEY
};
