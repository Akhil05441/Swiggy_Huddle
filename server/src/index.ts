import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import cors from 'cors';
import express from 'express';
import { apiRouter } from './routes/api.js';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const app = express();
const port = Number(process.env.PORT || 4000);
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const renderExternalUrl = process.env.RENDER_EXTERNAL_URL;

const allowedOrigins = [
  clientOrigin,
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  ...(renderExternalUrl ? [renderExternalUrl] : []),
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'swiggy-huddle-server', timestamp: new Date().toISOString() });
});

app.use('/api', apiRouter);

// Serve built React SPA when client/dist exists (Render single-service production mode)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistCandidates = [
  path.resolve(process.cwd(), '../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
];
const clientDistDir = clientDistCandidates.find((dir) =>
  fs.existsSync(path.join(dir, 'index.html')),
);

if (clientDistDir) {
  app.use(express.static(clientDistDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

app.listen(port, () => {
  console.log(`[Swiggy Huddle API] listening on http://localhost:${port}`);
});
