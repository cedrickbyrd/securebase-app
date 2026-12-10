import { Router, Request, Response } from 'express';
import crypto from 'crypto';

const router = Router();

const PROCUREMENT_API = 'https://cloudcommerceprocurement.googleapis.com/v1';
const DEFAULT_PROVIDER_ID = process.env.GCP_MARKETPLACE_PROVIDER_ID || 'tximhotep-securebase';
const GOOGLE_JWT_ISSUER =
  'https://www.googleapis.com/robot/v1/metadata/x509/cloud-commerce-partner@system.gserviceaccount.com';

// Replace with Redis SETNX in production for multi-instance idempotency
const processedEvents = new Set<string>();

interface PubSubPushBody {
  message?: {
    data?: string;
    messageId?: string;
    publishTime?: string;
  };
  subscription?: string;
}

interface MarketplaceEvent {
  eventId: string;
  eventType: string;
  providerId?: string;
  account?: { id: string };
  entitlement?: { id: string; newPlan?: string };
}

async function getAccessToken(): Promise<string> {
  const res = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    { headers: { 'Metadata-Flavor': 'Google' } }
  );
  if (!res.ok) {
    throw new Error(`Metadata token error: ${res.status}`);
  }
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

async function callProcurementApi(path: string, body: Record<string, unknown>): Promise<void> {
  const token = await getAccessToken();
  const res = await fetch(`${PROCUREMENT_API}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Procurement API ${path} failed (${res.status}): ${errText}`);
  }
}

async function verifyMarketplaceJwt(token: string): Promise<Record<string, unknown>> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported JWT algorithm or missing kid');
  }
  if (payload.iss !== GOOGLE_JWT_ISSUER) {
    throw new Error(`Invalid issuer: ${payload.iss}`);
  }
  if (!payload.exp || payload.exp * 1000 < Date.now()) {
    throw new Error('JWT expired');
  }
  if (process.env.GCP_MARKETPLACE_AUDIENCE && payload.aud !== process.env.GCP_MARKETPLACE_AUDIENCE) {
    throw new Error(`Invalid audience: ${payload.aud}`);
  }

  const certRes = await fetch(GOOGLE_JWT_ISSUER);
  if (!certRes.ok) {
    throw new Error(`Failed to fetch Google x509 certs: ${certRes.status}`);
  }
  const certs = (await certRes.json()) as Record<string, string>;
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error(`Unknown JWT kid: ${header.kid}`);
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const valid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
  if (!valid) {
    throw new Error('JWT signature verification failed');
  }

  return payload;
}

// Pub/Sub push webhook for Cloud Commerce Partner Procurement events
router.post('/events', async (req: Request, res: Response) => {
  try {
    const body = req.body as PubSubPushBody;
    if (!body?.message?.data) {
      res.status(400).json({ error: 'Missing Pub/Sub message.data' });
      return;
    }

    const decoded = Buffer.from(body.message.data, 'base64').toString('utf8');
    const event = JSON.parse(decoded) as MarketplaceEvent;

    if (!event.eventId || !event.eventType) {
      res.status(400).json({ error: 'Invalid marketplace event payload' });
      return;
    }

    if (processedEvents.has(event.eventId)) {
      res.status(200).json({ status: 'duplicate_ignored', eventId: event.eventId });
      return;
    }

    const providerId = event.providerId || DEFAULT_PROVIDER_ID;
    const isDryRun = event.eventId.startsWith('test-') || process.env.MARKETPLACE_DRY_RUN === 'true';

    console.log(
      JSON.stringify({
        component: 'gcp-marketplace',
        eventId: event.eventId,
        eventType: event.eventType,
        providerId,
        accountId: event.account?.id,
        entitlementId: event.entitlement?.id,
        dryRun: isDryRun,
      })
    );

    if (!isDryRun) {
      switch (event.eventType) {
        case 'ACCOUNT_CREATION_REQUESTED':
          if (event.account?.id) {
            await callProcurementApi(`providers/${providerId}/accounts/${event.account.id}:approve`, {
              approvalName: 'signup',
            });
          }
          break;
        case 'ENTITLEMENT_CREATION_REQUESTED':
          if (event.entitlement?.id) {
            await callProcurementApi(
              `providers/${providerId}/entitlements/${event.entitlement.id}:approve`,
              {}
            );
          }
          break;
        case 'ENTITLEMENT_ACTIVE':
        case 'ENTITLEMENT_PLAN_CHANGED':
        case 'ENTITLEMENT_CANCELLED':
        case 'ACCOUNT_DELETED':
          // Persist entitlement state transitions to Supabase here
          break;
        default:
          console.warn(`Unhandled marketplace eventType: ${event.eventType}`);
      }
    }

    processedEvents.add(event.eventId);
    res.status(200).json({ status: 'processed', eventId: event.eventId, dryRun: isDryRun });
  } catch (err) {
    console.error('GCP Marketplace event error:', err);
    res.status(500).json({ error: 'Failed to process marketplace event' });
  }
});

// Frontend signup endpoint receiving Google's signed x-gcp-marketplace-token JWT
router.post('/signup', async (req: Request, res: Response) => {
  try {
    const token =
      (req.body?.['x-gcp-marketplace-token'] as string | undefined) ||
      (req.headers['x-gcp-marketplace-token'] as string | undefined);

    if (!token) {
      res.status(400).json({ error: 'Missing x-gcp-marketplace-token' });
      return;
    }

    const claims = await verifyMarketplaceJwt(token);
    const accountId = claims.sub as string;

    res.status(200).json({
      status: 'verified',
      accountId,
      nextUrl: `https://portal.securebase.tximhotep.com/onboarding?gcp_account=${encodeURIComponent(accountId)}`,
    });
  } catch (err) {
    console.error('GCP Marketplace signup JWT error:', err);
    res.status(401).json({ error: 'Invalid marketplace signup token' });
  }
});

export default router;
