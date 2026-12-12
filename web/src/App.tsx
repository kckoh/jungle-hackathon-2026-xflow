import { useEffect, useState } from 'react';
import { ScanFace, ShieldCheck, Activity } from 'lucide-react';
import { ScannerPanel } from './components/ScannerPanel';
import { ResultDashboard } from './components/ResultDashboard';
import type { AnalysisResult, GlobalStats } from './types/analysis';

export default function App() {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [globalStats, setGlobalStats] = useState<GlobalStats | null>(null);

  useEffect(() => {
    fetch('/api/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setGlobalStats(data);
      })
      .catch(() => {});
  }, [result]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-cyan-500/15 bg-[#050811]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => setResult(null)}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.25)]">
              <ScanFace className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-black tracking-wider text-white font-mono">
                FACE<span className="text-cyan-400">-PHI</span>
              </div>
              <div className="text-[10px] font-mono tracking-widest text-slate-400">
                BIOMETRIC GOLDEN RATIO LAB
              </div>
            </div>
          </button>

          <div className="flex items-center gap-3">
            {globalStats && (
              <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-3.5 py-1 text-xs font-mono text-slate-300">
                <Activity className="h-3.5 w-3.5 text-cyan-400" />
                누적 <span className="font-bold text-cyan-300">{globalStats.totalCount.toLocaleString()}</span>명 · 평균{' '}
                <span className="font-bold text-slate-100">{globalStats.mean}</span>점
              </div>
            )}
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              사진 미전송
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {!result ? (
          <div className="space-y-8">
            <div className="mx-auto max-w-3xl text-center space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-mono text-cyan-300">
                φ = 1.618 · 468 FACIAL LANDMARKS · REAL-TIME SCAN
              </div>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                내 얼굴은 평균 대비{' '}
                <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-indigo-400 bg-clip-text text-transparent">
                  상위 몇 %
                </span>
                일까?
              </h1>
              <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
                황금비율(1:1.618)·좌우 대칭도·삼정 비율 등 5대 안면 지표를 브라우저에서 즉시 측정하고,
                평균 대비 백분위와 AI 매력 리포트를 확인해 보세요.
              </p>
            </div>

            <ScannerPanel onAnalysisComplete={setResult} />
          </div>
        ) : (
          <ResultDashboard result={result} onReset={() => setResult(null)} />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-5 text-center text-xs text-slate-500">
        FACE-PHI · 기하학적 황금비율 기반 재미 분석 서비스 · 모든 안면 인식은 브라우저 로컬에서 수행됩니다.
      </footer>
    </div>
  );
}
