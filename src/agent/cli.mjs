#!/usr/bin/env node
// 터미널에서 직원과 대화: node agent/cli.mjs   (종료: exit, 기록 초기화: /reset, 도구 호출 보기: DEBUG=1)
// 매장 고르기: BRAND=hatchingroom npm run agent  (기본 ader, 상품 목록은 data/ 의 브랜드별 catalog 파일)
// 장바구니 테스트: /상품 (id 목록), /담기 <id> [사이즈] [수량], /장바구니, /비우기 · 보고 있는 상품: /보기 <id> (/보기 만 쓰면 해제)
import readline from 'readline/promises';
import { stdin, stdout } from 'process';
import { loadDotEnv } from '../server/config.js';
loadDotEnv();
const { createStaffAgent } = await import('./agent.js');
const { cartSummary } = await import('./tools.js');
const { aliasesFor } = await import('./aliases.js');
const { loadCatalog } = await import('./tools.js');
const { getStaff, linksFor } = await import('./brands.js');
const { getBrand } = await import('../server/brands.js');
const path = await import('path');

const brand = getBrand(process.env.BRAND);
const catalog = process.env.AGENT_CATALOG ? loadCatalog() : loadCatalog(path.join(process.cwd(), 'data', brand.catalogFile));
const agent = createStaffAgent({ brand: brand.id, gender: process.env.STAFF_GENDER, catalog });
const staff = agent.persona;
console.log(`[${brand.name} · 모델 ${agent.model} · 상품 ${agent.catalog.products.length}개 · ${agent.catalog.source}]`);
console.log(`${agent.persona.name}: ${agent.persona.greeting}`);
const rl = readline.createInterface({ input: stdin, output: stdout });
while (true) {
  const q = (await rl.question('나: ')).trim();
  if (!q) continue;
  if (q === 'exit' || q === 'quit') break;
  if (q === '/reset') { agent.reset(); console.log('(대화 기록을 지웠어요)'); continue; }
  if (q === '/상품') { for (const p of agent.catalog.products) console.log(`  ${p.id}  ${aliasesFor(p).ko} · ${p.name}  ₩${p.price?.toLocaleString('ko-KR')}`); continue; }
  if (q.startsWith('/담기')) {
    const [, id, size, qty] = q.split(/\s+/);
    if (!agent.catalog.products.some((p) => p.id === id)) { console.log('(그 id는 목록에 없어요. /상품 으로 확인)'); continue; }
    agent.setCart([...agent.getCart(), { id, size: size || null, qty: Number(qty) || 1 }]);
    console.log(`(담았어요: ${id}${size ? ' ' + size : ''}${qty ? ' ×' + qty : ''} · ${agent.getCart().length}종류)`); continue;
  }
  if (q === '/장바구니') { console.log(JSON.stringify(cartSummary(agent.catalog, agent.getCart()), null, 2)); continue; }
  if (q.startsWith('/보기')) {
    const id = q.split(/\s+/)[1] || null;
    if (id && !agent.catalog.products.some((p) => p.id === id)) { console.log('(그 id는 목록에 없어요. /상품 으로 확인)'); continue; }
    agent.setViewing(id); console.log(id ? `(지금 ${id} 앞에 서 있어요)` : '(보고 있는 상품 해제)'); continue;
  }
  if (q === '/비우기') { agent.setCart([]); console.log('(장바구니를 비웠어요)'); continue; }
  try {
    const a = await agent.say(q, { onTool: process.env.DEBUG ? (n, args, out) => console.log(`  [도구] ${n} ${args} → ${JSON.stringify(out).slice(0, 200)}`) : undefined });
    console.log(`${agent.persona.name}: ${a}`);
    for (const l of linksFor(a, staff)) console.log(`  -> ${l.label}: ${l.url}`);
  } catch (e) {
    console.log(`(오류: ${e.status || ''} ${e.message})`);
  }
}
rl.close();
