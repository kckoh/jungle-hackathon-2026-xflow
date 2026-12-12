// ── 상품 관리: 사용자가 사이트에서 직접 고른 상품을 붙여넣어 진열 ─────────────
import { withBrand } from './brand.js';
import { priceText } from './products.js';
import { proxied } from './photoGarment.js';
const $ = (id) => document.getElementById(id);
const KIND_LABEL = { top: '상의', pants: '하의', shoes: '신발', cap: '모자', bag: '가방' };

async function fileToDataUrl(file, max = 1200) {
  if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)) {
    const { default: heic2any } = await import('heic2any');
    const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
    file = Array.isArray(out) ? out[0] : out;
  }
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}

async function refresh() {
  const c = await (await fetch(withBrand('/api/catalog'))).json();
  $('mgCount').textContent = `(${c.products.length})`;
  const list = $('mgList'); list.replaceChildren();
  if (!c.products.length) { const d = document.createElement('div'); d.className = 'empty'; d.textContent = '아직 없어요. 왼쪽에서 추가해 주세요.'; list.append(d); return; }
  for (const p of c.products) {
    const row = document.createElement('div'); row.className = 'item';
    const img = document.createElement('img'); img.src = proxied(p.image);
    const t = document.createElement('div'); t.className = 'sub';
    const b = document.createElement('b'); b.textContent = p.name;
    t.append(b, document.createTextNode(`${KIND_LABEL[p.type] || p.type} · ${priceText(p)}`));
    const del = document.createElement('button'); del.className = 'rm'; del.textContent = '삭제';
    del.onclick = async () => { await fetch(withBrand('/api/catalog/' + encodeURIComponent(p.id)), { method: 'DELETE' }); refresh(); };
    row.append(img, t, del); list.append(row);
  }
}

export function initManage() {
  $('openManage').addEventListener('click', () => { $('manage').classList.remove('hidden'); refresh(); });
  $('mgClose').addEventListener('click', () => $('manage').classList.add('hidden'));
  $('mgApply').addEventListener('click', () => location.reload());
  $('mgFileName').addEventListener('click', () => $('mgForm').imageFile.click());
  $('mgForm').imageFile.addEventListener('change', (e) => { const f = e.target.files[0]; $('mgFileName').textContent = f ? '✓ ' + f.name : '또는 이미지 파일 올리기'; });
  $('mgForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const msg = $('mgMsg'); msg.className = 'note'; msg.textContent = '추가 중…';
    const [type, style] = f.kind.value.split('|');
    const body = { name: f.name.value.trim(), price: f.price.value.trim(), link: f.link.value.trim(), type, style: style || undefined };
    try {
      if (f.imageFile.files[0]) body.imageData = await fileToDataUrl(f.imageFile.files[0]);
      else body.imageUrl = f.imageUrl.value.trim();
      const r = await fetch(withBrand('/api/catalog'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
      msg.textContent = `추가했어요: ${j.name}`; f.reset(); $('mgFileName').textContent = '또는 이미지 파일 올리기';
      refresh();
    } catch (err) { msg.className = 'note err'; msg.textContent = '실패: ' + (err.message || err); }
  });
}
