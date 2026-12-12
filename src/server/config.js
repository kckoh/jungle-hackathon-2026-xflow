// 서버 공통 경로·환경변수 로더 (CWD 에 무관하게 동작)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIST_DIR = path.join(APP_ROOT, 'dist');

// 로컬 실행 시 .env 로드 (이미 설정된 환경변수는 덮어쓰지 않음)
export function loadDotEnv(file = path.join(APP_ROOT, '.env')) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

export function getConfig(env = process.env) {
  const endpoint =
    env.S3_ENDPOINT ||
    env.R2_ENDPOINT ||
    (env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : '');
  const bucket = env.S3_BUCKET || env.R2_BUCKET || '';
  const accessKeyId = env.S3_ACCESS_KEY_ID || env.R2_ACCESS_KEY_ID || '';
  const secretAccessKey = env.S3_SECRET_ACCESS_KEY || env.R2_SECRET_ACCESS_KEY || '';
  const region = env.S3_REGION || env.R2_REGION || 'auto';
  const prefix = (env.S3_PREFIX || env.R2_PREFIX || '').replace(/^\/+|\/+$/g, '');

  const required = {
    S3_ENDPOINT: !!endpoint,
    S3_BUCKET: !!bucket,
    S3_ACCESS_KEY_ID: !!accessKeyId,
    S3_SECRET_ACCESS_KEY: !!secretAccessKey,
  };
  const vals = Object.values(required);
  const s3Enabled = vals.every(Boolean);
  const s3Partial = vals.some(Boolean) && !s3Enabled;

  // URL 스타일: 명시된 값이 없으면 R2/로컬은 path, Railway Bucket(t3.storageapi.dev) 등은 virtual-host
  let urlStyle = (env.S3_URL_STYLE || '').toLowerCase();
  if (urlStyle !== 'path' && urlStyle !== 'virtual-host') {
    const isPathDefault = !endpoint || /r2\.cloudflarestorage\.com|localhost|127\.0\.0\.1/.test(endpoint);
    urlStyle = isPathDefault ? 'path' : 'virtual-host';
  }

  return {
    port: Number(env.PORT || 3000),
    host: env.HOST || '0.0.0.0',
    catalogMode: env.CATALOG || 'supreme-site',
    autoFetch: env.AUTO_FETCH !== '0',
    openaiEnabled: !!env.OPENAI_API_KEY,
    naverEnabled: !!(env.NAVER_CLIENT_ID && env.NAVER_CLIENT_SECRET),
    s3Enabled,
    s3Partial,
    missingS3Vars: s3Partial ? Object.keys(required).filter((k) => !required[k]) : [],
    s3: { endpoint: endpoint.replace(/\/+$/, ''), bucket, accessKeyId, secretAccessKey, region, prefix, urlStyle },
    dataDir: path.resolve(APP_ROOT, env.DATA_DIR || 'data'),
  };
}
