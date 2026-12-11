import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import ws from 'ws';
import complianceRouter from './routes/compliance.js';
import gcpMarketplaceRouter from './routes/gcpMarketplace.js';
import telemetryRouter from './routes/telemetry.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

app.disable('x-powered-by');

const allowedOrigins = (
  process.env.CORS_ORIGIN ||
  'https://demo.securebase.tximhotep.com,https://portal.securebase.tximhotep.com,https://securebase.tximhotep.com,http://localhost:3000,http://localhost:4173,http://localhost:5173'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false }));

const supabaseUrl = process.env.SUPABASE_URL || 'https://dvmuaivsbtrykqsnrtnv.supabase.co';
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'placeholder-key';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
  global: { fetch },
  realtime: { transport: ws as any },
});

// Sovereign Root Status & Health Check
app.get('/', (_req, res) => {
  res.status(200).json({
    service: 'SecureBase Sovereign Intelligence API',
    cloudBoundary: 'GCP_CLOUD_RUN_SOVEREIGN_ENCLAVE',
    status: 'operational',
    endpoints: [
      '/health',
      '/telemetry/beacon',
      '/api/v1/telemetry/beacon',
      '/api/leads',
      '/api/pilot-order',
      '/api/v1/compliance/summary',
      '/api/v1/compliance/export',
      '/api/gcp-marketplace',
    ],
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', cloud: 'gcp', timestamp: new Date().toISOString() });
});

// Mount Routers
app.use('/telemetry', telemetryRouter);
app.use('/api/v1/telemetry', telemetryRouter);
app.use('/api', telemetryRouter);
app.use('/api/v1/compliance', complianceRouter);
app.use('/api/gcp-marketplace', gcpMarketplaceRouter);

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`SecureBase Sovereign API listening on port ${PORT}`);
});
