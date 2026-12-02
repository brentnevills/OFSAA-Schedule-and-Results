import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');
const MULTI_DIR = path.join(DATA_DIR, 'tournaments');
const DATA_FILE = path.join(DATA_DIR, 'tournament.json');
const FIREBASE_CONFIG_FILE = path.join(__dirname, 'firebase-applet-config.json');

app.use(express.json({ limit: '10mb' }));

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(MULTI_DIR)) {
  fs.mkdirSync(MULTI_DIR, { recursive: true });
}

if (!fs.existsSync(DATA_FILE)) {
  try {
    const { createSkeletonTournament } = await import('./src/data/defaultData.ts');
    const skeleton = createSkeletonTournament('pool_then_bracket');
    fs.writeFileSync(DATA_FILE, JSON.stringify(skeleton, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not auto-generate skeleton on startup:', err);
  }
}

function stripLegacyCredentials(raw: Record<string, any>) {
  if (!raw || typeof raw !== 'object') return raw;
  const { adminUsername: _u, adminPasswordHash: _p, ...clean } = raw;
  return clean;
}

function sanitizeId(id: string): string | null {
  if (!id || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return null;
  return id;
}

function setNoCache(res: Response) {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

// Legacy single-tournament endpoints
app.get('/api/tournament', async (_req: Request, res: Response) => {
  setNoCache(res);
  try {
    if (fs.existsSync(DATA_FILE)) {
      const content = fs.readFileSync(DATA_FILE, 'utf-8');
      return res.json(stripLegacyCredentials(JSON.parse(content)));
    }
    const { createSkeletonTournament } = await import('./src/data/defaultData.ts');
    const skeleton = stripLegacyCredentials(
      createSkeletonTournament('pool_then_bracket') as unknown as Record<string, any>
    );
    fs.writeFileSync(DATA_FILE, JSON.stringify(skeleton, null, 2), 'utf-8');
    return res.json(skeleton);
  } catch (err: any) {
    console.error('Error reading tournament data:', err);
    return res.status(500).json({ error: 'Failed to read tournament data' });
  }
});

app.post('/api/tournament', (req: Request, res: Response) => {
  setNoCache(res);
  try {
    const raw = req.body;
    if (!raw || !raw.teams || !raw.matches) {
      return res.status(400).json({ error: 'Invalid tournament payload' });
    }
    const data = stripLegacyCredentials(raw);
    data.lastUpdated = new Date().toISOString();
    const tempFile = `${DATA_FILE}.tmp.${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DATA_FILE);
    return res.json({ success: true, data });
  } catch (err: any) {
    console.error('Error saving tournament data:', err);
    return res.status(500).json({ error: 'Failed to save tournament data' });
  }
});

// Multi-tournament endpoints
app.get('/api/tournaments/:id', (req: Request, res: Response) => {
  setNoCache(res);
  const safeId = sanitizeId(req.params.id);
  if (!safeId) return res.status(400).json({ error: 'Invalid tournament ID' });
  try {
    const targetFile = path.join(MULTI_DIR, `${safeId}.json`);
    if (fs.existsSync(targetFile)) {
      const content = fs.readFileSync(targetFile, 'utf-8');
      return res.json(stripLegacyCredentials(JSON.parse(content)));
    }
    return res.status(404).json({ error: 'Tournament not found' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to read tournament' });
  }
});

app.post('/api/tournaments/:id', (req: Request, res: Response) => {
  setNoCache(res);
  const safeId = sanitizeId(req.params.id);
  if (!safeId) return res.status(400).json({ error: 'Invalid tournament ID' });
  try {
    const raw = req.body;
    if (!raw || !raw.teams || !raw.matches) {
      return res.status(400).json({ error: 'Invalid tournament payload' });
    }
    const data = stripLegacyCredentials(raw);
    data.id = safeId;
    data.lastUpdated = new Date().toISOString();
    const targetFile = path.join(MULTI_DIR, `${safeId}.json`);
    const tempFile = `${targetFile}.tmp.${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, targetFile);
    return res.json({ success: true, data });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to save tournament' });
  }
});

app.delete('/api/tournaments/:id', (req: Request, res: Response) => {
  setNoCache(res);
  const safeId = sanitizeId(req.params.id);
  if (!safeId) return res.status(400).json({ error: 'Invalid tournament ID' });
  try {
    const targetFile = path.join(MULTI_DIR, `${safeId}.json`);
    if (fs.existsSync(targetFile)) {
      fs.unlinkSync(targetFile);
    }
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to delete tournament' });
  }
});

app.post('/api/reset', (_req: Request, res: Response) => {
  try {
    if (fs.existsSync(DATA_FILE)) {
      fs.unlinkSync(DATA_FILE);
    }
    return res.json({ success: true, message: 'Tournament data reset successfully' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to reset tournament' });
  }
});

// Billing & Licensing API (optional Stripe Checkout backed by process.env.STRIPE_SECRET_KEY)
let cachedFirebaseApiKey: string | null = null;
function getFirebaseApiKey(): string | null {
  if (cachedFirebaseApiKey) return cachedFirebaseApiKey;
  try {
    if (fs.existsSync(FIREBASE_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf-8'));
      if (parsed && typeof parsed.apiKey === 'string' && parsed.apiKey) {
        cachedFirebaseApiKey = parsed.apiKey;
        return cachedFirebaseApiKey;
      }
    }
  } catch {}
  return process.env.FIREBASE_API_KEY || null;
}

async function verifyFirebaseBearerToken(
  req: Request
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match ? match[1].trim() : '';
  if (!idToken || idToken.length > 4096) return null;

  const apiKey = getFirebaseApiKey();
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || !u.email || !u.emailVerified) return null;
    return {
      uid: u.localId,
      email: u.email.toLowerCase(),
      emailVerified: Boolean(u.emailVerified),
    };
  } catch {
    return null;
  }
}

function isAllowedRedirectUrl(candidate: unknown, req: Request): string | null {
  if (typeof candidate !== 'string' || !candidate.trim() || candidate.length > 500) return null;
  try {
    const parsed = new URL(candidate.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const forwardedProto =
      typeof req.headers['x-forwarded-proto'] === 'string'
        ? req.headers['x-forwarded-proto'].split(',')[0].trim()
        : req.protocol;
    const hostHeader =
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : req.get('host') || '';
    const expectedOrigin = hostHeader ? `${forwardedProto}://${hostHeader}` : '';

    if (reqOrigin && parsed.origin === reqOrigin) return parsed.toString();
    if (expectedOrigin && parsed.origin === expectedOrigin) return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

const VALID_BILLING_REQUEST_TYPES = new Set([
  'organizer_unlock',
  'new_league',
  'annual_renewal',
  'credit_pack',
  'invoice_payment',
]);

app.get('/api/billing/status', (_req: Request, res: Response) => {
  setNoCache(res);
  return res.json({
    stripeEnabled: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
  });
});

app.post('/api/billing/create-checkout-session', async (req: Request, res: Response) => {
  setNoCache(res);
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeKey) {
    return res.status(503).json({
      error: 'Online card checkout is not configured yet (STRIPE_SECRET_KEY missing). Use e-Transfer or Invoice/PO submission.',
    });
  }

  const caller = await verifyFirebaseBearerToken(req);
  if (!caller) {
    return res.status(401).json({ error: 'Verified Google sign-in token is required.' });
  }

  const {
    requestType,
    leagueId,
    leagueName,
    licenseCode,
    creditsCount,
    amountCents,
    currency,
    description,
    successUrl,
    cancelUrl,
  } = req.body || {};

  if (!VALID_BILLING_REQUEST_TYPES.has(String(requestType))) {
    return res.status(400).json({ error: 'Invalid billing request type.' });
  }
  const cleanLeagueName = typeof leagueName === 'string' ? leagueName.trim().slice(0, 120) : '';
  if (!cleanLeagueName) {
    return res.status(400).json({ error: 'League or organization name is required.' });
  }

  const parsedAmount = Number(amountCents);
  if (!Number.isInteger(parsedAmount) || parsedAmount < 100 || parsedAmount > 100_000_000) {
    return res.status(400).json({ error: 'Amount must be between $1.00 and $1,000,000.00.' });
  }

  const cleanCurrency = String(currency || 'CAD').toUpperCase();
  if (cleanCurrency !== 'CAD' && cleanCurrency !== 'USD') {
    return res.status(400).json({ error: 'Unsupported currency.' });
  }

  const cleanSuccess = isAllowedRedirectUrl(successUrl, req);
  const cleanCancel = isAllowedRedirectUrl(cancelUrl, req);
  if (!cleanSuccess || !cleanCancel) {
    return res.status(400).json({ error: 'Invalid return URL origin.' });
  }

  const successWithSession = cleanSuccess.includes('{CHECKOUT_SESSION_ID}')
    ? cleanSuccess
    : `${cleanSuccess}${cleanSuccess.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`;

  const safeCredits = Math.max(0, Math.min(10000, Number(creditsCount) || 0));
  const cleanLeagueId = typeof leagueId === 'string' ? leagueId.trim().slice(0, 100) : '';
  const cleanLicenseCode =
    typeof licenseCode === 'string'
      ? licenseCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64)
      : '';
  const lineTitle =
    typeof description === 'string' && description.trim()
      ? description.trim().slice(0, 180)
      : `${cleanLeagueName} — ${String(requestType).replace(/_/g, ' ')}`;

  try {
    const params = new URLSearchParams();
    params.set('mode', 'payment');
    params.set('customer_email', caller.email);
    params.set('success_url', successWithSession);
    params.set('cancel_url', cleanCancel);
    params.set('line_items[0][price_data][currency]', cleanCurrency.toLowerCase());
    params.set('line_items[0][price_data][product_data][name]', lineTitle);
    params.set('line_items[0][price_data][unit_amount]', String(parsedAmount));
    params.set('line_items[0][quantity]', '1');
    params.set('metadata[requesterUid]', caller.uid);
    params.set('metadata[requesterEmail]', caller.email);
    params.set('metadata[requestType]', String(requestType));
    params.set('metadata[leagueId]', cleanLeagueId);
    params.set('metadata[leagueName]', cleanLeagueName);
    params.set('metadata[licenseCode]', cleanLicenseCode);
    params.set('metadata[creditsCount]', String(safeCredits));

    const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const stripeData = (await stripeResp.json()) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };

    if (!stripeResp.ok || !stripeData.id || !stripeData.url) {
      return res.status(400).json({
        error: stripeData.error?.message || 'Unable to create Stripe checkout session.',
      });
    }

    return res.json({
      sessionId: stripeData.id,
      url: stripeData.url,
    });
  } catch (err: any) {
    console.error('Stripe checkout session error:', err);
    return res.status(500).json({ error: 'Failed to reach Stripe Checkout API.' });
  }
});

app.post('/api/billing/verify-session', async (req: Request, res: Response) => {
  setNoCache(res);
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!stripeKey) {
    return res.status(503).json({ error: 'Stripe Checkout is not configured.' });
  }

  const caller = await verifyFirebaseBearerToken(req);
  if (!caller) {
    return res.status(401).json({ error: 'Verified Google sign-in token is required.' });
  }

  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  if (!/^cs_[a-zA-Z0-9_]{8,200}$/.test(sessionId)) {
    return res.status(400).json({ error: 'Invalid Stripe session ID.' });
  }

  try {
    const stripeResp = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
        },
      }
    );
    const session = (await stripeResp.json()) as {
      id?: string;
      status?: string;
      payment_status?: string;
      amount_total?: number;
      currency?: string;
      customer_email?: string;
      metadata?: Record<string, string>;
      error?: { message?: string };
    };

    if (!stripeResp.ok || !session.id) {
      return res.status(404).json({
        error: session.error?.message || 'Checkout session not found.',
      });
    }

    const metaEmail = (session.metadata?.requesterEmail || session.customer_email || '').toLowerCase();
    const isAdminCaller = caller.email === 'brent.nevills@gmail.com';
    if (!isAdminCaller && metaEmail !== caller.email) {
      return res.status(403).json({ error: 'You do not have permission to inspect this checkout session.' });
    }

    return res.json({
      sessionId: session.id,
      paid: session.payment_status === 'paid',
      status: session.status || 'unknown',
      amountTotal: typeof session.amount_total === 'number' ? session.amount_total : 0,
      currency: (session.currency || 'cad').toUpperCase(),
      metadata: session.metadata || {},
      customerEmail: session.customer_email || '',
    });
  } catch (err: any) {
    console.error('Stripe verify session error:', err);
    return res.status(500).json({ error: 'Failed to verify Stripe session.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  app.use(express.static(path.join(__dirname, 'public')));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Tournament Hub server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
