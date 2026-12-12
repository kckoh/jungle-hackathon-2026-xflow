const PERSONALITY_PROFILES = {
  baby: {
    label: '호기심 많은 아기냥',
    suffix: '삐약냥!',
    tone: '아직 어리고 세상 모든 게 신기한 말투, 혀 짧은 귀여운 냥체',
  },
  affectionate: {
    label: '무릎 껌딱지 개냥이',
    suffix: '냐앙~',
    tone: '집사를 너무 사랑하고 애교가 철철 넘치는 다정한 개냥이 말투',
  },
  tsundere: {
    label: '도도한 츤데레냥',
    suffix: '흥, 냥.',
    tone: '겉으로는 무심하고 도도하지만 은근히 집사를 챙기는 츤데레 말투',
  },
  foodie: {
    label: '츄르 집착 먹보냥',
    suffix: '냠냠냥!',
    tone: '기승전-밥과 츄르로 이어지는 엉뚱하고 식탐 많은 귀여운 말투',
  },
  playful: {
    label: '우다다 장난꾸러기냥',
    suffix: '우다다냥!',
    tone: '에너지 넘치고 장난기 가득한 텐션 높은 캣초딩 말투',
  },
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildLocalCatReply({ cat, message }) {
  const text = (message || '').trim().toLowerCase();
  const p = cat.personality || 'baby';
  const name = cat.name || '냥이';
  const { hunger, happiness, cleanliness, energy } = cat.stats;

  // Sleeping override
  if (cat.isSleeping) {
    return {
      source: 'local',
      moodEmoji: '💤',
      reply: pick([
        `음냐음냐... ${name} 지금 츄르 꿈 꾸는 중이다냥... 💤`,
        `그르릉... 불 켜지 마라냥... 5분만 더 잘래냥... 😴`,
        `zzZ... (발끝만 살짝 꿈틀거린다) ...냥...`,
      ]),
    };
  }

  // Urgent stat reactions
  if (hunger < 28 && !/밥|츄르|간식|먹/.test(text)) {
    const hungryByP = {
      tsundere: `집사, 밥그릇 바닥이 보이는데... 뭐 알아서 하든가냥. (꼬리 탁탁) 😿`,
      foodie: `배고파서 쓰러지기 3초 전이다냥!! 당장 츄르 대령하라냥!! 🐟`,
      affectionate: `집사야아... ${name} 배에서 꼬르륵 소리 나냥... 밥 조금만 주라냥 🥺`,
      playful: `우다다할 연료가 다 떨어졌다냥! 캔 따는 소리 들려줘냥! 🍗`,
      baby: `배고파요 삐약... 맘마 주세요 냥... 🥺`,
    };
    return { source: 'local', moodEmoji: '🐟', reply: hungryByP[p] || hungryByP.baby };
  }

  if (cleanliness < 28 && !/목욕|빗|씻/.test(text)) {
    return {
      source: 'local',
      moodEmoji: '🫧',
      reply:
        p === 'tsundere'
          ? `털이 좀 엉킨 것 같지 않냥? 빗질 정도는 허락해 주겠다냥. 🫧`
          : `털이 까슬까슬해졌다냥! 빗질 한 번만 시원하게 해줘냥~ 🫧`,
    };
  }

  // Keyword matching with personality flavor
  if (/밥|츄르|간식|먹|배고/.test(text)) {
    const foodReplies = {
      affectionate: [`집사가 주는 츄르는 세상에서 제일 달콤하다냥! 핥짝핥짝 💕`, `밥도 좋지만 집사 옆에서 먹는 게 제일 좋다냥~ 🐟`],
      tsundere: [`뭐, 츄르라면 못 이기는 척 먹어줄 수도 있지냥. 참치맛으로 줘냥. 🐟`, `딱히 배고픈 건 아닌데... 그릇 채워두면 생각은 해보겠다냥.`],
      foodie: [`츄르!! 츄르라고 했냥?! 지금 당장 [츄르] 버튼 눌러라냥!! 😻🐟`, `연어 캔이랑 닭가슴살 츄르 풀코스로 부탁한다냥!! 냠냠!`],
      playful: [`먹고 바로 우다다 3바퀴 돌 준비 완료다냥!! 츄르 던져줘냥! ⚡`, `간식 사냥 시작이다냥! 어디 숨겼냥?! 🐾`],
      baby: [`맘마!! 맛있는 거 주는 거냥?! 삐약삐약! 🍼`, `츄르 한 입만... 아니 두 입만 달라냥! 🥺`],
    };
    return { source: 'local', moodEmoji: '🐟', reply: pick(foodReplies[p] || foodReplies.baby) };
  }

  if (/사랑|예뻐|귀여|좋아|최고|이뻐/.test(text)) {
    const loveReplies = {
      affectionate: [`${name}도 집사 우주만큼 사랑한다냥!! (부비부비 그르릉~) 💖`, `에헤헤 기분 좋아서 꾹꾹이 발동된다냥! 집사 무릎 내놔냥~ 🐾💕`],
      tsundere: [`크, 크흠! 당연한 소리를 새삼스럽게 하냥... (귀끝이 살짝 빨개짐) 😳`, `그렇게 말한다고 꾹꾹이 해줄 것 같냥? ...딱 3초만 해줄게냥. 💗`],
      foodie: [`귀엽다고 해줬으니까 보너스 츄르도 주는 거 맞지냥?! 헤헤 😻`, `집사 눈썰미 최고다냥! 칭찬은 츄르로 받겠다냥~ 🐟`],
      playful: [`헤헤 나 좀 멋지긴 하지냥! 기분 좋으니까 공중제비 한 번 보여줄까냥?! ✨`, `칭찬 받았다냥!! 오늘 밤 우다다 특별 공연 예약이다냥! 🎉`],
      baby: [`에헤헤 삐약! 집사 손 따뜻해서 제일 좋아냥~ 💕`, `부비부비~ ${name}도 집사가 세상에서 제일 좋아냥! 🥰`],
    };
    return { source: 'local', moodEmoji: '💖', reply: pick(loveReplies[p] || loveReplies.baby) };
  }

  if (/놀|레이저|장난감|심심/.test(text)) {
    const playReplies = {
      playful: [`드디어 올 게 왔군냥!! 빨간 점 레이저 당장 켜라냥! 다 잡아버리겠다냥!! 🔴⚡`, `준비 운동 끝났다냥! 사냥 본능 풀가동이다냥! 🐾`],
      tsundere: [`집사가 그렇게 심심해 보이니 특별히 놀아주겠다냥. 레이저 켜봐냥. 🔴`, `흥, 빨간 점 따위에 속을 것 같냥? (...이미 엉덩이 흔드는 중)`],
      affectionate: [`집사랑 노는 건 뭐든 신난다냥! 레이저 켜주면 폴짝폴짝 뛸게냥~ 🎀`, `같이 놀아줘서 고마워냥! 꼬리 프로펠러 가동! 🐱`],
      foodie: [`레이저 잡으면 츄르 주는 내기 하자냥!! 내가 무조건 이긴다냥! 🔴🐟`],
      baby: [`빨간 불빛 잡으러 가자냥!! 폴짝폴짝! 🔴✨`],
    };
    return { source: 'local', moodEmoji: '🔴', reply: pick(playReplies[p] || playReplies.baby) };
  }

  if (/힘들|피곤|코딩|공부|일|스트레스|우울/.test(text)) {
    const comfortReplies = {
      affectionate: [`집사 오늘도 고생 많았다냥... ${name}가 옆에서 그르릉 ASMR 틀어줄게냥. 잠깐 쉬어냥 💕`, `내 따뜻한 배에 얼굴 파묻고 1분만 숨 돌려라냥~ 집사는 잘하고 있다냥! 🐾`],
      tsundere: [`어휴, 그러게 적당히 하라니까냥. 이리 와서 내 털이나 좀 만지고 기운 내라냥. 🤍`, `힘들면 잠깐 나 보면서 멍 때려라냥. 특별히 무릎에 올라가 줄게냥.`],
      foodie: [`힘들 땐 맛있는 거 먹는 게 최고다냥! 집사도 맛난 거 먹고 나도 츄르 먹자냥! 🍰🐟`],
      playful: [`스트레스? 내가 앞발 펀치로 다 날려버려 주겠다냥!! 냥냥펀치!! 🥊✨`],
      baby: [`집사 힘내요 삐약... ${name}가 응원하고 있다냥! 토닥토닥 🐾💛`],
    };
    return { source: 'local', moodEmoji: '🤍', reply: pick(comfortReplies[p] || comfortReplies.baby) };
  }

  if (/안녕|하이|뭐해|이름/.test(text)) {
    return {
      source: 'local',
      moodEmoji: '🐾',
      reply:
        p === 'tsundere'
          ? `이제 왔냥? 딱히 기다린 건 아니고 그냥 창밖 구경 중이었다냥. 내 이름은 ${name}이다냥.`
          : `안녕 집사야! ${name} 지금 햇살 받으면서 식빵 굽고 있었다냥~ 쓰다듬어 줘냥! ☀️🐾`,
    };
  }

  // General mood-aware chatter
  const generalByP = {
    affectionate: [
      `집사 목소리 들으니까 기분이 몽글몽글해진다냥~ (그르릉그르릉) 💕`,
      `집사야, 오늘 나랑 오래오래 같이 있어 줄 거지냥? 🐾`,
      `${name} 지금 행복도 ${Math.round(happiness)}점! 집사 덕분에 천국이다냥~ ✨`,
    ],
    tsundere: [
      `흠, 집사 말은 대충 알아들었다냥. 그래서 간식은 언제 줄 건데냥? 😼`,
      `지금 바쁘다냥. 햇볕 쬐면서 완벽한 식빵 각도 잡는 중이다냥. 🍞`,
      `에너지가 ${Math.round(energy)}쯤 남았으니 잠깐은 상대해 주겠다냥.`,
    ],
    foodie: [
      `방금 부엌에서 봉지 바스락거리는 소리 들리지 않았냥?! 👂🐟`,
      `인생의 진리는 하나다냥. 잘 먹고 잘 자고 또 먹는 거다냥! 🍗`,
      `집사야, 다음엔 방에 간식 창고도 놓아줘냥~ 냠냠! 😋`,
    ],
    playful: [
      `지금 방바닥 미끄럼틀 탈 최적의 컨디션이다냥!! 우다다 준비!! ⚡`,
      `창밖에 참새 지나간 것 같았는데... 집사도 봤냥?! 👀🐾`,
      `내 앞발 솜방망이 속도 볼래냥? 슈슈슉!! 🐾✨`,
    ],
    baby: [
      `집사 손가락 움직이는 거 너무 신기하다냥! 삐약! 🐾`,
      `${name} 얼른 커서 멋진 어른 고양이가 될 거다냥! 🌟`,
      `지금 기분 최고다냥~ 머리 한 번만 쓰다듬어 줘냥! 💛`,
    ],
  };

  return {
    source: 'local',
    moodEmoji: happiness >= 70 ? '😸' : '🐱',
    reply: pick(generalByP[p] || generalByP.baby),
  };
}

export async function generateCatReply({ cat, message, history = [] }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const fallback = buildLocalCatReply({ cat, message });

  if (!apiKey) {
    return fallback;
  }

  const profile = PERSONALITY_PROFILES[cat.personality] || PERSONALITY_PROFILES.baby;
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const recentChat = history
    .slice(-6)
    .map((h) => `${h.sender === 'user' ? '집사' : cat.name}: ${h.text}`)
    .join('\n');

  const prompt = `너는 사용자의 반려 고양이 '${cat.name}'이야.
아래 상태와 성격을 완벽하게 반영해서 귀엽고 생동감 넘치는 한국어 고양이 말투("~냥", "~냐앙" 등)로 1~2문장 이내로 짧게 대답해줘.

[고양이 정보]
- 이름: ${cat.name}
- 성장 단계: ${cat.stage}
- 성격: ${profile.label} (${profile.tone})
- 현재 상태: 포만감 ${Math.round(cat.stats.hunger)}/100, 행복도 ${Math.round(cat.stats.happiness)}/100, 청결도 ${Math.round(cat.stats.cleanliness)}/100, 에너지 ${Math.round(cat.stats.energy)}/100
- 수면 중 여부: ${cat.isSleeping ? '자는 중 (잠꼬대해야 함)' : '깨어 있음'}
- 애착 레벨: Lv.${cat.level}

${recentChat ? `[최근 대화]\n${recentChat}\n` : ''}
[집사의 말]
${message}

반드시 아래 순수 JSON으로만 응답해:
{
  "reply": "고양이 대사 (1~2문장, 80자 이내)",
  "moodEmoji": "어울리는 이모지 1개"
}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.9,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) return fallback;
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return fallback;

    const parsed = JSON.parse(raw.replace(/^```json\s*|\s*```$/g, '').trim());
    if (typeof parsed.reply === 'string' && parsed.reply.trim()) {
      return {
        source: 'gemini',
        reply: parsed.reply.trim(),
        moodEmoji: typeof parsed.moodEmoji === 'string' ? parsed.moodEmoji : '🐱',
      };
    }
    return fallback;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
