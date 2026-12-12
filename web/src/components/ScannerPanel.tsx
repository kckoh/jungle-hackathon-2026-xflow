import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  ScanFace,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  Loader2,
  Timer,
} from 'lucide-react';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { getFaceLandmarker } from '../lib/faceLandmarker';
import { computeFacialMetrics, drawBiometricOverlay } from '../lib/faceMath';
import type { AnalysisResult, FacialMetrics, RatioDetails } from '../types/analysis';

interface ScannerPanelProps {
  onAnalysisComplete: (result: AnalysisResult) => void;
}

type InputTab = 'webcam' | 'upload';

export function ScannerPanel({ onAnalysisComplete }: ScannerPanelProps) {
  const [tab, setTab] = useState<InputTab>('webcam');
  const [modelLoading, setModelLoading] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [faceLocked, setFaceLocked] = useState(false);
  const [liveScore, setLiveScore] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const latestLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setFaceLocked(false);
    setLiveScore(null);
    latestLandmarksRef.current = null;
  }, []);

  const submitMetricsToApi = useCallback(
    async (
      metrics: FacialMetrics,
      totalScore: number,
      details: RatioDetails,
      annotatedImageUrl: string,
    ) => {
      setAnalyzing(true);
      setError(null);
      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ totalScore, metrics, details }),
        });
        if (!res.ok) {
          throw new Error('분석 서버 응답에 실패했습니다.');
        }
        const data = await res.json();
        stopCamera();
        onAnalysisComplete({
          ...data,
          details,
          annotatedImageUrl,
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : '서버 연결 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
        );
      } finally {
        setAnalyzing(false);
      }
    },
    [onAnalysisComplete, stopCamera],
  );

  // Start webcam & live MediaPipe detection loop when tab === 'webcam'
  useEffect(() => {
    if (tab !== 'webcam') {
      stopCamera();
      return;
    }

    let cancelled = false;

    async function initWebcamAndLoop() {
      setError(null);
      setModelLoading(true);
      try {
        const [stream, landmarker] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: 'user',
              width: { ideal: 960 },
              height: { ideal: 720 },
            },
            audio: false,
          }),
          getFaceLandmarker('VIDEO'),
        ]);

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;
        await video.play();
        setModelLoading(false);
        setCameraReady(true);

        const renderLoop = () => {
          if (cancelled) return;
          const vid = videoRef.current;
          const canvas = overlayCanvasRef.current;
          if (vid && canvas && vid.readyState >= 2 && vid.videoWidth > 0) {
            if (canvas.width !== vid.videoWidth || canvas.height !== vid.videoHeight) {
              canvas.width = vid.videoWidth;
              canvas.height = vid.videoHeight;
            }
            if (vid.currentTime !== lastVideoTimeRef.current) {
              lastVideoTimeRef.current = vid.currentTime;
              const result = landmarker.detectForVideo(vid, performance.now());
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                if (result.faceLandmarks && result.faceLandmarks.length > 0) {
                  const lms = result.faceLandmarks[0];
                  latestLandmarksRef.current = lms;
                  drawBiometricOverlay(ctx, lms, canvas.width, canvas.height, true);
                  const { totalScore } = computeFacialMetrics(lms, canvas.width, canvas.height);
                  setFaceLocked(true);
                  setLiveScore(totalScore);
                } else {
                  latestLandmarksRef.current = null;
                  setFaceLocked(false);
                  setLiveScore(null);
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(renderLoop);
        };

        rafRef.current = requestAnimationFrame(renderLoop);
      } catch (err) {
        if (!cancelled) {
          setModelLoading(false);
          setError(
            err instanceof DOMException && err.name === 'NotAllowedError'
              ? '카메라 권한이 거부되었습니다. 브라우저 설정에서 허용하거나 [사진 업로드] 탭을 이용해 주세요.'
              : '웹캠을 열 수 없습니다. 카메라가 연결되어 있지 않다면 [사진 업로드] 탭을 이용해 주세요.',
          );
        }
      }
    }

    initWebcamAndLoop();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [tab, stopCamera]);

  const captureFromWebcam = useCallback(async () => {
    const video = videoRef.current;
    const lms = latestLandmarksRef.current;
    if (!video || !lms || video.videoWidth === 0) {
      setError('얼굴이 인식되지 않았습니다. 정면을 바라보고 다시 시도해 주세요.');
      return;
    }

    const w = video.videoWidth;
    const h = video.videoHeight;
    const snap = document.createElement('canvas');
    snap.width = w;
    snap.height = h;
    const ctx = snap.getContext('2d');
    if (!ctx) return;

    // Draw mirrored frame to match preview
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();

    // Draw biometric overlay on top
    drawBiometricOverlay(ctx, lms, w, h, true);

    const { metrics, totalScore, details } = computeFacialMetrics(lms, w, h);
    const annotatedImageUrl = snap.toDataURL('image/png');
    await submitMetricsToApi(metrics, totalScore, details, annotatedImageUrl);
  }, [submitMetricsToApi]);

  const handleCountdownScan = () => {
    if (!faceLocked || analyzing || countdown !== null) return;
    setCountdown(3);
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      void captureFromWebcam();
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 850);
    return () => clearTimeout(timer);
  }, [countdown, captureFromWebcam]);

  const analyzeImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('JPG, PNG, WebP 등 이미지 파일만 업로드할 수 있습니다.');
      return;
    }

    setError(null);
    setAnalyzing(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('이미지를 읽을 수 없습니다.'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('이미지 디코딩에 실패했습니다.'));
        el.src = dataUrl;
      });

      const landmarker = await getFaceLandmarker('IMAGE');
      const result = landmarker.detect(img);

      if (!result.faceLandmarks || result.faceLandmarks.length === 0) {
        setAnalyzing(false);
        setError('사진에서 얼굴을 찾지 못했습니다. 정면이 잘 보이는 밝은 사진으로 다시 시도해 주세요.');
        return;
      }

      const lms = result.faceLandmarks[0];
      const maxDim = 1080;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);

      const snap = document.createElement('canvas');
      snap.width = w;
      snap.height = h;
      const ctx = snap.getContext('2d');
      if (!ctx) throw new Error('Canvas 초기화 실패');

      ctx.drawImage(img, 0, 0, w, h);
      drawBiometricOverlay(ctx, lms, w, h, false);

      const { metrics, totalScore, details } = computeFacialMetrics(lms, w, h);
      const annotatedImageUrl = snap.toDataURL('image/png');
      await submitMetricsToApi(metrics, totalScore, details, annotatedImageUrl);
    } catch (err) {
      setAnalyzing(false);
      setError(
        err instanceof Error ? err.message : '이미지 분석 중 오류가 발생했습니다.',
      );
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      {/* Mode Switcher */}
      <div className="mb-5 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setTab('webcam')}
          className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
            tab === 'webcam'
              ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/60 shadow-[0_0_20px_rgba(34,211,238,0.2)]'
              : 'bg-slate-900/70 text-slate-400 border border-slate-800 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          <Camera className="h-4 w-4" />
          실시간 웹캠 스캔
        </button>
        <button
          type="button"
          onClick={() => setTab('upload')}
          className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
            tab === 'upload'
              ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/60 shadow-[0_0_20px_rgba(34,211,238,0.2)]'
              : 'bg-slate-900/70 text-slate-400 border border-slate-800 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          <Upload className="h-4 w-4" />
          사진 업로드
        </button>
      </div>

      {/* Main Scanner Viewport */}
      <div className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-6">
        {tab === 'webcam' ? (
          <div className="flex flex-col gap-5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-950 border border-cyan-500/25">
              {/* Mirrored Webcam Video */}
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover scale-x-[-1]"
              />

              {/* Real-time Landmark Overlay Canvas */}
              <canvas
                ref={overlayCanvasRef}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />

              {/* Animated Scanline */}
              {cameraReady && !analyzing && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-cyan-400/0 via-cyan-400/20 to-cyan-400/0 animate-scanline" />
              )}

              {/* Top HUD Status Bar */}
              <div className="pointer-events-none absolute top-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 rounded-full bg-slate-950/80 px-3.5 py-1.5 text-xs font-mono backdrop-blur-md border border-cyan-500/30">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      faceLocked ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  <span className="text-cyan-200">
                    {modelLoading
                      ? 'AI LANDMARK MODEL LOADING...'
                      : faceLocked
                        ? 'FACE LOCKED · 468 NODES'
                        : '정면 얼굴을 화면 중앙에 맞춰주세요'}
                  </span>
                </div>

                {faceLocked && liveScore !== null && (
                  <div className="rounded-full bg-cyan-950/85 px-3.5 py-1.5 text-xs font-mono font-bold text-cyan-300 backdrop-blur-md border border-cyan-400/40">
                    LIVE φ-INDEX: {liveScore.toFixed(1)}
                  </div>
                )}
              </div>

              {/* Countdown Overlay */}
              {countdown !== null && countdown > 0 && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45 backdrop-blur-[2px]">
                  <span className="text-8xl font-black font-mono text-cyan-300 drop-shadow-[0_0_24px_rgba(34,211,238,0.8)]">
                    {countdown}
                  </span>
                </div>
              )}

              {/* Loading / Analyzing Overlay */}
              {(modelLoading || analyzing) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/75 backdrop-blur-sm">
                  <Loader2 className="h-10 w-10 animate-spin text-cyan-400" />
                  <p className="text-sm font-medium text-cyan-200">
                    {analyzing
                      ? '황금비율 백분위 및 AI 리포트 생성 중...'
                      : '브라우저 안면 랜드마크 엔진 초기화 중...'}
                  </p>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                웹캠 영상은 브라우저 안에서만 분석되며 서버로 전송되지 않습니다.
              </p>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={!faceLocked || analyzing || countdown !== null}
                  onClick={handleCountdownScan}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-slate-900/90 px-4 py-3 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-950/60 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Timer className="h-4 w-4" />
                  3초 타이머
                </button>
                <button
                  type="button"
                  disabled={!faceLocked || analyzing || countdown !== null}
                  onClick={() => void captureFromWebcam()}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.35)] transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ScanFace className="h-4 w-4" />
                  지금 바로 측정하기
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void analyzeImageFile(f);
              }}
              onClick={() => !analyzing && fileInputRef.current?.click()}
              className={`relative flex min-h-[340px] flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-8 text-center transition cursor-pointer ${
                dragOver
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-cyan-500/30 bg-slate-950/70 hover:border-cyan-400/60 hover:bg-slate-900/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void analyzeImageFile(f);
                  e.target.value = '';
                }}
              />

              {analyzing ? (
                <>
                  <Loader2 className="h-12 w-12 animate-spin text-cyan-400" />
                  <div>
                    <p className="text-base font-bold text-cyan-200">
                      468개 랜드마크 추출 및 황금비율 분석 중...
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      이미지는 로컬에서만 처리되고 수치 데이터만 전송됩니다.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 shadow-[0_0_25px_rgba(34,211,238,0.2)]">
                    <Upload className="h-8 w-8" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-slate-100">
                      정면 셀카를 드래그하거나 클릭해서 업로드
                    </p>
                    <p className="mt-1.5 text-sm text-slate-400">
                      JPG · PNG · WebP 지원 · 정면을 바라본 밝은 사진일수록 정확합니다
                    </p>
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300 border border-emerald-500/30">
                    <Sparkles className="h-3.5 w-3.5" />
                    업로드한 사진은 서버에 절대 저장되지 않습니다
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
}
