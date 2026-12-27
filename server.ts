import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const FACES_DIR = path.resolve(__dirname, 'public', 'authorized-faces');
const DIST_DIR = path.resolve(__dirname, 'dist');
const ROSTER_FILE = path.join(FACES_DIR, 'roster.json');

interface RosterEntry {
  file: string;
  name: string;
  role?: string;
  clearance?: string;
  greeting?: string;
  emotionMessages?: Partial<
    Record<
      'happy' | 'neutral' | 'surprised' | 'sad' | 'angry' | 'fearful' | 'disgusted',
      { title: string; message: string; perk?: string }
    >
  >;
}

interface RosterFile {
  defaultThreshold?: number;
  people?: RosterEntry[];
}

function formatNameFromFilename(filename: string): string {
  const base = path.basename(filename, path.extname(filename));
  return base
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function readAuthorizedFaces() {
  if (!fs.existsSync(FACES_DIR)) {
    fs.mkdirSync(FACES_DIR, { recursive: true });
  }

  let roster: RosterFile = {};
  let rosterError: string | null = null;

  if (fs.existsSync(ROSTER_FILE)) {
    try {
      const raw = fs.readFileSync(ROSTER_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as RosterFile;
      if (parsed && typeof parsed === 'object') {
        roster = parsed;
      }
    } catch {
      rosterError = 'Could not parse public/authorized-faces/roster.json as valid JSON.';
    }
  }

  const metaByFile = new Map<string, RosterEntry>();
  if (Array.isArray(roster.people)) {
    for (const entry of roster.people) {
      if (entry && typeof entry.file === 'string') {
        metaByFile.set(entry.file.toLowerCase(), entry);
      }
    }
  }

  const dirEntries = fs.readdirSync(FACES_DIR, { withFileTypes: true });
  const people = dirEntries
    .filter((entry) => {
      if (!entry.isFile()) return false;
      const ext = path.extname(entry.name).toLowerCase();
      return IMAGE_EXTENSIONS.has(ext);
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((entry) => {
      const stats = fs.statSync(path.join(FACES_DIR, entry.name));
      const meta = metaByFile.get(entry.name.toLowerCase());
      const id = path.basename(entry.name, path.extname(entry.name)).toLowerCase().replace(/[^a-z0-9_-]/g, '_');

      return {
        id,
        file: entry.name,
        url: `/authorized-faces/${encodeURIComponent(entry.name)}?v=${Math.floor(stats.mtimeMs)}`,
        projectPath: `public/authorized-faces/${entry.name}`,
        name: meta?.name?.trim() || formatNameFromFilename(entry.name),
        role: meta?.role?.trim() || 'Authorized Member',
        clearance: meta?.clearance?.trim() || 'Member Access',
        greeting: meta?.greeting?.trim() || undefined,
        emotionMessages: meta?.emotionMessages || undefined,
        sizeBytes: stats.size,
        updatedAt: stats.mtime.toISOString(),
        configuredInRoster: Boolean(meta),
      };
    });

  return {
    folder: 'public/authorized-faces',
    rosterPath: 'public/authorized-faces/roster.json',
    defaultThreshold:
      typeof roster.defaultThreshold === 'number' &&
      roster.defaultThreshold >= 0.3 &&
      roster.defaultThreshold <= 0.75
        ? roster.defaultThreshold
        : 0.52,
    rosterError,
    scannedAt: new Date().toISOString(),
    people,
  };
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  // Always serve authorized face files directly from disk with no stale cache
  // so dropping or replacing an image in public/authorized-faces takes effect immediately.
  app.use(
    '/authorized-faces',
    express.static(FACES_DIR, {
      etag: false,
      maxAge: 0,
      setHeaders(res) {
        res.setHeader('Cache-Control', 'no-store');
      },
    }),
  );

  // Dynamic endpoint reading reference photos directly from the project directory.
  app.get('/api/authorized-faces', (_req, res) => {
    try {
      const payload = readAuthorizedFaces();
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to scan project directory.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Persona Gate server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
