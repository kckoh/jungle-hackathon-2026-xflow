import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const PORT = 4099;
const baseUrl = `http://127.0.0.1:${PORT}`;

const child = spawn('node', ['server/src/index.js'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForHealth(retries = 25) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      // wait and retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server did not become healthy in time');
}

try {
  const health = await waitForHealth();
  assert.equal(health.ok, true);
  console.log('✓ GET /api/health:', health);

  const statsRes = await fetch(`${baseUrl}/api/stats`);
  assert.equal(statsRes.status, 200);
  const stats = await statsRes.json();
  assert.ok(stats.totalCount >= 128);
  assert.equal(stats.histogram.length, 12);
  console.log('✓ GET /api/stats:', { totalCount: stats.totalCount, mean: stats.mean, stdDev: stats.stdDev });

  const analyzeRes = await fetch(`${baseUrl}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      totalScore: 84.6,
      metrics: {
        symmetry: 88.2,
        thirds: 82.5,
        goldenRatio: 85.1,
        eyeSpacing: 84.0,
        lowerFace: 81.9,
      },
    }),
  });
  assert.equal(analyzeRes.status, 200);
  const analysis = await analyzeRes.json();
  assert.equal(analysis.tier, 'A');
  assert.ok(analysis.topPercent > 0 && analysis.topPercent < 50);
  assert.ok(typeof analysis.report.headline === 'string' && analysis.report.headline.length > 5);
  assert.equal(analysis.report.charmPoints.length, 3);
  console.log('✓ POST /api/analyze:', {
    tier: analysis.tier,
    totalScore: analysis.totalScore,
    topPercent: analysis.topPercent,
    reportSource: analysis.report.source,
    headline: analysis.report.headline,
  });

  console.log('ALL API CHECKS PASSED');
} finally {
  child.kill('SIGTERM');
}
