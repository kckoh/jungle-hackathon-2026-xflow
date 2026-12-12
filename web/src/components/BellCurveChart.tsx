import type { GlobalStats } from '../types/analysis';

interface BellCurveChartProps {
  score: number;
  topPercent: number;
  stats: GlobalStats;
}

function normalPdf(x: number, mean: number, sd: number): number {
  const z = (x - mean) / sd;
  return (1 / (sd * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
}

export function BellCurveChart({ score, topPercent, stats }: BellCurveChartProps) {
  const width = 440;
  const height = 210;
  const padL = 24;
  const padR = 24;
  const padT = 32;
  const padB = 34;

  const minScore = 40;
  const maxScore = 100;
  const mean = stats.mean || 72.4;
  const sd = Math.max(5.5, stats.stdDev || 8.5);

  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const baselineY = padT + plotH;

  const xOf = (val: number) =>
    padL + ((Math.max(minScore, Math.min(maxScore, val)) - minScore) / (maxScore - minScore)) * plotW;

  const peakPdf = normalPdf(mean, mean, sd);
  const yOfPdf = (pdfVal: number) => baselineY - (pdfVal / peakPdf) * (plotH * 0.9);

  // Build smooth bell curve points
  const curvePoints: { x: number; y: number; s: number }[] = [];
  for (let s = minScore; s <= maxScore; s += 1) {
    curvePoints.push({
      s,
      x: xOf(s),
      y: yOfPdf(normalPdf(s, mean, sd)),
    });
  }

  const curveLine = curvePoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  // Shaded area up to user's score (representing population outscored)
  const clampedScore = Math.max(minScore, Math.min(maxScore, score));
  const shadedPts = curvePoints.filter((pt) => pt.s <= clampedScore);
  const userX = xOf(clampedScore);
  const userY = yOfPdf(normalPdf(clampedScore, mean, sd));

  const shadedPath =
    shadedPts.length > 0
      ? [
          `M ${xOf(minScore).toFixed(1)} ${baselineY.toFixed(1)}`,
          ...shadedPts.map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`),
          `L ${userX.toFixed(1)} ${userY.toFixed(1)}`,
          `L ${userX.toFixed(1)} ${baselineY.toFixed(1)}`,
          'Z',
        ].join(' ')
      : '';

  const maxBinCount = Math.max(1, ...stats.histogram.map((b) => b.count));
  const meanX = xOf(mean);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="bellFill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {/* Subtle participant histogram bars */}
        {stats.histogram.map((bin) => {
          const bx = xOf(bin.min);
          const bw = xOf(bin.max) - bx - 2;
          const bh = (bin.count / maxBinCount) * (plotH * 0.72);
          return (
            <rect
              key={bin.min}
              x={bx + 1}
              y={baselineY - bh}
              width={Math.max(2, bw)}
              height={bh}
              rx={2}
              fill="rgba(148, 163, 184, 0.12)"
            />
          );
        })}

        {/* Shaded percentile region */}
        {shadedPath && <path d={shadedPath} fill="url(#bellFill)" />}

        {/* Normal distribution curve */}
        <path
          d={curveLine}
          fill="none"
          stroke="rgba(125, 211, 252, 0.75)"
          strokeWidth={2}
        />

        {/* Baseline axis */}
        <line
          x1={padL}
          y1={baselineY}
          x2={width - padR}
          y2={baselineY}
          stroke="rgba(148, 163, 184, 0.3)"
          strokeWidth={1}
        />

        {/* Mean marker */}
        <line
          x1={meanX}
          y1={padT + 14}
          x2={meanX}
          y2={baselineY}
          stroke="rgba(148, 163, 184, 0.45)"
          strokeDasharray="4 4"
          strokeWidth={1.2}
        />
        <text
          x={meanX}
          y={padT + 8}
          textAnchor="middle"
          className="fill-slate-400 text-[10px] font-mono"
        >
          평균 {mean.toFixed(1)}
        </text>

        {/* User marker */}
        <line
          x1={userX}
          y1={userY}
          x2={userX}
          y2={baselineY}
          stroke="#22d3ee"
          strokeWidth={2}
        />
        <circle cx={userX} cy={userY} r={6} fill="#22d3ee" fillOpacity={0.28} />
        <circle cx={userX} cy={userY} r={3.5} fill="#22d3ee" stroke="#ffffff" strokeWidth={1.5} />

        {/* User callout badge */}
        <g transform={`translate(${Math.max(padL + 46, Math.min(width - padR - 46, userX))}, ${Math.max(16, userY - 14)})`}>
          <rect
            x={-48}
            y={-15}
            width={96}
            height={20}
            rx={10}
            fill="#082f49"
            stroke="#22d3ee"
            strokeWidth={1.2}
          />
          <text
            x={0}
            y={-2}
            textAnchor="middle"
            className="fill-cyan-200 text-[10.5px] font-bold font-mono"
          >
            나 · 상위 {topPercent}%
          </text>
        </g>

        {/* X-axis ticks */}
        {[40, 55, 70, 85, 100].map((tick) => (
          <text
            key={tick}
            x={xOf(tick)}
            y={baselineY + 18}
            textAnchor="middle"
            className="fill-slate-500 text-[10px] font-mono"
          >
            {tick}
          </text>
        ))}
      </svg>
    </div>
  );
}
