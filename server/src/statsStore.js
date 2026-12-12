import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const DATA_FILE = path.join(DATA_DIR, 'scores.json');

// Realistic initial anonymous distribution centered around ~72.4 (sd ~8.5)
function createSeedScores() {
  const seed = [];
  // Deterministic Box-Muller-like distribution for reproducible baseline
  let s = 20261212;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = 0; i < 128; i++) {
    const u1 = Math.max(1e-6, rand());
    const u2 = rand();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const val = Math.max(46, Math.min(95, Number((72.4 + z * 8.4).toFixed(1))));
    seed.push(val);
  }
  return seed;
}

function loadStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const initial = {
      scores: createSeedScores(),
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.scores) || parsed.scores.length === 0) {
      throw new Error('Invalid scores store');
    }
    return parsed;
  } catch {
    const fallback = {
      scores: createSeedScores(),
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

function saveStore(store) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
}

// Standard normal CDF approximation (Abramowitz & Stegun)
function normalCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const prob =
    d *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - prob : prob;
}

function computeStatsFromScores(scores) {
  const n = scores.length;
  const mean = scores.reduce((acc, v) => acc + v, 0) / n;
  const variance = scores.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const stdDev = Math.max(4, Math.sqrt(variance));

  // 12 histogram buckets from 40 to 100 (step 5)
  const bins = Array.from({ length: 12 }, (_, i) => ({
    min: 40 + i * 5,
    max: 45 + i * 5,
    count: 0,
  }));
  for (const sc of scores) {
    const idx = Math.max(0, Math.min(11, Math.floor((sc - 40) / 5)));
    bins[idx].count += 1;
  }

  return {
    totalCount: n,
    mean: Number(mean.toFixed(1)),
    stdDev: Number(stdDev.toFixed(1)),
    histogram: bins,
  };
}

export function getGlobalStats() {
  const store = loadStore();
  return {
    ...computeStatsFromScores(store.scores),
    updatedAt: store.updatedAt,
  };
}

export function recordAnonymousScore(rawScore) {
  const score = Math.max(35, Math.min(99.5, Number(rawScore)));
  const store = loadStore();
  store.scores.push(Number(score.toFixed(1)));
  // Keep latest 5000 anonymous scores to bound file size
  if (store.scores.length > 5000) {
    store.scores = store.scores.slice(-5000);
  }
  store.updatedAt = new Date().toISOString();
  saveStore(store);

  const stats = computeStatsFromScores(store.scores);

  // 1) Golden-ratio statistical model (normal distribution around mean 72.4, sd 8.5)
  const modelZ = (score - 72.4) / 8.5;
  const modelPercentile = normalCdf(modelZ) * 100;
  const modelTopPercent = Math.max(0.5, Math.min(99.5, Number((100 - modelPercentile).toFixed(1))));

  // 2) Empirical percentile among anonymous participants
  const higherCount = store.scores.filter((v) => v > score).length;
  const empiricalTopPercent = Math.max(
    0.5,
    Math.min(99.5, Number((((higherCount + 0.5) / store.scores.length) * 100).toFixed(1))),
  );

  // Blended top percent (60% empirical + 40% statistical model)
  const topPercent = Math.max(
    0.5,
    Math.min(99.5, Number((empiricalTopPercent * 0.6 + modelTopPercent * 0.4).toFixed(1))),
  );

  const deltaFromMean = Number((score - stats.mean).toFixed(1));

  return {
    score: Number(score.toFixed(1)),
    topPercent,
    empiricalTopPercent,
    modelTopPercent,
    deltaFromMean,
    stats: {
      ...stats,
      updatedAt: store.updatedAt,
    },
  };
}
