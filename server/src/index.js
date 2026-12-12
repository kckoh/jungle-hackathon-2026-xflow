import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getGlobalStats, recordAnonymousScore } from './statsStore.js';
import { buildFunProfile, generateFacialReport } from './reportGenerator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: '64kb' }));

function determineTier(score) {
  if (score >= 86) return 'S';
  if (score >= 76) return 'A';
  if (score >= 66) return 'B';
  return 'C';
}

function clampMetric(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(100, Number(num.toFixed(1))));
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'face-phi-api',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.get('/api/stats', (_req, res) => {
  res.json(getGlobalStats());
});

app.post('/api/analyze', async (req, res) => {
  try {
    const body = req.body ?? {};
    const m = body.metrics ?? {};

    const metrics = {
      symmetry: clampMetric(m.symmetry),
      thirds: clampMetric(m.thirds),
      goldenRatio: clampMetric(m.goldenRatio),
      eyeSpacing: clampMetric(m.eyeSpacing),
      lowerFace: clampMetric(m.lowerFace),
    };

    if (Object.values(metrics).some((v) => v === null)) {
      return res.status(400).json({
        error: 'Invalid metrics payload. All 5 numeric metrics (0-100) are required.',
      });
    }

    const weightedTotal =
      metrics.symmetry * 0.25 +
      metrics.thirds * 0.2 +
      metrics.goldenRatio * 0.22 +
      metrics.eyeSpacing * 0.16 +
      metrics.lowerFace * 0.17;

    const totalScore = Number(
      (Number.isFinite(Number(body.totalScore)) ? Number(body.totalScore) : weightedTotal).toFixed(1),
    );
    const tier = determineTier(totalScore);

    const ranking = recordAnonymousScore(totalScore);
    const report = await generateFacialReport({
      totalScore: ranking.score,
      tier,
      topPercent: ranking.topPercent,
      deltaFromMean: ranking.deltaFromMean,
      metrics,
      details: body.details ?? null,
    });

    const funProfile = buildFunProfile({
      totalScore: ranking.score,
      topPercent: ranking.topPercent,
      metrics,
      details: body.details ?? null,
    });

    return res.json({
      totalScore: ranking.score,
      tier,
      topPercent: ranking.topPercent,
      empiricalTopPercent: ranking.empiricalTopPercent,
      modelTopPercent: ranking.modelTopPercent,
      deltaFromMean: ranking.deltaFromMean,
      metrics,
      stats: ranking.stats,
      report,
      funProfile,
    });
  } catch (err) {
    console.error('[POST /api/analyze] error:', err);
    return res.status(500).json({ error: 'Failed to analyze facial metrics.' });
  }
});

// Serve built frontend if present
const distDir = path.resolve(__dirname, '../../web/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[FACE-PHI API] listening on http://localhost:${PORT}`);
});
