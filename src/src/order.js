// ── 주문: 담은 상품의 공식 쇼핑몰 구매 페이지로 연결 ─────────────
// 쇼핑몰들은 "상품이 담긴 장바구니"를 여는 공개 주소를 주지 않는다. 그래서 상품 페이지를 하나씩 열고,
// 고른 사이즈·수량을 옆에 보여 준 뒤 마지막에 쇼핑몰 장바구니로 보낸다.
import './order.css';

// 장바구니가 따로 있는 쇼핑몰 (없으면 그 사이트 화면 안의 장바구니를 쓰도록 안내)
const CART_URL = { 'hatchingroom.com': 'https://hatchingroom.com/order/basket.html' };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
export const shopUrl = (p) => { try { const u = new URL(p.link); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
const openTab = (href) => window.open(href, '_blank', 'noopener,noreferrer');

/** rows: [{ p, size, qty }], onBack: 장바구니로, onDone: 주문을 마쳐 비우기 → 화면에 넣을 노드 목록. 첫 상품 페이지는 바로 연다 */
export function startOrder(rows, { onBack, onDone }) {
  const groups = new Map(), none = [];
  for (const r of rows) { const u = shopUrl(r.p); if (!u) { none.push(r); continue; } const h = u.hostname.replace(/^www\./, ''); groups.set(h, [...(groups.get(h) || []), { ...r, href: u.href }]); }
  const items = [...groups.values()].flat(), out = [];
  const back = el('button', 'link', '장바구니로 돌아가기'); back.onclick = onBack; out.push(back);
  if (!items.length) return [...out, el('p', 'empty', '쇼핑몰 링크가 있는 상품이 없어서 주문할 곳을 열 수 없어요.')];

  out.push(el('p', 'ord-lead', items.length > 1 ? '상품 페이지를 하나씩 열어 쇼핑몰 장바구니에 담아 주세요. 결제는 쇼핑몰에서 해요.' : '열린 쇼핑몰 페이지에서 아래 사이즈와 수량으로 주문해 주세요. 결제는 쇼핑몰에서 해요.'));
  for (const [host, list] of groups) {
    const box = el('section', 'ord'); box.append(el('h3', '', host));
    for (const it of list) {
      const row = el('div', 'ord-row'), t = el('div'), go = el('button', 'line', '열기');
      t.append(el('b', '', it.p.name), el('span', '', `${[it.p.colorName, `사이즈 ${it.size}`, `${it.qty}개`].filter(Boolean).join(' · ')}`));
      it.open = () => { openTab(it.href); row.classList.add('seen'); go.textContent = '다시 열기'; };
      go.setAttribute('aria-label', `${it.p.name} 상품 페이지 열기`); go.onclick = it.open; row.append(t, go); box.append(row);
    }
    if (list.length > 1 || CART_URL[host]) {
      if (CART_URL[host]) { const b = el('button', 'primary', '쇼핑몰 장바구니 열기'); b.onclick = () => openTab(CART_URL[host]); box.append(b); }
      else box.append(el('p', 'note', '다 담았으면 쇼핑몰 화면의 장바구니에서 한 번에 주문하세요.'));
    }
    out.push(box);
  }
  if (none.length) out.push(el('p', 'note', `쇼핑몰 링크가 없어 빠진 상품: ${none.map((r) => r.p.name).join(', ')}`));
  out.push(el('p', 'note', '가격, 재고, 사이즈 표기는 쇼핑몰과 다를 수 있어요.'));
  const done = el('button', 'link', '주문을 마쳤어요. 장바구니 비우기'); done.onclick = onDone; out.push(done);
  items[0].open();
  return out;
}
