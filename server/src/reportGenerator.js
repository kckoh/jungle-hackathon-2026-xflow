const METRIC_META = {
  symmetry: {
    label: '좌우 대칭도',
    vibe: 'SYMMETRY ARCHITECT',
    high: '좌우 윤곽과 이목구비 정렬이 칼같이 맞아 정면 카메라에서 압도적인 안정감을 줍니다.',
    low: '미세한 좌우 비대칭이 오히려 개성 있는 표정과 입체적인 분위기를 만들어 줍니다.',
    tip: '정면보다 10~15도 살짝 틀어 찍는 각도가 입체감을 극대화합니다.',
  },
  thirds: {
    label: '삼정 비율',
    vibe: 'CLASSIC PROPORTION',
    high: '상·중·하안부가 이상적인 1:1:1 밸런스에 가까워 어떤 헤어스타일도 무난하게 소화합니다.',
    low: '상·중·하안부 중 특정 구간의 존재감이 뚜렷해 시선이 집중되는 인상입니다.',
    tip: '앞머리 기장이나 가르마 높이만 살짝 조절해도 삼정 밸런스가 확 살아납니다.',
  },
  goldenRatio: {
    label: '황금비율 (φ)',
    vibe: 'GOLDEN PHI ICON',
    high: '얼굴 가로·세로와 핵심 비율이 1:1.618 황금비에 근접한 클래식한 조화형입니다.',
    low: '고전적 황금비보다는 친근하고 부드러운 동안·현대형 비율에 가깝습니다.',
    tip: '넥라인이 살짝 트인 상의나 세로 포인트가 얼굴 비율을 더 세련되게 보이게 합니다.',
  },
  eyeSpacing: {
    label: '눈 간격 조화',
    vibe: 'MAGNETIC GAZE',
    high: '눈 폭과 미간 간격의 밸런스가 뛰어나 첫인상에서 시선 집중력이 매우 높습니다.',
    low: '독특한 눈매 간격 덕분에 몽환적이거나 개성 넘치는 무드를 연출하기 좋습니다.',
    tip: '아이브로우 앞머리 간격이나 얇은 테 안경으로 눈매 중심을 잡아주면 인상이 또렷해집니다.',
  },
  lowerFace: {
    label: '하관·입매 균형',
    vibe: 'SCULPTED JAWLINE',
    high: '코끝·입술·턱선과 입폭 비율이 안정적이어서 웃을 때 호감도가 급상승합니다.',
    low: '표정에 따라 인상이 크게 달라지는 타입이라 자연스러운 미소가 최고의 치트키입니다.',
    tip: '카메라를 눈높이보다 살짝 위로 두고 턱을 가볍게 당기면 하관 라인이 가장 깔끔하게 나옵니다.',
  },
};

const ARCHETYPE_HEADLINES = {
  symmetry: [
    '데칼코마니급 정면 안정감! 증명사진도 화보로 만드는 대칭형',
    '좌우 밸런스가 다 했다 — 카메라 정면에서 가장 빛나는 조각상 타입',
    '미세한 흔들림도 없는 정면 대칭력, 신뢰감 MAX 페이스',
  ],
  thirds: [
    '상·중·하안부 교과서급 배분! 어떤 헤어스타일도 찰떡 소화형',
    '비율의 정석 — 전체 윤곽이 한눈에 정돈되어 보이는 클래식 밸런스',
    '이마부터 턱까지 황금 구간 분할 완료, 안정감 넘치는 조화형',
  ],
  goldenRatio: [
    '다빈치가 각도기 들고 달려올 1:1.618 황금비율 최적화 페이스',
    '가로·세로 비율부터 입·코 조화까지, 수학적으로 검증된 미감형',
    '황금비율(φ)에 가장 가까이 다가간 클래식 비율 마스터',
  ],
  eyeSpacing: [
    '첫인상 3초 컷! 시선을 단번에 사로잡는 눈매 밸런스형',
    '눈 폭과 미간 조화가 완성한 또렷하고 시원한 인상',
    '클로즈업에서 진가가 드러나는 시선 집중형 아이 밸런스',
  ],
  lowerFace: [
    '웃는 순간 점수 +10점! 하관과 입매 비율이 탄탄한 호감형',
    '코끝에서 턱선까지 깔끔하게 떨어지는 샤프 하관 밸런스',
    '옆선과 미소에서 매력이 폭발하는 하관 완성형 페이스',
  ],
};

