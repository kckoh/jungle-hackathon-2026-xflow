// 매장 직원 대화 API
//   GET  /api/agent?brand=ader&gender=male → 직원 이름·인사말 (패널 처음 열 때)
//   POST /api/agent?brand=ader          { message, sessionId, staffGender, cart:[{id,size,qty}], viewing } → { reply, links, actions }
// - actions: 직원이 도구로 한 일 [{ type:'add_to_cart', id, size, qty }]. 브라우저가 실제 장바구니에 반영해요
// - staffGender: 매장에 보이는 직원 아바타 성별('female'|'male'). 이름·인사말이 그 성별 직원으로 바뀌어요
// - 손님(브라우저 세션)마다 에이전트를 하나씩 둬서 대화가 섞이지 않아요 (브랜드+직원 성별+세션 키, 30분 TTL, 최대 200개)
// - 가격·합계는 브라우저 값을 쓰지 않고 카탈로그로 다시 계산해요 (agent/tools.js 의 get_cart)
// - 세션당 분당 20회, IP당 분당 60회 제한
import { createStaffAgent } from '../agent/agent.js';
import { getStaff, linksFor } from '../agent/brands.js';

const MAX_MESSAGE = 500;
const SESSION_TTL = 30 * 60 * 1000;
const MAX_SESSIONS = 200;
const CATALOG_TTL = 60 * 1000;
const LIMITS = { session: 20, ip: 60 }; // 1분당
const SESSION_ID = /^[A-Za-z0-9_-]{8,64}$/;

const sessions = new Map(); // `${brand}:${gender}:${sessionId}` → { agent, t, busy }
const catalogs = new Map(); // brand → { data, t }
const hits = new Map(); // key → [timestamps]

function limited(key, max) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 60_000)) hits.delete(k);
  return list.length > max;
}

function sweep() {
  const now = Date.now();
  for (const [k, s] of sessions) if (now - s.t > SESSION_TTL) sessions.delete(k);
  // 너무 많으면 가장 오래 안 쓴 것부터 정리
  while (sessions.size > MAX_SESSIONS) {
    let oldest = null;
    for (const [k, s] of sessions) if (!oldest || s.t < oldest[1].t) oldest = [k, s];
    sessions.delete(oldest[0]);
  }
}

async function catalogFor(storage, brand) {
  const hit = catalogs.get(brand.id);
  if (hit && Date.now() - hit.t < CATALOG_TTL) return hit.data;
  const j = await storage.readCatalog(brand.catalogFile);
  const data = { brand: j.brand || brand.name, source: brand.catalogFile, products: j.products || [] };
  catalogs.set(brand.id, { data, t: Date.now() });
  return data;
}

const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'local';

export async function handleAgent(req, res, { env, brand, storage, readJson, sendJson }) {
  if (req.method === 'GET') {
    const staff = getStaff(brand.id, new URL(req.url, 'http://x').searchParams.get('gender'));
    return sendJson(res, 200, { brand: brand.id, gender: staff.gender, name: staff.name, store: staff.store, greeting: staff.greeting, enabled: !!env.OPENAI_API_KEY });
  }
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'method not allowed' });
  if (!env.OPENAI_API_KEY) return sendJson(res, 501, { error: '직원 대화를 쓰려면 서버 .env 에 OPENAI_API_KEY 가 필요해요' });

  let body;
  try { body = await readJson(req, 64 * 1024); } catch (e) { if (e instanceof SyntaxError) return sendJson(res, 400, { error: '요청 형식이 올바르지 않아요' }); throw e; }
  const message = String(body?.message ?? '').trim();
  const sessionId = String(body?.sessionId ?? '');
  if (!message) return sendJson(res, 400, { error: '메시지를 입력해 주세요' });
  if (message.length > MAX_MESSAGE) return sendJson(res, 400, { error: `메시지는 ${MAX_MESSAGE}자까지 보낼 수 있어요` });
  if (!SESSION_ID.test(sessionId)) return sendJson(res, 400, { error: 'sessionId 가 올바르지 않아요' });
  if (limited('ip:' + clientIp(req), LIMITS.ip) || limited('s:' + sessionId, LIMITS.session)) {
    return sendJson(res, 429, { error: '말씀이 너무 빨라요. 잠시 후 다시 물어봐 주세요' });
  }

  const staff = getStaff(brand.id, body?.staffGender);
  sweep();
  const key = `${brand.id}:${staff.gender}:${sessionId}`;
  let s = sessions.get(key);
  if (!s) {
    const catalog = await catalogFor(storage, brand);
    s = { agent: createStaffAgent({ apiKey: env.OPENAI_API_KEY, model: env.OPENAI_AGENT_MODEL || undefined, catalog, brand: brand.id, staff }), t: Date.now(), busy: false };
    sessions.set(key, s);
  }
  if (s.busy) return sendJson(res, 429, { error: '앞 질문에 답하는 중이에요. 잠시만요' });
  s.busy = true;
  s.t = Date.now();
  try {
    const cart = Array.isArray(body.cart) ? body.cart.slice(0, 50) : [];
    const viewing = typeof body.viewing === 'string' && body.viewing.length <= 64 ? body.viewing : null;
    const reply = await s.agent.say(message, { cart, viewing });
    return sendJson(res, 200, { reply, links: linksFor(reply, staff), actions: s.agent.takeActions() });
  } catch (e) {
    console.error('[agent]', e.status || '', e.message);
    return sendJson(res, 502, { error: '직원이 잠깐 자리를 비웠어요. 다시 한 번 말씀해 주세요' });
  } finally {
    s.busy = false;
  }
}
