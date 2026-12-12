import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateCatReply } from './catBrain.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'nyang-room-api',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/cat/chat', async (req, res) => {
  try {
    const { cat, message, history } = req.body ?? {};
    if (!cat || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'cat state and message are required.' });
    }
    const result = await generateCatReply({ cat, message, history });
    return res.json(result);
  } catch (err) {
    console.error('[POST /api/cat/chat] error:', err);
    return res.status(500).json({ error: 'Failed to generate cat reply.' });
  }
});

const distDir = path.resolve(__dirname, '../../web/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[NYANG-ROOM API] listening on http://localhost:${PORT}`);
});
