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
interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

let cachedFirebaseConfig: FirebaseAppletConfig | null = null;
function getFirebaseAppletConfig(): FirebaseAppletConfig {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    if (fs.existsSync(FIREBASE_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf-8')) as FirebaseAppletConfig;
      if (parsed && typeof parsed === 'object') {
        cachedFirebaseConfig = parsed;
        return cachedFirebaseConfig;
      }
    }
  } catch {}
  return { apiKey: process.env.FIREBASE_API_KEY || '' };
}

function getFirebaseApiKey(): string | null {
  const cfg = getFirebaseAppletConfig();
  return cfg.apiKey || process.env.FIREBASE_API_KEY || null;
}

const SUPER_ADMIN_EMAILS = new Set(['brent.nevills@gmail.com', 'brentnevills@gmail.com']);

function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('mapValue' in val && val.mapValue?.fields) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchFirestoreDoc(
  collectionName: string,
  docId: string,
  idToken?: string
): Promise<Record<string, any> | null> {
  const cfg = getFirebaseAppletConfig();
  if (!cfg.projectId || !cfg.firestoreDatabaseId || !docId) return null;
  const safePath = `${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/${safePath}`;

  try {
    const headers: Record<string, string> = {};
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    const resp = await fetch(url, { method: 'GET', headers });
    if (!resp.ok) return null;
    const raw = (await resp.json()) as { fields?: Record<string, any> };
    if (!raw?.fields) return null;
    const decoded: Record<string, any> = {};
    for (const [k, v] of Object.entries(raw.fields)) {
      decoded[k] = decodeFirestoreValue(v);
    }
    return decoded;
  } catch {
    return null;
  }
}

