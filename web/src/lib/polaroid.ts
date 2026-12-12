import { BREEDS, PERSONALITY_INFO, STAGE_LABELS } from './catEngine';
import type { CatState } from '../types/cat';

export function downloadCatPolaroid(cat: CatState) {
  const W = 720;
  const H = 880;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const breed = BREEDS[cat.breed];
  const stage = STAGE_LABELS[cat.stage];
  const pInfo = PERSONALITY_INFO[cat.personality];

  // Polaroid outer paper
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#EAD8C5';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, W - 24, H - 24);

  // Inner room photo frame
  const px = 48;
  const py = 48;
  const pw = W - 96;
  const ph = 560;

  const bg = ctx.createLinearGradient(0, py, 0, py + ph);
  bg.addColorStop(0, cat.isSleeping ? '#1E293B' : '#FFF4E2');
  bg.addColorStop(0.65, cat.isSleeping ? '#283548' : '#FFE7CC');
  bg.addColorStop(1, cat.isSleeping ? '#2A2438' : '#EBC6A0');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 24);
  ctx.fill();

  // Floor
  ctx.fillStyle = cat.isSleeping ? '#2A2438' : '#EBC6A0';
  ctx.fillRect(px, py + ph - 170, pw, 170);

  // Sun/Moon Window
  ctx.fillStyle = cat.isSleeping ? '#0F172A' : '#BAE6FD';
  ctx.strokeStyle = cat.isSleeping ? '#475569' : '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(px + 42, py + 42, 150, 150, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = cat.isSleeping ? '#FDE68A' : '#FCD34D';
  ctx.beginPath();
  ctx.arc(px + 148, py + 86, 22, 0, Math.PI * 2);
  ctx.fill();

  // Cute stylized cat centered in Polaroid
  const cx = W / 2;
  const cy = py + 365;

  // Shadow
  ctx.fillStyle = 'rgba(110, 78, 56, 0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 95, 110, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = breed.body;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 25, 92, 74, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly
  ctx.fillStyle = breed.belly;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 44, 54, 40, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.fillStyle = breed.body;
  ctx.beginPath();
  ctx.moveTo(cx - 75, cy - 65);
  ctx.lineTo(cx - 95, cy - 140);
  ctx.lineTo(cx - 25, cy - 102);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + 75, cy - 65);
  ctx.lineTo(cx + 95, cy - 140);
  ctx.lineTo(cx + 25, cy - 102);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.fillStyle = breed.body;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 55, 92, 76, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cheeks
  ctx.fillStyle = 'rgba(253, 164, 175, 0.7)';
  ctx.beginPath();
  ctx.ellipse(cx - 56, cy - 34, 15, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 56, cy - 34, 15, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Happy eyes ^ ^
  ctx.strokeStyle = '#3F2E26';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 52, cy - 50);
  ctx.quadraticCurveTo(cx - 36, cy - 72, cx - 20, cy - 50);
  ctx.moveTo(cx + 20, cy - 50);
  ctx.quadraticCurveTo(cx + 36, cy - 72, cx + 52, cy - 50);
  ctx.stroke();

  // Nose & Smile
  ctx.fillStyle = breed.nose;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 36);
  ctx.lineTo(cx + 8, cy - 36);
  ctx.lineTo(cx, cy - 26);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#3F2E26';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy - 18);
  ctx.quadraticCurveTo(cx - 8, cy - 8, cx, cy - 20);
  ctx.quadraticCurveTo(cx + 8, cy - 8, cx + 16, cy - 18);
  ctx.stroke();

  // Polaroid Caption Area
  ctx.fillStyle = '#4A3B32';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText(`${cat.name} (${breed.name})`, 56, 680);

  ctx.fillStyle = '#D97706';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(`Lv.${cat.level} ${stage.label} · ${pInfo.emoji} ${pInfo.label}`, 56, 728);

  ctx.fillStyle = '#8D7160';
  ctx.font = '600 22px ui-monospace, monospace';
  const dateStr = new Date().toLocaleDateString('ko-KR');
  ctx.fillText(
    `NYANG-ROOM POLAROID · ${dateStr} · 미니게임 최고 ${cat.minigameBestScore}점`,
    56,
    804,
  );

  const link = document.createElement('a');
  link.download = `nyang-${cat.name}-lv${cat.level}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
