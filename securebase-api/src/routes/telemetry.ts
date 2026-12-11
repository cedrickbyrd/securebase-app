import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { sendSalesAlert, SalesAlertMetadata } from '../services/alertService.js';
import { supabase } from '../server.js';

const router = Router();

router.post('/beacon', (req: Request, res: Response): void => {
  const body = req.body || {};

  const eventType: string | undefined = body.event || body.eventType;
  const nestedPayload: SalesAlertMetadata =
    body.payload && typeof body.payload === 'object' ? body.payload : {};
  const flatMetadata: SalesAlertMetadata =
    body.metadata && typeof body.metadata === 'object' ? body.metadata : {};

  const mergedMetadata: SalesAlertMetadata = {
    ...flatMetadata,
    ...nestedPayload,
  };

  const provider = String(mergedMetadata.provider || body.provider || 'gcp').toLowerCase();
  const domain = String(mergedMetadata.domain || body.domain || 'enterprise-prospect').trim();
  const timestamp = typeof body.timestamp === 'string' ? body.timestamp : new Date().toISOString();

  if (!eventType || typeof eventType !== 'string') {
    res.status(400).json({ error: 'Missing required event identifier' });
    return;
  }

  res.status(200).json({
    status: 'queued',
    event: eventType,
    provider,
    receivedAt: timestamp,
  });

  setImmediate(async () => {
    try {
      await sendSalesAlert(domain, eventType, provider, mergedMetadata);
    } catch (err) {
      console.error('[Telemetry] Sales alert dispatch error:', err);
    }

    if (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY) {
      try {
        await supabase.from('demo_telemetry_events').insert({
          domain,
          provider,
          event_type: eventType,
          metadata: mergedMetadata,
          created_at: timestamp,
        });
      } catch {
        // Non-blocking
      }
    }
  });
});

// POST /api/leads, /api/pilot-order, and /api/checkout
const handleSovereignLeadOrOrder = (req: Request, res: Response): void => {
  const body = req.body || {};
  const email = String(body.email || body.workEmail || '').trim();
  const company = String(
    body.company || body.company_name || body.organization || email.split('@')[1] || 'enterprise-prospect'
  ).trim();
  const tier = String(body.tier || body.plan || 'GCP_SOVEREIGN_PILOT_14D').trim();
  const billingChannel = String(body.billingChannel || 'GCP_MARKETPLACE_PRIVATE_OFFER_OR_ACH').trim();
  const planDigest = String(body.planSha256Digest || '').trim();
  const timestamp = new Date().toISOString();

  const orderHash = crypto
    .createHash('sha256')
    .update(`${email}:${company}:${tier}:${timestamp}`)
    .digest('hex')
    .slice(0, 10)
    .toUpperCase();

  const orderId = `SB-GCP-${orderHash}`;

  const rawSuccessUrl = typeof body.successUrl === 'string' ? body.successUrl : '';
  const checkoutUrl = rawSuccessUrl
    ? rawSuccessUrl.replace('{CHECKOUT_SESSION_ID}', orderId)
    : `https://demo.securebase.tximhotep.com/thank-you?session_id=${orderId}&plan=${encodeURIComponent(tier)}`;

  res.status(200).json({
    status: 'confirmed',
    orderId,
    session_id: orderId,
    checkout_url: checkoutUrl,
    timestamp,
    billingChannel,
    tier,
    company,
    nextSteps: {
      byocBlueprintUrl: 'https://demo.securebase.tximhotep.com/gcp-sovereign/main.tf',
      marketplaceConversionClause:
        '100% of Pilot & Annual fees convert to a Google Cloud Marketplace Private Offer upon listing general availability.',
    },
  });

  setImmediate(async () => {
    const metadata: SalesAlertMetadata = {
      orderId,
      email,
      company,
      tier,
      billingChannel,
      planDigest,
      ...body,
    };

    try {
      await sendSalesAlert(company, 'gcp_sovereign_pilot_order', 'gcp', metadata);
    } catch (err) {
      console.error('[SovereignOrder] Sales alert error:', err);
    }

    if (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY) {
      try {
        await supabase.from('demo_telemetry_events').insert({
          domain: company,
          provider: 'gcp',
          event_type: 'gcp_sovereign_pilot_order',
          metadata,
          created_at: timestamp,
        });
      } catch {
        // Non-blocking
      }
    }
  });
};

router.post('/leads', handleSovereignLeadOrOrder);
router.post('/pilot-order', handleSovereignLeadOrOrder);
router.post('/checkout', handleSovereignLeadOrOrder);

export default router;