async function verifyFirebaseBearerToken(
  req: Request
): Promise<{ uid: string; email: string; emailVerified: boolean; idToken: string } | null> {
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
      idToken,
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
  'individual_tournament',
  'organizer_unlock',
  'new_league',
  'annual_renewal',
  'upgrade_all_access',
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
      error: 'Online card checkout is not configured yet (STRIPE_SECRET_KEY missing). Use e-Transfer or Check submission.',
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
    includesAllTournaments,
    creditsCount,
    amountCents,
    currency,
    description,
    successUrl,
    cancelUrl,
  } = req.body || {};

  const cleanRequestType = String(requestType);
  if (!VALID_BILLING_REQUEST_TYPES.has(cleanRequestType)) {
    return res.status(400).json({ error: 'Invalid billing request type.' });
  }
  const cleanLeagueName = typeof leagueName === 'string' ? leagueName.trim().slice(0, 120) : '';
  if (!cleanLeagueName) {
    return res.status(400).json({ error: 'League or organization name is required.' });
  }

  const cleanSuccess = isAllowedRedirectUrl(successUrl, req);
  const cleanCancel = isAllowedRedirectUrl(cancelUrl, req);
  if (!cleanSuccess || !cleanCancel) {
    return res.status(400).json({ error: 'Invalid return URL origin.' });
  }

  const successWithSession = cleanSuccess.includes('{CHECKOUT_SESSION_ID}')
    ? cleanSuccess
    : `${cleanSuccess}${cleanSuccess.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`;

  let safeCredits = Math.max(0, Math.min(1000, Math.round(Number(creditsCount) || 0)));
  const cleanLeagueId = typeof leagueId === 'string' ? leagueId.trim().slice(0, 100) : '';
  const cleanLicenseCode =
    typeof licenseCode === 'string'
      ? licenseCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64)
      : '';

  // Look up authoritative pricing and code validity in Firestore server-side
  const billingCfgDoc = await fetchFirestoreDoc('app_settings', 'billing_config', caller.idToken);
  const defaultAnnualCents =
    typeof billingCfgDoc?.defaultAnnualFeeCents === 'number'
      ? billingCfgDoc.defaultAnnualFeeCents
      : 25000;
  const defaultAllAccessCents =
    typeof billingCfgDoc?.defaultAllAccessFeeCents === 'number'
      ? billingCfgDoc.defaultAllAccessFeeCents
      : 25000;
  const defaultPerEventCents =
    typeof billingCfgDoc?.defaultPerTournamentFeeCents === 'number'
      ? billingCfgDoc.defaultPerTournamentFeeCents
      : 2500;
  const defaultIndividualCents =
    typeof billingCfgDoc?.defaultIndividualTournamentFeeCents === 'number'
      ? billingCfgDoc.defaultIndividualTournamentFeeCents
      : 5000;
  const authoritativeCurrency =
    billingCfgDoc?.currency === 'USD'
      ? 'USD'
      : billingCfgDoc?.currency === 'CAD'
      ? 'CAD'
      : String(currency || 'CAD').toUpperCase() === 'USD'
      ? 'USD'
      : 'CAD';

  const leagueDoc = cleanLeagueId
    ? await fetchFirestoreDoc('leagues', cleanLeagueId, caller.idToken)
    : null;

  let authoritativeAmountCents = 0;
  let resolvedIncludesAllTournaments = false;

  if (cleanRequestType === 'individual_tournament') {
    safeCredits = Math.max(1, Math.min(25, safeCredits || 1));
    authoritativeAmountCents = safeCredits * defaultIndividualCents;
  } else if (cleanRequestType === 'organizer_unlock') {
    if (!cleanLicenseCode || cleanLicenseCode.length < 3) {
      return res.status(400).json({ error: 'A valid licensing code is required.' });
    }
    const codeDoc = await fetchFirestoreDoc('license_codes', cleanLicenseCode, caller.idToken);
    if (!codeDoc || !codeDoc.isActive) {
      return res.status(400).json({ error: 'Licensing code not found or inactive.' });
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    if (typeof codeDoc.expiresAt === 'string' && codeDoc.expiresAt && codeDoc.expiresAt < todayStr) {
      return res.status(400).json({ error: `Licensing code expired on ${codeDoc.expiresAt}.` });
    }
    const maxRed = Number(codeDoc.maxRedemptions || 0);
    const usedRed = Number(codeDoc.redemptionsCount || 0);
    if (maxRed > 0 && usedRed >= maxRed) {
      return res.status(400).json({ error: 'Licensing code redemption limit reached.' });
    }
    const perUnitFeeCents =
      typeof codeDoc.feeCents === 'number' && codeDoc.feeCents >= 0
        ? codeDoc.feeCents
        : defaultPerEventCents;
    const baseCredits = Math.max(1, Number(codeDoc.creditsPerRedemption || 1));
    const bundleQty = safeCredits > baseCredits ? Math.max(1, Math.min(25, Math.round(safeCredits / baseCredits))) : 1;
    safeCredits = bundleQty * baseCredits;
    authoritativeAmountCents = bundleQty * perUnitFeeCents;
  } else if (cleanRequestType === 'new_league') {
    resolvedIncludesAllTournaments = Boolean(includesAllTournaments);
    if (resolvedIncludesAllTournaments) {
      safeCredits = 0;
      authoritativeAmountCents = defaultAnnualCents + defaultAllAccessCents;
    } else {
      safeCredits = Math.max(0, Math.min(100, safeCredits));
      authoritativeAmountCents = defaultAnnualCents + safeCredits * defaultPerEventCents;
    }
  } else if (cleanRequestType === 'annual_renewal') {
    resolvedIncludesAllTournaments =
      includesAllTournaments !== undefined
        ? Boolean(includesAllTournaments)
        : Boolean(leagueDoc?.includesAllTournaments);
    const baseAnnual =
      leagueDoc && typeof leagueDoc.annualFeeCents === 'number'
        ? leagueDoc.annualFeeCents
        : defaultAnnualCents;
    const allAccessAddon =
      leagueDoc && typeof leagueDoc.allAccessFeeCents === 'number'
        ? leagueDoc.allAccessFeeCents
        : defaultAllAccessCents;
    authoritativeAmountCents =
      baseAnnual + (resolvedIncludesAllTournaments ? allAccessAddon : 0);
  } else if (cleanRequestType === 'upgrade_all_access') {
    resolvedIncludesAllTournaments = true;
    safeCredits = 0;
    authoritativeAmountCents =
      leagueDoc && typeof leagueDoc.allAccessFeeCents === 'number'
        ? leagueDoc.allAccessFeeCents
        : defaultAllAccessCents;
  } else if (cleanRequestType === 'credit_pack') {
    safeCredits = Math.max(1, Math.min(100, safeCredits || 1));
    const perEventCents =
      leagueDoc && typeof leagueDoc.perTournamentFeeCents === 'number'
        ? leagueDoc.perTournamentFeeCents
        : defaultPerEventCents;
    authoritativeAmountCents = safeCredits * perEventCents;
  } else if (cleanRequestType === 'invoice_payment') {
    if (!leagueDoc || typeof leagueDoc.unbilledFeesCents !== 'number' || leagueDoc.unbilledFeesCents < 100) {
      return res.status(400).json({ error: 'No payable invoice balance found for this league.' });
    }
    const requestedPay = Math.round(Number(amountCents) || 0);
    authoritativeAmountCents =
      requestedPay >= 100 && requestedPay <= leagueDoc.unbilledFeesCents
        ? requestedPay
        : leagueDoc.unbilledFeesCents;
  }

  if (!Number.isInteger(authoritativeAmountCents) || authoritativeAmountCents < 100 || authoritativeAmountCents > 100_000_000) {
    return res.status(400).json({
      error: 'Fee amount must be at least $1.00 for card checkout (use manual confirmation for $0 passes).',
    });
  }

  const lineTitle =
    typeof description === 'string' && description.trim()
      ? description.trim().slice(0, 180)
      : `${cleanLeagueName} — ${cleanRequestType.replace(/_/g, ' ')}`;

  try {
    const params = new URLSearchParams();
    params.set('mode', 'payment');
    params.set('customer_email', caller.email);
    params.set('success_url', successWithSession);
    params.set('cancel_url', cleanCancel);
    params.set('line_items[0][price_data][currency]', authoritativeCurrency.toLowerCase());
    params.set('line_items[0][price_data][product_data][name]', lineTitle);
    params.set('line_items[0][price_data][unit_amount]', String(authoritativeAmountCents));
    params.set('line_items[0][quantity]', '1');
    params.set('metadata[requesterUid]', caller.uid);
    params.set('metadata[requesterEmail]', caller.email);
    params.set('metadata[requestType]', cleanRequestType);
    params.set('metadata[leagueId]', cleanLeagueId);
    params.set('metadata[leagueName]', cleanLeagueName);
    params.set('metadata[licenseCode]', cleanLicenseCode);
    params.set('metadata[includesAllTournaments]', resolvedIncludesAllTournaments ? 'true' : 'false');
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

    const metaUid = session.metadata?.requesterUid || '';
    const metaEmail = (session.metadata?.requesterEmail || session.customer_email || '').toLowerCase();
    const isAdminCaller = SUPER_ADMIN_EMAILS.has(caller.email);
    if (!isAdminCaller && ((metaUid && metaUid !== caller.uid) || metaEmail !== caller.email)) {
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
    console.log(`ScoreBox server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