function pickVariant(list, seedNum) {
  const idx = Math.abs(Math.round(seedNum * 17)) % list.length;
  return list[idx];
}

function buildLocalFallbackReport({ totalScore, tier, topPercent, deltaFromMean, metrics, details }) {
  const entries = Object.entries(metrics).sort((a, b) => b[1] - a[1]);
  const [bestKey, bestVal] = entries[0];
  const [secondKey, secondVal] = entries[1];
  const [weakKey, weakVal] = entries[entries.length - 1];

  const seed = totalScore + bestVal * 3 + secondVal * 7 + weakVal * 11;
  const archetypeHeadline = pickVariant(ARCHETYPE_HEADLINES[bestKey], seed);

  const headline =
    tier === 'S'
      ? `상위 ${topPercent}% · ${archetypeHeadline}`
      : tier === 'A'
        ? `상위 ${topPercent}%! ${archetypeHeadline}`
        : tier === 'B'
          ? `상위 ${topPercent}% · ${METRIC_META[bestKey].label}이 돋보이는 밸런스형`
          : `상위 ${topPercent}% · 교과서보다 개성과 분위기로 승부하는 ${METRIC_META[bestKey].label} 강점형`;

  const ratioSnippet = details
    ? `실측 얼굴 가로:세로 1:${details.faceAspectRatio}, 눈 간격 ${details.eyeGapRatio}x 기준으로 `
    : '';

  const compareText =
    deltaFromMean >= 5
      ? `전체 평균보다 +${deltaFromMean}점 크게 앞서 있으며, ${METRIC_META[bestKey].label}(${bestVal}점)이 핵심 강점입니다.`
      : deltaFromMean >= 0
        ? `전체 평균보다 +${deltaFromMean}점 높은 안정권이며, ${METRIC_META[bestKey].label}(${bestVal}점)과 ${METRIC_META[secondKey].label}(${secondVal}점)의 조합이 돋보입니다.`
        : `평균 대비 ${deltaFromMean}점 차이지만 ${METRIC_META[bestKey].label}(${bestVal}점)이 탄탄해 촬영 각도와 스타일링 보정만으로 점수가 크게 올라가는 타입입니다.`;

  return {
    source: 'local',
    vibeTag: METRIC_META[bestKey].vibe,
    headline,
    summary: `${ratioSnippet}종합 ${totalScore}점(${tier} 티어)을 기록했습니다. ${compareText}`,
    charmPoints: [
      `최강 무기 · ${METRIC_META[bestKey].label} (${bestVal}점): ${METRIC_META[bestKey].high}`,
      `서브 강점 · ${METRIC_META[secondKey].label} (${secondVal}점): ${METRIC_META[secondKey].high}`,
      `개성 포인트 · ${METRIC_META[weakKey].label} (${weakVal}점): ${METRIC_META[weakKey].low}`,
    ],
    stylingTip: METRIC_META[weakKey].tip,
  };
}

