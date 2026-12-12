import type { AnalysisResult } from '../types/analysis';

const METRIC_LABELS: { key: keyof AnalysisResult['metrics']; label: string }[] = [
  { key: 'symmetry', label: '좌우 대칭도' },
  { key: 'thirds', label: '삼정 비율 (1:1:1)' },
  { key: 'goldenRatio', label: '황금비율 (1:1.618)' },
  { key: 'eyeSpacing', label: '눈 간격 조화' },
  { key: 'lowerFace', label: '하관·입매 균형' },
];

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
) {
  const words = text.split(' ');
  let line = '';
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineCount * lineHeight);
      line = words[i];
      lineCount += 1;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, y + lineCount * lineHeight);
  }
}

export async function downloadShareCard(result: AnalysisResult): Promise<void> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#050811');
  bg.addColorStop(0.5, '#0b1326');
  bg.addColorStop(1, '#050811');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Outer neon frame
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('FACE-PHI // BIOMETRIC GOLDEN RATIO LAB', 72, 98);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(result.report.vibeTag, 72, 134);

  // Annotated face image
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = result.annotatedImageUrl;
  });

  const imgX = 72;
  const imgY = 170;
  const imgW = 460;
  const imgH = 460;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(imgX, imgY, imgW, imgH, 24);
  ctx.clip();

  if (img.naturalWidth > 0) {
    const scale = Math.max(imgW / img.naturalWidth, imgH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(imgX, imgY, imgW, imgH, 24);
  ctx.stroke();

  // Right-side Hero Score Card
  const rx = 568;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(rx, imgY, 440, imgH, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('BIOMETRIC TIER', rx + 36, imgY + 62);

  const tierColors: Record<string, string> = {
    S: '#facc15',
    A: '#22d3ee',
    B: '#34d399',
    C: '#a78bfa',
  };
  ctx.fillStyle = tierColors[result.tier] || '#22d3ee';
  ctx.font = '900 132px system-ui, sans-serif';
  ctx.fillText(`${result.tier}`, rx + 36, imgY + 196);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 68px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`${result.totalScore.toFixed(1)}`, rx + 150, imgY + 188);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText('/ 100', rx + 324, imgY + 188);

  // Top Percent pill
  ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
  ctx.beginPath();
  ctx.roundRect(rx + 36, imgY + 236, 368, 64, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`상위 ${result.topPercent}%`, rx + 62, imgY + 279);

  const deltaSign = result.deltaFromMean >= 0 ? '+' : '';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(`평균 대비 ${deltaSign}${result.deltaFromMean}점`, rx + 216, imgY + 278);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 22px system-ui, sans-serif';
  const kRankText = result.funProfile
    ? `한국인 100명 중 ${result.funProfile.koreanRankOutOf100}등 · 재물운 ${result.funProfile.fortune.wealthScore}점`
    : `참여자 ${result.stats.totalCount.toLocaleString()}명 기준`;
  ctx.fillText(kRankText, rx + 36, imgY + 350);
  ctx.fillText(
    `얼굴 비율 1 : ${result.details.faceAspectRatio} (황금비 1.618)`,
    rx + 36,
    imgY + 390,
  );
  ctx.fillText(`삼정 비율 ${result.details.thirdsRatioText}`, rx + 36, imgY + 428);

  // 5 Metrics Bars
  let barY = 682;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('5대 안면 황금비 지표', 72, barY);
  barY += 42;

  for (const item of METRIC_LABELS) {
    const val = result.metrics[item.key];
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 23px system-ui, sans-serif';
    ctx.fillText(item.label, 72, barY);

    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 24px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`${val.toFixed(1)}`, 948, barY);

    // Track
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.beginPath();
    ctx.roundRect(300, barY - 19, 624, 18, 9);
    ctx.fill();

    // Fill
    const barGrad = ctx.createLinearGradient(300, 0, 924, 0);
    barGrad.addColorStop(0, '#0284c7');
    barGrad.addColorStop(1, '#22d3ee');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(300, barY - 19, (624 * val) / 100, 18, 9);
    ctx.fill();

    barY += 56;
  }

  // AI Headline Box
  const boxY = 1020;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.beginPath();
  ctx.roundRect(72, boxY, 936, 210, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('AI ANALYSIS HEADLINE', 106, boxY + 46);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 31px system-ui, sans-serif';
  wrapText(ctx, `"${result.report.headline}"`, 106, boxY + 98, 868, 44, 2);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 22px system-ui, sans-serif';
  wrapText(ctx, `TIP: ${result.report.stylingTip}`, 106, boxY + 178, 868, 30, 1);

  // Privacy Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText(
    'FACE-PHI · 100% 브라우저 로컬 랜드마크 분석 · 얼굴 사진은 서버로 전송/저장되지 않습니다',
    72,
    1284,
  );

  const link = document.createElement('a');
  link.download = `face-phi-tier-${result.tier}-${result.totalScore}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
