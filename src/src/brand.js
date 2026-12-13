// 지금 열려 있는 브랜드 매장. 주소의 ?brand= 값으로 정하고, 브랜드를 바꾸면 그 매장으로 다시 엽니다.
const KEY = 'nova.brand';
const fromUrl = new URLSearchParams(location.search).get('brand');
let saved = null;
try { saved = localStorage.getItem(KEY); } catch { /* 저장 불가 */ }

export const brandId = fromUrl || saved || 'ader';
/** API 주소에 현재 브랜드를 붙임 */
export const withBrand = (path) => `${path}${path.includes('?') ? '&' : '?'}brand=${encodeURIComponent(brandId)}`;

const ARRIVE = 'nova.arrive';
/** 매장 안에서 다른 매장으로 건너온 것인지 (한 번 읽으면 지워짐). 그럴 땐 아바타 화면을 건너뛰고 바로 매장으로 */
export const arriving = (() => { try { const v = sessionStorage.getItem(ARRIVE) === '1'; sessionStorage.removeItem(ARRIVE); return v; } catch { return false; } })();
let list = null;
/** 브랜드 목록 (한 번만 받아 옴) */
export const loadBrands = () => (list ||= fetch('/api/brands').then((r) => r.json()).then((j) => j.brands).catch((e) => { list = null; throw e; }));

export function switchBrand(id, direct = false) {
  try { localStorage.setItem(KEY, id); if (direct) sessionStorage.setItem(ARRIVE, '1'); } catch { /* 저장 불가 */ }
  const u = new URL(location.href);
  u.searchParams.set('brand', id);
  location.href = u.toString();
}

/** 입장 화면의 브랜드 선택 버튼. 누르면 해당 브랜드 매장으로 전환 */
export async function initBrandPicker(el, direct = false) {
  const brands = await loadBrands();
  el.replaceChildren(...brands.map((b) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = b.name; btn.title = `${b.label} 매장${b.count ? ` · 상품 ${b.count}개` : ''}`;
    btn.classList.toggle('on', b.id === brandId);
    btn.addEventListener('click', () => { if (b.id !== brandId) switchBrand(b.id, direct); });
    return btn;
  }));
}
