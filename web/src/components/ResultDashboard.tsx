import { useState } from 'react';
import {
  Download,
  RotateCcw,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  Lightbulb,
  Users,
  Cpu,
  Coins,
  Briefcase,
  Heart,
  Crown,
} from 'lucide-react';
import type { AnalysisResult } from '../types/analysis';
import { RadarChart } from './RadarChart';
import { BellCurveChart } from './BellCurveChart';
import { downloadShareCard } from '../lib/shareCard';

interface ResultDashboardProps {
  result: AnalysisResult;
  onReset: () => void;
}

const TIER_STYLES: Record<
  AnalysisResult['tier'],
  { badge: string; glow: string; label: string }
> = {
  S: {
    badge: 'from-amber-300 via-yellow-400 to-orange-400 text-slate-950',
    glow: 'shadow-[0_0_40px_rgba(250,204,21,0.35)]',
    label: 'GOLDEN PHI ELITE',
  },
  A: {
    badge: 'from-cyan-300 via-sky-400 to-blue-400 text-slate-950',
    glow: 'shadow-[0_0_40px_rgba(34,211,238,0.35)]',
    label: 'HARMONIC BALANCE',
  },
  B: {
    badge: 'from-emerald-300 via-teal-400 to-cyan-400 text-slate-950',
    glow: 'shadow-[0_0_36px_rgba(52,211,153,0.3)]',
    label: 'ABOVE AVERAGE CHARM',
  },
  C: {
    badge: 'from-violet-300 via-purple-400 to-fuchsia-400 text-slate-950',
    glow: 'shadow-[0_0_36px_rgba(167,139,250,0.3)]',
    label: 'UNIQUE SIGNATURE',
  },
};

