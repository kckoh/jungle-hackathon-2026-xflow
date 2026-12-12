import { CAT_MAP, CITY_MAP, WORLD_CATS } from '../data/worldData';
import type { WorldGameState } from '../types/world';

export function downloadWorldPostcard(state: WorldGameState) {
  const city = CITY_MAP[state.currentCityId];
  const W = 1080;
  const H = 740;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Vintage Postcard Paper
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#E8D2BC';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  // Scenic Photo Area
  const px = 48;
  const py = 48;
  const pw = W - 96;
  const ph = 460;

  const grad = ctx.createLinearGradient(0, py, 0, py + ph);
  grad.addColorStop(0, city.skyGradient[0]);
  grad.addColorStop(0.6, city.skyGradient[1]);
  grad.addColorStop(1, city.skyGradient[2]);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 24);
  ctx.fill();

  // Floor strip inside postcard
  ctx.fillStyle = '#EBC6A0';
  ctx.fillRect(px, py + ph - 120, pw, 120);

  // Draw boarded cats in a cute group row
  const cats = state.activeCamperCatIds
    .map((id) => CAT_MAP[id])
    .filter(Boolean)
    .slice(0, 6);

  const spacing = pw / (cats.length + 1);
  cats.forEach((cat, i) => {
    const cx = px + spacing * (i + 1);
    const cy = py + ph - 105;

    ctx.fillStyle = cat.bodyColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 28, 36, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy - 18);
    ctx.lineTo(cx - 34, cy - 48);
    ctx.lineTo(cx - 8, cy - 34);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 28, cy - 18);
    ctx.lineTo(cx + 34, cy - 48);
    ctx.lineTo(cx + 8, cy - 34);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.beginPath();
    ctx.ellipse(cx, cy - 12, 34, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Happy eyes
    ctx.strokeStyle = '#3F2E26';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 12);
    ctx.quadraticCurveTo(cx - 12, cy - 22, cx - 6, cy - 12);
    ctx.moveTo(cx + 6, cy - 12);
    ctx.quadraticCurveTo(cx + 12, cy - 22, cx + 18, cy - 12);
    ctx.stroke();

    // Name pill
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.roundRect(cx - 34, cy + 56, 68, 22, 10);
    ctx.fill();
    ctx.fillStyle = '#433329';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cat.name, cx, cy + 72);
  });

  ctx.textAlign = 'left';

  // Postage Stamp Badge (top-right of photo)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.roundRect(W - 245, 72, 175, 86, 14);
  ctx.fill();
  ctx.strokeStyle = city.accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#433329';
  ctx.font = '900 22px ui-monospace, monospace';
  ctx.fillText(`POSTCARD`, W - 224, 108);
  ctx.fillStyle = city.accentColor;
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText(`${city.flag} ${city.name}`, W - 224, 138);

  // Caption Footer
  ctx.fillStyle = '#433329';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(`GREETINGS FROM ${city.name.toUpperCase()}!`, 56, 582);

  ctx.fillStyle = '#7C5F4E';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(city.subtitle, 56, 622);

  ctx.fillStyle = '#B45309';
  ctx.font = '800 21px ui-monospace, monospace';
  const dateStr = new Date().toLocaleDateString('ko-KR');
  ctx.fillText(
    `NYANG-WORLD · 도감 ${state.collectedCatIds.length}/${WORLD_CATS.length} · ${state.unlockedCities.length}개국 여행 중 · ${dateStr}`,
    56,
    674,
  );

  const link = document.createElement('a');
  link.download = `nyang-world-postcard-${city.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
