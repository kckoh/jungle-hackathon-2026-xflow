// 매장 직원 페르소나. 프롬프트 본문은 persona.md 에 있어요 (md 를 고치면 바로 반영).
// 가격 데이터는 하드코딩하지 않고 카탈로그(data/catalog.json 등)에서 매번 주입해요.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { aliasesFor } from './aliases.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const PERSONA = {
  name: '한서윤', // 가상의 직원 이름 (실존 인물 아님)
  store: 'NOVA DEPT.',
  greeting: '어서 오세요, NOVA DEPT.예요. 저는 직원 한서윤이에요. 찾는 옷이나 키·체형 알려주시면 골라드릴게요.',
};

// 브랜드 소개: 공식 사이트 브랜드 소개 페이지(adererror.com/kr/introduce, 2026-12-12 확인)에 있는 내용만 요약.
// 한 줄에 하나씩. 페이지에 없는 내용(창립연도 등)은 넣지 않아요. 비워 두면 카탈로그 데이터만 써요.
export const BRAND_NOTES = `
아더에러(ADER error)는 포스트 미니멀(Post-Minimal) 미학을 기반으로 뜻밖의 경험을 전달하는 글로벌 패션 브랜드다.
라인은 세 가지다: 브랜드의 비전을 보여주는 Main Collection, 브랜드 아카이브를 간결하게 재해석한 컨템포러리 라인 Significant, 핵심 소재와 실루엣을 중심으로 실용적인 시스템 웨어를 제안하는 Essence.
패션을 넘어 디자인, 아트, 공간을 아우르는 크리에이티브로 브랜드 세계관을 넓히고 있다.
공식 온라인 스토어는 한국, 글로벌, 일본 3개 지역에서 운영된다.
블루마크(Bluemark)는 가품 근절로 브랜드 가치와 소비자를 보호하는 정품 인증 캠페인이다.
운영사는 Five Space Co., Ltd.(서울 성동구)다.
`;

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
  const vars = {
    name: p.name,
    store: p.store,
    brand: catalog?.brand || p.store,
    count: String(catalog?.products?.length || 0),
    brand_notes: BRAND_NOTES.trim() ? '브랜드 소개 (손님이 물어볼 때만):\n' + BRAND_NOTES.trim().split('\n').map((l) => '- ' + l.trim()).filter((l) => l.length > 2).join('\n') : '',
    price_table: priceTable(catalog),
  };
  return tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m)).replace(/\n{3,}/g, '\n\n').trim();
}