export function ResultDashboard({ result, onReset }: ResultDashboardProps) {
  const [downloading, setDownloading] = useState(false);
  const tierStyle = TIER_STYLES[result.tier];
  const isAboveAvg = result.deltaFromMean >= 0;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadShareCard(result);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-950/40 px-4 py-1.5 text-xs font-mono text-cyan-300">
          <Cpu className="h-3.5 w-3.5" />
          SCAN COMPLETE · {result.details.landmarkCount} LANDMARKS VERIFIED
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-200 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            다시 측정하기
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownload()}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.35)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {downloading ? '카드 생성 중...' : '포토카드 PNG 저장'}
          </button>
        </div>
      </div>

      {/* Hero Section: Annotated Face + Tier & Score */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Annotated Face Card */}
        <div className="glass-panel lg:col-span-5 rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="relative overflow-hidden rounded-2xl border border-cyan-400/40 bg-slate-950 aspect-square">
            <img
              src={result.annotatedImageUrl}
              alt="황금비율 랜드마크 분석 결과"
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-3 left-3 rounded-lg bg-slate-950/80 px-3 py-1 text-[11px] font-mono text-cyan-300 backdrop-blur-md border border-cyan-500/30">
              φ-OVERLAY · ROLL {result.details.rollAngleDeg}° 보정됨
            </div>
          </div>

          {/* Raw Biometric Telemetry */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-2.5 py-2.5">
              <div className="text-[11px] text-slate-400">얼굴 가로:세로</div>
              <div className="mt-0.5 text-sm font-bold font-mono text-cyan-300">
                1 : {result.details.faceAspectRatio}
              </div>
              <div className="text-[10px] text-slate-500">이상적 1.62</div>
            </div>
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-2.5 py-2.5">
              <div className="text-[11px] text-slate-400">눈 간격 비율</div>
              <div className="mt-0.5 text-sm font-bold font-mono text-emerald-300">
                {result.details.eyeGapRatio}x
              </div>
              <div className="text-[10px] text-slate-500">이상적 1.22x</div>
            </div>
            <div className="rounded-xl bg-slate-900/80 border border-slate-800 px-2.5 py-2.5">
              <div className="text-[11px] text-slate-400">입폭 : 코폭</div>
              <div className="mt-0.5 text-sm font-bold font-mono text-pink-300">
                {result.details.mouthNoseRatio} : 1
              </div>
              <div className="text-[10px] text-slate-500">이상적 1.38</div>
            </div>
          </div>
        </div>

        {/* Hero Score & AI Summary */}
        <div className="glass-panel lg:col-span-7 rounded-3xl p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div className="flex items-center gap-5">
              <div
                className={`flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-br ${tierStyle.badge} ${tierStyle.glow} text-6xl font-black tracking-tight`}
              >
                {result.tier}
              </div>
              <div>
                <div className="text-xs font-mono tracking-wider text-cyan-300">
                  {result.report.vibeTag}
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-5xl font-black font-mono text-white">
                    {result.totalScore.toFixed(1)}
                  </span>
                  <span className="text-lg font-mono text-slate-500">/ 100</span>
                </div>
                <div className="mt-1 text-xs text-slate-400">{tierStyle.label}</div>
              </div>
            </div>

            <div className="flex flex-col items-start sm:items-end gap-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/50 px-4 py-1.5 text-base font-extrabold text-cyan-200">
                <TrendingUp className="h-4 w-4 text-cyan-300" />
                평균 대비 상위 {result.topPercent}%
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-slate-500" />
                <span>
                  참여자 <strong className="text-slate-200">{result.stats.totalCount.toLocaleString()}명</strong> 중 상위{' '}
                  <strong className="text-cyan-300">{result.empiricalTopPercent}%</strong> · 평균 대비{' '}
                  <strong className={isAboveAvg ? 'text-emerald-300' : 'text-amber-300'}>
                    {isAboveAvg ? '+' : ''}
                    {result.deltaFromMean}점
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* AI Headline & Summary */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-sky-300">
                <Sparkles className="h-4 w-4" />
                AI BIOMETRIC VERDICT
              </span>
              <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-mono text-slate-400 border border-slate-800">
                {result.report.source === 'gemini' ? 'Powered by Gemini' : 'Local Biometric Engine'}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold leading-snug text-white">
              “{result.report.headline}”
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">{result.report.summary}</p>

            {/* Charm Points */}
            <div className="space-y-2.5 pt-1">
              {result.report.charmPoints.map((point, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl bg-slate-900/75 border border-slate-800/90 px-3.5 py-2.5 text-sm text-slate-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
                  <span>{point}</span>
                </div>
              ))}
            </div>

            {/* Styling Tip */}
            <div className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              <Lightbulb className="h-5 w-5 shrink-0 text-amber-300 mt-0.5" />
              <div>
                <span className="font-bold text-amber-200">비율 업그레이드 팁: </span>
                <span>{result.report.stylingTip}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fun Section: Korean Average Comparison + Physiognomy (돈 벌 상) */}
      {result.funProfile && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Korean Average Position Card */}
          <div className="glass-panel lg:col-span-5 rounded-3xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/10 px-3 py-1 text-xs font-mono text-sky-300">
                <Crown className="h-3.5 w-3.5" />
                K-AVERAGE RANKING
              </div>
              <div>
                <p className="text-xs text-slate-400">대한민국 평균(71.5점) 대비 내 외모 순위</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-slate-300">한국인 100명 중</span>
                  <span className="text-4xl font-black font-mono text-cyan-300">
                    {result.funProfile.koreanRankOutOf100}등
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/35 px-4 py-3.5">
                <div className="text-[11px] font-mono text-cyan-300/90">체감 외모 등급</div>
                <div className="mt-1 text-base font-extrabold text-white">
                  {result.funProfile.koreanTierLabel}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 px-4 py-3.5">
              <div className="text-[11px] font-mono text-slate-400">닮은 분위기 계열</div>
              <div className="mt-1 text-sm font-bold text-sky-200">
                {result.funProfile.vibeCategory}
              </div>
            </div>
          </div>

          {/* Physiognomy / Money-Making Face Card (돈 벌 상 분석) */}
          <div className="glass-panel lg:col-span-7 rounded-3xl p-6 flex flex-col justify-between gap-5 border-amber-400/25">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-mono text-amber-300">
                  <Coins className="h-3.5 w-3.5" />
                  AI 바이오메트릭 관상 · 돈 벌 상 분석
                </div>
                <h3 className="mt-2.5 text-xl font-black text-amber-200">
                  “{result.funProfile.fortune.wealthTitle}”
                </h3>
              </div>
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-center">
                <div className="text-[10px] font-mono text-amber-300">재물운 지수</div>
                <div className="text-2xl font-black font-mono text-amber-200">
                  {result.funProfile.fortune.wealthScore}
                  <span className="text-xs font-normal text-amber-300/70"> / 100</span>
                </div>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-300">
              {result.funProfile.fortune.wealthReason} {result.funProfile.fortune.physiognomyComment}
            </p>

            {/* 3 Fortune Meters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl border border-amber-500/25 bg-slate-900/80 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-amber-300">
                    <Coins className="h-3.5 w-3.5" /> 재물운 (돈 벌 상)
                  </span>
                  <span className="font-mono font-bold text-amber-200">
                    {result.funProfile.fortune.wealthScore}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300"
                    style={{ width: `${result.funProfile.fortune.wealthScore}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-cyan-500/25 bg-slate-900/80 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
                    <Briefcase className="h-3.5 w-3.5" /> 출세·리더운
                  </span>
                  <span className="font-mono font-bold text-cyan-200">
                    {result.funProfile.fortune.careerScore}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300"
                    style={{ width: `${result.funProfile.fortune.careerScore}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-pink-500/25 bg-slate-900/80 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-pink-300">
                    <Heart className="h-3.5 w-3.5" /> 인기·도화살운
                  </span>
                  <span className="font-mono font-bold text-pink-200">
                    {result.funProfile.fortune.loveScore}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-pink-500 to-rose-300"
                    style={{ width: `${result.funProfile.fortune.loveScore}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-amber-950/25 px-4 py-2.5 text-xs">
              <span className="font-semibold text-amber-300">추천 부자 테크트리</span>
              <span className="font-bold text-amber-100">{result.funProfile.fortune.richRoute}</span>
            </div>
          </div>
        </div>
      )}

      {/* Charts Row: Radar Chart + Bell Curve */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel lg:col-span-5 rounded-3xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">5대 안면 황금비 레이더</h3>
              <p className="text-xs text-slate-400">삼정 비율 {result.details.thirdsRatioText}</p>
            </div>
            <span className="text-xs font-mono text-cyan-400">MAX 100</span>
          </div>
          <RadarChart metrics={result.metrics} />
        </div>

        <div className="glass-panel lg:col-span-7 rounded-3xl p-6 flex flex-col justify-between">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white">평균 대비 정규분포 & 내 위치</h3>
              <p className="text-xs text-slate-400">
                황금비율 통계 분포 + 익명 참여자 {result.stats.totalCount.toLocaleString()}명 누적 히스토그램
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-slate-400">평균 {result.stats.mean}</span>
              <span className="text-cyan-300 font-bold">내 점수 {result.totalScore}</span>
            </div>
          </div>

          <BellCurveChart
            score={result.totalScore}
            topPercent={result.topPercent}
            stats={result.stats}
          />

          <div className="mt-3 grid grid-cols-3 gap-3 border-t border-slate-800/80 pt-4 text-center">
            <div>
              <div className="text-[11px] text-slate-400">통합 백분위</div>
              <div className="text-lg font-bold font-mono text-cyan-300">
                상위 {result.topPercent}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">참여자 실측 순위</div>
              <div className="text-lg font-bold font-mono text-sky-300">
                상위 {result.empiricalTopPercent}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">황금비 모델 순위</div>
              <div className="text-lg font-bold font-mono text-violet-300">
                상위 {result.modelTopPercent}%
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