export function buildFunProfile({ totalScore, topPercent, metrics, details }) {
  const koreanRankOutOf100 = Math.max(1, Math.min(99, Math.round(topPercent)));

  let koreanTierLabel = '볼수록 매력 터지는 볼매·개성파 페이스';
  if (topPercent <= 5) {
    koreanTierLabel = '길 가다 캐스팅 명함 받을 상 (강남역 시선 강탈)';
  } else if (topPercent <= 15) {
    koreanTierLabel = '소개팅 나가면 애프터 99% 확정상';
  } else if (topPercent <= 35) {
    koreanTierLabel = '주변에서 훈남·훈녀 소리 꽤 듣는 평균 이상 호감형';
  } else if (topPercent <= 60) {
    koreanTierLabel = '대한민국 표준 호감형 (헤어·각도만 살리면 바로 상위권)';
  }

  // Vibe category based on dominant facial trait
  const entries = Object.entries(metrics).sort((a, b) => b[1] - a[1]);
  const [bestKey] = entries[0];
  const vibeMap = {
    symmetry: '신뢰감 100% 아나운서·주연 배우상',
    thirds: '클래식 정석 미남·미녀 밸런스상',
    goldenRatio: '화보·광고 모델 최적화 황금비율상',
    eyeSpacing: '첫인상 3초 컷 청량 아이돌·배우상',
    lowerFace: '분위기 깡패 영화배우·카리스마상',
  };
  const vibeCategory = vibeMap[bestKey] || '개성 넘치는 트렌디 페이스';

  // Physiognomy (관상) scores derived from real facial geometry
  // 재물운 (돈 벌 상): 하관/턱선(말년복·재물창고) + 좌우 대칭(재산 유지력) + 코/입 비율(재백궁)
  const mouthNoseBonus = details
    ? Math.max(0, 12 - Math.abs(details.mouthNoseRatio - 1.38) * 18)
    : 6;
  const wealthScore = Math.max(
    55,
    Math.min(
      99,
      Math.round(metrics.lowerFace * 0.45 + metrics.symmetry * 0.35 + metrics.goldenRatio * 0.2 + mouthNoseBonus * 0.5),
    ),
  );

  // 출세/리더운: 삼정 균형(초년·중년·말년 운) + 대칭도
  const careerScore = Math.max(
    54,
    Math.min(99, Math.round(metrics.thirds * 0.5 + metrics.symmetry * 0.35 + totalScore * 0.15)),
  );

  // 연애/도화살운: 눈 간격 조화 + 황금비율 + 하관 미소 라인
  const loveScore = Math.max(
    55,
    Math.min(99, Math.round(metrics.eyeSpacing * 0.45 + metrics.goldenRatio * 0.35 + metrics.lowerFace * 0.2)),
  );

  let wealthTitle = '지출만 잡으면 부자 될 대기만성상';
  let wealthReason =
    '하관과 이목구비 밸런스가 개성 있게 잡혀 있어, 한 번 자리를 잡으면 꾸준히 자산을 쌓는 타입입니다.';
  let richRoute = '전문 기술 축적 + 장기 투자 안정형 테크트리';

  if (wealthScore >= 88) {
    wealthTitle = '돈이 제 발로 굴러 들어오는 재벌 CEO 관상';
    wealthReason =
      '재물창고에 해당하는 하관 균형과 좌우 대칭도가 최상위권! 큰돈을 벌어도 새지 않고 지키는 최강 재백궁입니다.';
    richRoute = '스타트업 창업 · 임원 · 자산가 테크트리';
  } else if (wealthScore >= 79) {
    wealthTitle = '자수성가 퀀텀점프! 30대 이후 대박 터질 상';
    wealthReason =
      '코·입 비율과 하관 라인이 탄탄해 실력으로 몸값을 끌어올리고, 중년 이후 재물운이 크게 열리는 관상입니다.';
    richRoute = '고연봉 전문직 · 개발자 · 사업 확장형';
  } else if (wealthScore >= 70) {
    wealthTitle = '인맥과 센스로 돈 버는 알짜배기 크리에이터상';
    wealthReason =
      '눈매와 입매의 호감도가 높아 사람 복이 곧 돈 복으로 이어집니다. 협업과 브랜딩에서 큰 수익이 납니다.';
    richRoute = '브랜딩 · 콘텐츠 · 사이드프로젝트 대박형';
  }

  const physiognomyComment =
    wealthScore >= careerScore && wealthScore >= loveScore
      ? `관상학적으로 재물운(${wealthScore}점)이 가장 강하게 찍혔습니다! 특히 하관(${metrics.lowerFace}점)과 대칭(${metrics.symmetry}점)이 받쳐줘서 돈 복이 따라다니는 얼굴입니다.`
      : loveScore >= careerScore
        ? `도화살·인기운(${loveScore}점)이 폭발하는 관상! 눈매와 황금비율 조화 덕분에 가만히 있어도 주변에 사람이 모이고, 그 인맥이 재물운(${wealthScore}점)까지 끌어올립니다.`
        : `리더십·출세운(${careerScore}점)이 가장 돋보이는 관상! 초년·중년·말년 균형감이 좋아 어느 조직에 가든 핵심 포지션을 꿰찰 상입니다.`;

  return {
    koreanRankOutOf100,
    koreanTierLabel,
    vibeCategory,
    fortune: {
      wealthScore,
      wealthTitle,
      wealthReason,
      richRoute,
      careerScore,
      loveScore,
      physiognomyComment,
    },
  };
}

