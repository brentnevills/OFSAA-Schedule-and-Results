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
