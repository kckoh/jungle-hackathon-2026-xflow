// 상품 목록(catalog.json)과 이미지 저장소.
// S3 호환 환경변수(Railway Bucket / Cloudflare R2 / AWS S3)가 설정되면 오브젝트 스토리지를 쓰고,
// 없으면 로컬 data/ 폴더를 사용합니다.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getConfig } from './config.js';

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
const encodeS3Path = (key) => key.split('/').map((seg) => encodeURIComponent(seg)).join('/');

function contentTypeFromName(name) {
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.svg')) return 'image/svg+xml';
  return 'image/jpeg';
}

function createS3Client({ endpoint, bucket, accessKeyId, secretAccessKey, region, prefix, urlStyle }) {
  const service = 's3';
  const base = new URL(endpoint);
  const fullKey = (key) => (prefix ? `${prefix}/${key}` : key);

  function buildUrl(objectKey) {
    const encodedKey = encodeS3Path(objectKey);
    if (urlStyle === 'virtual-host') {
      return new URL(`${base.protocol}//${bucket}.${base.host}/${encodedKey}`);
    }
    return new URL(`${endpoint}/${encodeURIComponent(bucket)}/${encodedKey}`);
  }

  async function request(method, key, body = null, extraHeaders = {}) {
    const url = buildUrl(fullKey(key));
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = body ? sha256(body) : EMPTY_SHA256;

    const canonicalHeaders =
      `host:${url.host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

    const canonicalRequest = [
      method,
      url.pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256(canonicalRequest),
    ].join('\n');

    const kDate = hmac('AWS4' + secretAccessKey, dateStamp);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, service);
    const kSigning = hmac(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    const headers = {
      ...extraHeaders,
      'x-amz-date': amzDate,
      'x-amz-content-sha256': payloadHash,
      Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    };

    return fetch(url, { method, headers, body });
  }

  return { request };
}

export function createStorage(env = process.env) {
  const cfg = getConfig(env);

  if (cfg.s3Partial) {
    console.warn(`[nova] S3/R2 환경변수가 일부 누락되어 로컬 저장소로 동작합니다. 누락: ${cfg.missingS3Vars.join(', ')}`);
  }

  if (cfg.s3Enabled) {
    const s3 = createS3Client(cfg.s3);
    let catalogCache = null; // { data, exists, t }
    const CATALOG_TTL_MS = 15_000;

    async function loadCatalog(force = false) {
      if (!force && catalogCache && Date.now() - catalogCache.t < CATALOG_TTL_MS) {
        return catalogCache;
      }
      const res = await s3.request('GET', 'catalog.json');
      if (res.status === 404) {
        catalogCache = { data: { products: [] }, exists: false, t: Date.now() };
        return catalogCache;
      }
      if (!res.ok) throw new Error(`S3 catalog.json 읽기 실패 (${res.status})`);
      const data = JSON.parse(await res.text());
      catalogCache = { data, exists: true, t: Date.now() };
      return catalogCache;
    }

    return {
      isRemote: true,
      mode: 's3',
      async hasCatalog() {
        return (await loadCatalog()).exists;
      },
      async readCatalog() {
        const { data } = await loadCatalog();
        return structuredClone(data);
      },
      async writeCatalog(data) {
        const body = Buffer.from(JSON.stringify(data, null, 2), 'utf8');
        const res = await s3.request('PUT', 'catalog.json', body, {
          'Content-Type': 'application/json; charset=utf-8',
        });
        if (!res.ok) throw new Error(`S3 catalog.json 저장 실패 (${res.status}): ${await res.text()}`);
        catalogCache = { data: structuredClone(data), exists: true, t: Date.now() };
      },
      async putImage(filename, buf, contentType) {
        const res = await s3.request('PUT', `images/${filename}`, buf, {
          'Content-Type': contentType || contentTypeFromName(filename),
        });
        if (!res.ok) throw new Error(`S3 이미지 저장 실패 (${res.status}): ${await res.text()}`);
      },
      async getImage(filename) {
        const res = await s3.request('GET', `images/${filename}`);
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`S3 이미지 읽기 실패 (${res.status})`);
        return {
          buf: Buffer.from(await res.arrayBuffer()),
          contentType: res.headers.get('content-type') || contentTypeFromName(filename),
        };
      },
      async deleteImage(filename) {
        const res = await s3.request('DELETE', `images/${filename}`);
        if (!res.ok && res.status !== 404) {
          throw new Error(`S3 이미지 삭제 실패 (${res.status})`);
        }
      },
    };
  }

  const catalogFile = path.join(cfg.dataDir, 'catalog.json');
  const imgDir = path.join(cfg.dataDir, 'images');

  return {
    isRemote: false,
    mode: 'local',
    async hasCatalog() {
      return fs.existsSync(catalogFile);
    },
    async readCatalog() {
      return fs.existsSync(catalogFile) ? JSON.parse(fs.readFileSync(catalogFile, 'utf8')) : { products: [] };
    },
    async writeCatalog(data) {
      fs.mkdirSync(cfg.dataDir, { recursive: true });
      fs.writeFileSync(catalogFile, JSON.stringify(data, null, 2));
    },
    async putImage(filename, buf) {
      fs.mkdirSync(imgDir, { recursive: true });
      fs.writeFileSync(path.join(imgDir, filename), buf);
    },
    async getImage(filename) {
      const f = path.join(imgDir, filename);
      if (!fs.existsSync(f)) return null;
      return { buf: fs.readFileSync(f), contentType: contentTypeFromName(filename) };
    },
    async deleteImage(filename) {
      const f = path.join(imgDir, filename);
      if (fs.existsSync(f)) fs.unlinkSync(f);
    },
  };
}
