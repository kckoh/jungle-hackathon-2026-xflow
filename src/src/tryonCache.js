// ── AI 피팅 결과 보관: 같은 사진 + 같은 상품이면 다시 만들지 않고 저장해 둔 결과를 보여 준다 ─────────────
// 결과에는 사용자 모습이 담기므로 서버가 아니라 이 브라우저(IndexedDB)에만 둔다.
const DB = 'nova-tryon', STORE = 'results', MAX = 40;
const memory = new Map(), metas = new Map(); // IndexedDB 를 못 쓰는 환경(사생활 보호 모드 등)에서는 탭이 열려 있는 동안만 기억

// 긴 문자열(사진 dataURL)을 짧은 열쇠로 (cyrb53 두 번 + 길이)
function hash(str) {
  const run = (seed) => { let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (b >>> 0).toString(36) + (a >>> 0).toString(36); };
  return `${run(1)}${run(2)}-${str.length}`;
}
/** 사진과 상품이 같으면 같은 열쇠 */
export const tryonKey = ({ personImage, garmentUrl, garmentImage, type }) => `${hash(personImage)}|${garmentUrl || hash(garmentImage || '')}|${type}`;

let dbp = null;
const db = () => (dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'key' }).createIndex('t', 't');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
const done = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const store = async (mode) => (await db()).transaction(STORE, mode).objectStore(STORE);

export async function getTryon(key) {
  if (memory.has(key)) return memory.get(key);
  try { return (await done((await store('readonly')).get(key)))?.image || null; } catch { return null; }
}
export async function putTryon(key, image, meta = null) {
  memory.set(key, image); if (meta) metas.set(key, { key, image, t: Date.now(), ...meta }); if (memory.size > MAX) memory.delete(memory.keys().next().value);
  try {
    const s = await store('readwrite'); s.put({ key, image, t: Date.now(), ...(meta || {}) });
    const old = await done(s.index('t').getAllKeys()); for (const k of old.slice(0, Math.max(0, old.length - MAX))) s.delete(k); // 오래된 것부터 정리
  } catch { /* 저장 불가: 메모리에만 */ }
}
export async function clearTryons() { memory.clear(); metas.clear(); try { await done((await store('readwrite')).clear()); } catch { /* 없음 */ } }

/** 겹쳐 입히기 기록(입힌 옷 목록이 있는 결과)을 최신순으로 */
export async function listTryons() {
  let rows = [];
  try { rows = await done((await store('readonly')).getAll()); } catch { /* 저장 불가 */ }
  const all = new Map([...rows, ...metas.values()].filter((r) => r.applied).map((r) => [r.key, r]));
  return [...all.values()].sort((a, b) => b.t - a.t);
}
export async function deleteTryon(key) { memory.delete(key); metas.delete(key); try { (await store('readwrite')).delete(key); } catch { /* 없음 */ } }
