// 매장 직원과 대화하는 패널. 상단 바의 "직원에게 물어보기" 버튼이나 T 키로 열고 Esc 로 닫아요.
// 매장에 서 있는 직원 아바타 앞에서 E 키(또는 클릭)로도 열려요. 직원 성별(setGender)에 맞는 이름·인사말을 서버에서 받아요.
// 보낼 때 지금 장바구니({id,size,qty})와 보고 있는 상품 id 를 같이 보내요. 가격은 서버가 상품 목록으로 다시 계산해요.
// 답변은 textContent 로만 넣고(HTML 해석 안 함), 링크는 공식 인스타그램 주소만 따로 버튼으로 보여줘요.
import './staffChat.css';
import { withBrand } from './brand.js';

const SAFE_LINK = /^https:\/\/www\.instagram\.com\/[A-Za-z0-9_.]+\/?$/;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function sessionId() {
  const KEY = 'nova.staffSession';
  try {
    let id = localStorage.getItem(KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      const b = new Uint8Array(12); crypto.getRandomValues(b);
      id = 's' + [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch { return 's' + Math.random().toString(36).slice(2, 14).padEnd(12, '0'); }
}

/**
 * @param {object} o
 * @param {HTMLElement} o.nav       버튼을 넣을 상단 바 nav
 * @param {() => {cart: Array, viewing: string|null}} o.getContext  지금 장바구니·보고 있는 상품
 * @param {() => void} [o.onOpen]  열 때 (이동 키 상태 비우기 등)
 * @param {(actions: Array<{type: string, id: string, size: string|null, qty: number}>) => void} [o.onActions]  직원이 장바구니에 담았을 때
 */
export function initStaffChat({ nav, getContext, onOpen, onActions }) {
  const sid = sessionId();
  let info = null; // { name, greeting, enabled }
  let greeted = false;
  let sending = false;
  let gender = null; // 매장에 보이는 직원 아바타 성별 ('female'|'male'), 없으면 브랜드 기본 직원

  const btn = el('button', 'staff-btn', '직원에게 물어보기'); btn.type = 'button'; btn.title = '단축키 T';
  btn.append(el('kbd', '', 'T'));
  nav.prepend(btn);

  const panel = el('section', 'staff hidden'); panel.setAttribute('aria-label', '매장 직원과 대화');
  const head = el('header');
  const title = el('div', 'staff-title');
  const who = el('b', '', '매장 직원'); const sub = el('span', '', '궁금한 걸 물어보세요');
  title.append(who, sub);
  const close = el('button', 'staff-close', '닫기'); close.type = 'button';
  head.append(title, close);
  const log = el('div', 'staff-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');
  const form = el('form', 'staff-form');
  const input = el('input'); input.type = 'text'; input.maxLength = 500; input.placeholder = '예) 핑크 반팔티 얼마예요?'; input.autocomplete = 'off'; input.setAttribute('aria-label', '직원에게 할 말');
  const send = el('button', '', '보내기'); send.type = 'submit';
  form.append(input, send);
  panel.append(head, log, form);
  const hint = el('div', 'staff-hint'); hint.setAttribute('aria-hidden', 'true');
  document.body.append(panel, hint);

  function bubble(who, text, links = []) {
    const b = el('div', `msg ${who}`);
    b.append(el('p', '', text)); // textContent: 답변 속 HTML 은 글자 그대로 보임
    const safe = links.filter((l) => l && SAFE_LINK.test(String(l.url)));
    if (safe.length) {
      const row = el('div', 'msg-links');
      for (const l of safe) { const a = el('a', '', l.label || '공식 인스타그램'); a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.append(a); }
      b.append(row);
    }
    log.append(b); log.scrollTop = log.scrollHeight;
    return b;
  }

  async function loadInfo() {
    if (info) return info;
    const g = gender;
    let got;
    try { got = await (await fetch(withBrand('/api/agent' + (g ? `?gender=${g}` : '')))).json(); } catch { got = { name: '매장 직원', greeting: '어서 오세요. 궁금한 걸 물어보세요.', enabled: false }; }
    if (g !== gender) return loadInfo(); // 그 사이 직원이 바뀜
    info = got;
    who.textContent = info.name ? `직원 ${info.name}` : '매장 직원';
    sub.textContent = info.store || '궁금한 걸 물어보세요';
    return info;
  }

  async function open() {
    panel.classList.remove('hidden'); btn.classList.add('on');
    onOpen?.();
    input.focus();
    const i = await loadInfo();
    if (!greeted) {
      greeted = true;
      bubble('from', i.greeting || '어서 오세요.');
      if (i.enabled === false) bubble('sys', '지금은 직원 대화를 쓸 수 없어요. 서버에 OPENAI_API_KEY 가 필요해요.');
    }
  }
  function hide() { panel.classList.add('hidden'); btn.classList.remove('on'); input.blur(); }
  const isOpen = () => !panel.classList.contains('hidden');

  btn.addEventListener('click', () => (isOpen() ? hide() : open()));
  close.addEventListener('click', hide);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || sending) return;
    input.value = ''; sending = true; send.disabled = true;
    bubble('me', text);
    const wait = bubble('from wait', '…');
    try {
      const { cart = [], viewing = null } = getContext() || {};
      const r = await fetch(withBrand('/api/agent'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, sessionId: sid, staffGender: gender || undefined, cart: cart.map((c) => ({ id: c.id, size: c.size, qty: c.qty })), viewing }),
      });
      const j = await r.json().catch(() => ({}));
      wait.remove();
      if (!r.ok) bubble('sys', j.error || '잠시 후 다시 물어봐 주세요');
      else { bubble('from', j.reply || '…', j.links || []); if (Array.isArray(j.actions) && j.actions.length) onActions?.(j.actions); }
    } catch {
      wait.remove(); bubble('sys', '연결이 끊겼어요. 다시 보내 주세요');
    } finally {
      sending = false; send.disabled = false; input.focus();
    }
  });

  // T: 열기 (입력 중이 아닐 때) · Esc: 닫기. 입력창에서 친 키는 매장 이동으로 넘어가지 않게 막음
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); hide(); } });
  input.addEventListener('keyup', (e) => e.stopPropagation());
  addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
    if (e.code === 'KeyT' && !e.metaKey && !e.ctrlKey && !e.altKey && document.body.dataset.mode !== 'create') { e.preventDefault(); open(); }
    else if (e.code === 'Escape' && isOpen()) { e.stopImmediatePropagation(); hide(); }
  }, true);

  // 직원 아바타가 바뀌면(손님이 성별을 바꾸면) 대화도 새 직원으로 다시 시작
  async function setGender(g) {
    if (g === gender && info) return info;
    gender = g; info = null; greeted = false; log.replaceChildren();
    const i = await loadInfo();
    if (isOpen()) open();
    return i;
  }
  // 직원 앞에서 보이는 안내 (null 이면 숨김)
  let hinted = null;
  function setHint(name) { // 매 프레임 불려서 바뀔 때만 DOM 을 건드림
    const show = name && !isOpen() ? name : null; if (show === hinted) return; hinted = show;
    hint.classList.toggle('on', !!show);
    if (show) hint.replaceChildren(el('kbd', '', 'E'), el('span', '', `직원 ${show}에게 말 걸기`));
  }

  return { open, hide, isOpen, setGender, setHint };
}
