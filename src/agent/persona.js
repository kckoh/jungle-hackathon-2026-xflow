// 매장 직원 페르소나. 프롬프트 본문은 persona.md 에 있어요 (md 를 고치면 바로 반영). 브랜드별 설정은 brands.js
// 가격 데이터는 하드코딩하지 않고 카탈로그(data/catalog.json 등)에서 매번 주입해요.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { aliasesFor } from './aliases.js';
import { getStaff } from './brands.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// 브랜드별 직원 이름·매장·소개·인스타 링크는 brands.js 에 있어요. PERSONA 는 기본(아더에러) 직원
export const PERSONA = getStaff('ader');

const KIND = { top: '상의', pants: '하의', shoes: '신발', cap: '모자', bag: '가방' };
const won = (n) => (typeof n === 'number' ? '₩' + n.toLocaleString('ko-KR') : '가격 정보 없음');
const cleanName = (n) => String(n || '').replace(/\s*Product\.?\s*\d+\s*$/i, '');

// 카탈로그 → 프롬프트에 넣을 가격표 (최대 limit개)
export function priceTable(catalog, limit = 40) {
  const list = (catalog?.products || []).slice(0, limit);
  if (!list.length) return '(지금 불러온 상품 데이터가 없음)';
  return list
    .map((p) => `- [${p.id}] ${aliasesFor(p).ko} = ${cleanName(p.name)} | ${KIND[p.type] || p.type || '-'} | ${p.priceLabel ? p.priceLabel + ' (약 ' + won(p.price) + ')' : won(p.price)} | 사이즈 ${p.sizes?.length ? p.sizes.join('/') : '상품 페이지에서 확인'}${typeof p.color === 'string' ? ' | ' + p.color : ''}`)
    .join('\n');
}

export function buildInstructions(catalog, p = PERSONA, file = path.join(HERE, 'persona.md')) {
  const tpl = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->\s*/g, '');
  const notes = String(p.notes || '').trim();
  const vars = {
    name: p.name,
    store: p.store,
    brand: catalog?.brand || p.store,
    count: String(catalog?.products?.length || 0),
    brand_notes: notes ? '브랜드 소개 (손님이 물어볼 때만):\n' + notes.split('\n').map((l) => '- ' + l.trim()).filter((l) => l.length > 2).join('\n') : '',
    price_table: priceTable(catalog),
  };
  return tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m)).replace(/\n{3,}/g, '\n\n').trim();
}
