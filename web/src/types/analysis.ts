export interface FacialMetrics {
  symmetry: number;
  thirds: number;
  goldenRatio: number;
  eyeSpacing: number;
  lowerFace: number;
}

export interface RatioDetails {
  faceAspectRatio: number;
  eyeGapRatio: number;
  mouthNoseRatio: number;
  thirdsRatioText: string;
  rollAngleDeg: number;
  landmarkCount: number;
}

export interface HistogramBin {
  min: number;
  max: number;
  count: number;
}

export interface GlobalStats {
  totalCount: number;
  mean: number;
  stdDev: number;
  histogram: HistogramBin[];
  updatedAt: string;
}

export interface AIReport {
  source: 'gemini' | 'local';
  vibeTag: string;
  headline: string;
  summary: string;
  charmPoints: string[];
  stylingTip: string;
}

export interface FunProfile {
  koreanRankOutOf100: number;
  koreanTierLabel: string;
  vibeCategory: string;
  fortune: {
    wealthScore: number;
    wealthTitle: string;
    wealthReason: string;
    richRoute: string;
    careerScore: number;
    loveScore: number;
    physiognomyComment: string;
  };
}

export type Tier = 'S' | 'A' | 'B' | 'C';

export interface AnalysisResult {
  totalScore: number;
  tier: Tier;
  topPercent: number;
  empiricalTopPercent: number;
  modelTopPercent: number;
  deltaFromMean: number;
  metrics: FacialMetrics;
  stats: GlobalStats;
  report: AIReport;
  funProfile: FunProfile;
  details: RatioDetails;
  annotatedImageUrl: string;
}
