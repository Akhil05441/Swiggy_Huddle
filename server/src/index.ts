import path from 'node:path';
import dotenv from 'dotenv';
import cors from 'cors';
import express from 'express';
import { apiRouter } from './routes/api.js';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const app = express();
const port = Number(process.env.PORT || 4000);
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: [clientOrigin, 'http://127.0.0.1:5173', 'http://localhost:5173'],
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'swiggy-huddle-server', timestamp: new Date().toISOString() });
});

app.use('/api', apiRouter);

app.listen(port, () => {
  console.log(`[Swiggy Huddle API] listening on http://localhost:${port}`);
});
