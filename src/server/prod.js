// 프로덕션 서버: dist/ 정적 파일 + /api/* 동시 서빙 (Railway / Docker 배포용)
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createApiHandler } from './api.js';
import { DIST_DIR, getConfig, loadDotEnv } from './config.js';

loadDotEnv();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.md': 'text/markdown; charset=utf-8',
};

function serveFile(req, res, filePath, cacheControl) {
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  res.setHeader('Content-Length', stat.size);
  res.setHeader('Cache-Control', cacheControl);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}

const cfg = getConfig(process.env);
const handleApi = createApiHandler(process.env);
const indexHtml = path.join(DIST_DIR, 'index.html');

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    const distReady = fs.existsSync(indexHtml);
    res.statusCode = distReady ? 200 : 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: distReady, storage: cfg.s3Enabled ? 's3' : 'local', dist: distReady }));
    return;
  }

  if (urlPath.startsWith('/api/')) {
    handleApi(req, res, () => {
      res.statusCode = 404;
      res.end('Not found');
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end('Method not allowed');
    return;
  }

  if (!fs.existsSync(indexHtml)) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('dist/ 폴더가 없습니다. 먼저 npm run build 를 실행하세요.');
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    res.statusCode = 400;
    res.end('Bad request');
    return;
  }

  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const full = path.resolve(DIST_DIR, rel);
  if (!full.startsWith(DIST_DIR + path.sep) && full !== DIST_DIR) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(full) && fs.statSync(full).isFile()) {
    const isImmutable = rel.startsWith('assets/') || rel.startsWith('avatars/');
    serveFile(req, res, full, isImmutable ? 'public, max-age=31536000, immutable' : 'no-cache');
    return;
  }

  serveFile(req, res, indexHtml, 'no-cache');
});

server.listen(cfg.port, cfg.host, () => {
  console.log(
    `[nova] ready on http://${cfg.host}:${cfg.port} ` +
    `(storage=${cfg.s3Enabled ? 's3' : 'local'}, openai=${cfg.openaiEnabled}, dist=${fs.existsSync(indexHtml)})`
  );
});

function shutdown(signal) {
  console.log(`[nova] ${signal} received, shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
