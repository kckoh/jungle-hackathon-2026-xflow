// 15초 브랜드 인트로용 작은 타임라인.
// 모든 움직임은 Web Animations API 로 transform 계열(translate·scale·rotate)과 opacity 만 바꿔요.
// 이 두 가지는 브라우저 컴포지터에서 돌기 때문에, 뒤에서 3D 매장을 불러오느라 메인 스레드가 바빠도 끊기지 않아요.

export const EASE = {
  out: 'cubic-bezier(.16, 1, .3, 1)', // expo out: 빠르게 들어와서 길게 멈춤
  inOut: 'cubic-bezier(.76, 0, .24, 1)', // quart in-out: 화면 전환
  in: 'cubic-bezier(.7, 0, .84, 0)', // 빠져나갈 때
  soft: 'cubic-bezier(.33, 1, .68, 1)', // cubic out: 부드러운 마무리
  silk: 'cubic-bezier(.65, 0, .35, 1)', // 대칭 in-out: 천천히 열리는 장면
  back: 'cubic-bezier(.34, 1.56, .64, 1)', // 살짝 넘쳤다가 제자리
  linear: 'linear',
};

const META = new Set(['offset', 'easing', 'composite']);

export class Timeline {
  constructor(duration) {
    this.duration = duration; // 초
    this.anims = [];
    this.used = new WeakMap(); // 요소별로 이미 움직인 속성
    this.t0 = null;
  }

  /**
   * targets 를 at 초부터 dur 초 동안 keyframes 대로 움직임.
   * 같은 요소의 같은 속성을 처음 움직일 때만 fill:'both' 로 시작 상태를 미리 잡고,
   * 그 뒤의 움직임은 fill:'forwards' 라서 앞의 움직임을 덮어쓰지 않아요.
   */
  to(targets, keyframes, at, dur, easing = EASE.out, { stagger = 0, iterations = 1, direction = 'normal' } = {}) {
    const list = !targets ? [] : targets instanceof Element ? [targets] : [...targets];
    const frames = Array.isArray(keyframes) ? keyframes : [keyframes];
    const props = [...new Set(frames.flatMap((k) => Object.keys(k)).filter((p) => !META.has(p)))];
    list.forEach((el, i) => {
      const used = this.used.get(el) || new Set();
      const first = props.every((p) => !used.has(p));
      props.forEach((p) => used.add(p)); this.used.set(el, used);
      const a = el.animate(frames, {
        delay: (at + stagger * i) * 1000, duration: Math.max(1, dur * 1000), easing,
        fill: first ? 'both' : 'forwards', iterations, direction,
      });
      // 끝난 움직임을 브라우저가 자동으로 지우지 않게 (뒤로 감기·녹화 때 앞 장면이 사라지는 것 방지)
      a.persist?.();
      a.pause(); a.currentTime = 0;
      this.anims.push(a);
    });
    return this;
  }

  /** at 초에 즉시 바꿈 (컷) */
  cut(targets, from, to, at) { return this.to(targets, [from, to], at, 0.001, EASE.linear); }

  /** 모든 움직임을 같은 시작 시각에 묶어서 재생 (프레임 단위로 정확히 맞물림) */
  play() {
    const now = document.timeline.currentTime;
    this.t0 = now;
    for (const a of this.anims) a.startTime = now;
  }

  /** 녹화·확인용: sec 초 장면에 멈춤 */
  seek(sec) {
    this.t0 = null;
    for (const a of this.anims) { a.pause(); a.currentTime = sec * 1000; }
  }

  /** 지금 몇 초째인지 */
  time() {
    if (this.t0 == null) return (this.anims[0]?.currentTime ?? 0) / 1000;
    return Math.max(0, (document.timeline.currentTime - this.t0) / 1000);
  }

  cancel() { for (const a of this.anims) a.cancel(); this.anims = []; }
}
