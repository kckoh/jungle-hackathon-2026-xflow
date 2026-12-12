// 지금 열려 있는 브랜드 매장. 주소의 ?brand= 값으로 정하고, 브랜드를 바꾸면 그 매장으로 다시 엽니다.
const KEY = 'nova.brand';
const fromUrl = new URLSearchParams(location.search).get('brand');
let saved = null;
try { saved = localStorage.getItem(KEY); } catch { /* 저장 불가 */ }

export const brandId = fromUrl || saved || 'ader';
/** API 주소에 현재 브랜드를 붙임 */
export const withBrand = (path) => `${path}${path.includes('?') ? '&' : '?'}brand=${encodeURIComponent(brandId)}`;

export function switchBrand(id) {
  try { localStorage.setItem(KEY, id); } catch { /* 저장 불가 */ }
  const u = new URL(location.href);
  u.searchParams.set('brand', id);
  location.href = u.toString();
}

/** 입장 화면의 브랜드 선택 버튼. 누르면 해당 브랜드 매장으로 전환 */
export async function initBrandPicker(el) {
  const { brands } = await (await fetch('/api/brands')).json();
  el.replaceChildren(...brands.map((b) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = b.name; btn.title = `${b.label} 매장${b.count ? ` · 상품 ${b.count}개` : ''}`;
    btn.classList.toggle('on', b.id === brandId);
    btn.addEventListener('click', () => { if (b.id !== brandId) switchBrand(b.id); });
    return btn;
  }));
}
