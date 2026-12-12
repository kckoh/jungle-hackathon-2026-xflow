import type { FacialMetrics } from '../types/analysis';

interface RadarChartProps {
  metrics: FacialMetrics;
}

const AXES: { key: keyof FacialMetrics; label: string }[] = [
  { key: 'symmetry', label: '좌우 대칭' },
  { key: 'thirds', label: '삼정 비율' },
  { key: 'goldenRatio', label: '황금비 (φ)' },
  { key: 'eyeSpacing', label: '눈 간격' },
  { key: 'lowerFace', label: '하관 균형' },
];

export function RadarChart({ metrics }: RadarChartProps) {
  const size = 280;
  const cx = size / 2;
  const cy = size / 2 + 6;
  const radius = 92;
  const rings = [25, 50, 75, 100];

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / AXES.length - Math.PI / 2;
    const r = (value / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const dataPoints = AXES.map((axis, i) => getPoint(i, metrics[axis.key]));
  const polygonPath = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[290px] overflow-visible">
        <defs>
          <radialGradient id="radarFill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.12" />
          </radialGradient>
        </defs>

        {/* Concentric pentagon grid */}
        {rings.map((ring) => {
          const pts = AXES.map((_, i) => getPoint(i, ring))
            .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="rgba(148, 163, 184, 0.2)"
              strokeWidth={ring === 100 ? 1.2 : 0.8}
              strokeDasharray={ring === 100 ? undefined : '3 3'}
            />
          );
        })}

        {/* Axis lines */}
        {AXES.map((axis, i) => {
          const end = getPoint(i, 100);
          return (
            <line
              key={axis.key}
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth={1}
            />
          );
        })}

        {/* Metric polygon */}
        <polygon
          points={polygonPath}
          fill="url(#radarFill)"
          stroke="#22d3ee"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

        {/* Vertex dots */}
        {dataPoints.map((p, i) => (
          <circle
            key={AXES[i].key}
            cx={p.x}
            cy={p.y}
            r={4}
            fill="#06b6d4"
            stroke="#e0f2fe"
            strokeWidth={1.5}
          />
        ))}

        {/* Axis Labels & Scores */}
        {AXES.map((axis, i) => {
          const labelPos = getPoint(i, 124);
          return (
            <g key={axis.key} transform={`translate(${labelPos.x}, ${labelPos.y})`}>
              <text
                textAnchor="middle"
                dy="-0.2em"
                className="fill-slate-300 text-[11px] font-medium"
              >
                {axis.label}
              </text>
              <text
                textAnchor="middle"
                dy="1.05em"
                className="fill-cyan-300 text-[11px] font-bold font-mono"
              >
                {metrics[axis.key].toFixed(1)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
