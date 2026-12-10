import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import ws from 'ws';
import complianceRouter from './routes/compliance.js';
import gcpMarketplaceRouter from './routes/gcpMarketplace.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

app.disable('x-powered-by');

const allowedOrigins = (
  process.env.CORS_ORIGIN ||
  'https://demo.securebase.tximhotep.com,https://portal.securebase.tximhotep.com,https://securebase.tximhotep.com'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests (Pub/Sub, curl) and configured SecureBase origins
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Target project URL
const supabaseUrl = process.env.SUPABASE_URL || 'https://dvmuaivsbtrykqsnrtnv.supabase.co';

// Resolve key prioritizing service role, then generic key, then fallback placeholder
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'placeholder-key';

// Startup environment warnings
if (!process.env.SUPABASE_URL) {
  console.warn('⚠️ WARNING: SUPABASE_URL environment variable is missing.');
}

if (!process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_KEY) {
  console.warn('⚠️ WARNING: SUPABASE_SERVICE_ROLE_KEY is missing. Database queries will fail.');
} else {
  console.log('✅ Supabase initialized with configured service key.');
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,
  },
  global: {
    fetch,
  },
  realtime: {
    transport: ws as any,
  },
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date() });
});

// Mount routers
app.use('/api/v1/compliance', complianceRouter);
app.use('/api/gcp-marketplace', gcpMarketplaceRouter);

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server listening on port ${PORT}`);
});
