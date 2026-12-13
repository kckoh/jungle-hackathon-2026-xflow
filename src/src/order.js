// ── 주문: 담은 상품의 공식 쇼핑몰 구매 페이지로 연결 ─────────────
// 쇼핑몰들은 "상품이 담긴 장바구니"를 여는 공개 주소를 주지 않는다. 그래서 담은 상품의 페이지를 한꺼번에 새 탭으로 열고,
// 고른 사이즈·수량을 옆에 보여 준 뒤 마지막에 쇼핑몰 장바구니로 보낸다.
// 브라우저는 클릭 한 번에 새 탭을 하나만 허용하는 경우가 많아서, 막힌 탭이 있으면 알려 주고 다시 열 수 있게 한다.
import './order.css';

// 장바구니가 따로 있는 쇼핑몰 (없으면 그 사이트 화면 안의 장바구니를 쓰도록 안내)
const CART_URL = { 'hatchingroom.com': 'https://hatchingroom.com/order/basket.html' };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
export const shopUrl = (p) => { try { const u = new URL(p.link); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; } };
// 새 탭 열기. 팝업 차단에 막히면 false (빈 탭을 먼저 열어 원래 창과의 연결을 끊은 뒤 이동)
const openTab = (href) => { let w = null; try { w = window.open('', '_blank'); } catch { /* 차단 */ } if (!w) return false; try { w.opener = null; w.location.replace(href); } catch { try { w.close(); } catch { /* 닫기 실패 */ } return false; } return true; };

/** rows: [{ p, size, qty }], onBack: 장바구니로, onDone: 주문을 마쳐 비우기 → 화면에 넣을 노드 목록. 담은 상품 페이지를 모두 바로 연다 */
export function startOrder(rows, { onBack, onDone }) {
  const groups = new Map(), none = [];
  for (const r of rows) { const u = shopUrl(r.p); if (!u) { none.push(r); continue; } const h = u.hostname.replace(/^www\./, ''); groups.set(h, [...(groups.get(h) || []), { ...r, href: u.href }]); }
  const items = [...groups.values()].flat(), out = [];
  const back = el('button', 'link', '장바구니로 돌아가기'); back.onclick = onBack; out.push(back);
  if (!items.length) return [...out, el('p', 'empty', '쇼핑몰 링크가 있는 상품이 없어서 주문할 곳을 열 수 없어요.')];

  out.push(el('p', 'ord-lead', items.length > 1 ? `담은 상품 ${items.length}개의 페이지를 새 탭으로 열어요. 탭마다 아래 사이즈와 수량으로 쇼핑몰 장바구니에 담아 주세요. 결제는 쇼핑몰에서 해요.` : '열린 쇼핑몰 페이지에서 아래 사이즈와 수량으로 주문해 주세요. 결제는 쇼핑몰에서 해요.'));
  const warn = el('div', 'ord-warn hidden'); warn.setAttribute('role', 'status'); out.push(warn);
  for (const [host, list] of groups) {
    const box = el('section', 'ord'); box.append(el('h3', '', host));
    for (const it of list) {
      const row = el('div', 'ord-row'), t = el('div'), go = el('button', 'line', '열기');
      t.append(el('b', '', it.p.name), el('span', '', `${[it.p.colorName, `사이즈 ${it.size}`, `${it.qty}개`].filter(Boolean).join(' · ')}`));
      it.paint = () => { row.classList.toggle('seen', !!it.seen); go.textContent = it.seen ? '다시 열기' : '열기'; };
      it.open = () => { if (openTab(it.href)) it.seen = true; it.paint(); };
      go.setAttribute('aria-label', `${it.p.name} 상품 페이지 열기`); go.onclick = () => { it.open(); report(); }; row.append(t, go); box.append(row);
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
  // 같은 페이지(사이즈만 다른 같은 상품)는 한 번만 연다
  const openAll = (list) => { const seen = new Set(); for (const it of list) { if (seen.has(it.href)) { it.seen = list.some((o) => o.seen && o.href === it.href); it.paint(); continue; } seen.add(it.href); it.open(); } report(); };
  function report() {
    const left = items.filter((it) => !it.seen && !items.some((o) => o !== it && o.seen && o.href === it.href));
    warn.classList.toggle('hidden', !left.length); if (!left.length) { warn.replaceChildren(); return; }
    const again = el('button', 'primary', `다음 상품 열기 (${left.length}개 남음)`); again.onclick = () => openAll(left);
    warn.replaceChildren(el('p', '', `브라우저가 한 번에 새 탭을 하나만 허용해서 ${left.length}개가 아직 안 열렸어요. 아래 버튼을 누를 때마다 하나씩 더 열려요. 한 번에 모두 열려면 주소창의 팝업 차단 표시에서 이 사이트의 팝업을 허용해 주세요.`), again);
  }
  openAll(items);
  return out;
}