export async function generateFacialReport(payload) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const fallback = buildLocalFallbackReport(payload);

  if (!apiKey) {
    return fallback;
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const detailsText = payload.details
    ? `- 얼굴 가로:세로 비율: 1 : ${payload.details.faceAspectRatio}
- 눈 간격 비율: ${payload.details.eyeGapRatio}x
- 입폭:코폭 비율: ${payload.details.mouthNoseRatio} : 1
- 삼정 비율: ${payload.details.thirdsRatioText}`
    : '';

  const prompt = `너는 하이테크 안면 황금비율 분석 연구소의 유쾌하고 센스 있는 AI 애널리스트야.
아래의 기하학적 안면 측정 수치만 보고(사진 없음) 사용자에게 재미있고 기분 좋은 과학+예능 톤의 한국어 분석 리포트를 작성해줘.
모욕적이거나 상처 주는 표현은 절대 금지하고, 낮은 지표도 매력/스타일링 팁으로 센스 있게 풀어줘.

[측정 데이터]
- 종합 점수: ${payload.totalScore} / 100
- 티어: ${payload.tier}
- 평균 대비 위치: 상위 ${payload.topPercent}% (평균 대비 ${payload.deltaFromMean >= 0 ? '+' : ''}${payload.deltaFromMean}점)
- 좌우 대칭도: ${payload.metrics.symmetry}
- 삼정 비율: ${payload.metrics.thirds}
- 황금비율(1:1.618): ${payload.metrics.goldenRatio}
- 눈 간격 조화: ${payload.metrics.eyeSpacing}
- 하관·입매 균형: ${payload.metrics.lowerFace}
${detailsText}

반드시 아래 JSON 스키마로만 응답해 (마크다운 코드블록 없이 순수 JSON):
{
  "vibeTag": "영문 대문자 2~3단어 별칭 (예: GOLDEN PHI ICON)",
  "headline": "재치 있는 한국어 한줄평 (40자 이내)",
  "summary": "수치를 자연스럽게 언급하는 2문장 요약 (140자 이내)",
  "charmPoints": [
    "매력 포인트 1 (구체적 지표 언급)",
    "매력 포인트 2 (구체적 지표 언급)",
    "매력 포인트 3 (분위기/개성 포인트)"
  ],
  "stylingTip": "가장 낮은 지표를 살려주는 실용적인 촬영각도/헤어/안경 팁 1문장"
}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.85,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      return fallback;
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return fallback;

    const cleaned = text.replace(/^```json\s*|\s*```$/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (
      typeof parsed.headline === 'string' &&
      typeof parsed.summary === 'string' &&
      Array.isArray(parsed.charmPoints) &&
      parsed.charmPoints.length >= 3 &&
      typeof parsed.stylingTip === 'string'
    ) {
      return {
        source: 'gemini',
        vibeTag: typeof parsed.vibeTag === 'string' ? parsed.vibeTag : fallback.vibeTag,
        headline: parsed.headline,
        summary: parsed.summary,
        charmPoints: parsed.charmPoints.slice(0, 3).map(String),
        stylingTip: parsed.stylingTip,
      };
    }

    return fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
