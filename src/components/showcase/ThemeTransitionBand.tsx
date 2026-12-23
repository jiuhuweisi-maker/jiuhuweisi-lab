import { useEffect, useRef, useState } from 'react';

type HeroTheme = 'tavern' | 'demon' | 'stock' | 'sim';

interface BandPalette {
  mid: string;
  mistA: string;
  mistB: string;
  horizonCore: string;
  horizonGlow: string;
}

const PALETTES: Record<HeroTheme, BandPalette> = {
  tavern: {
    mid: 'rgba(132, 114, 214, 0.56)',
    mistA: 'rgba(167, 139, 250, 0.72)',
    mistB: 'rgba(245, 200, 128, 0.58)',
    horizonCore: 'rgba(196, 181, 253, 0.92)',
    horizonGlow: 'rgba(139, 92, 246, 0.55)',
  },
  demon: {
    mid: 'rgba(180, 118, 86, 0.52)',
    mistA: 'rgba(232, 178, 110, 0.7)',
    mistB: 'rgba(196, 108, 122, 0.55)',
    horizonCore: 'rgba(245, 210, 155, 0.9)',
    horizonGlow: 'rgba(217, 155, 92, 0.52)',
  },
  stock: {
    mid: 'rgba(104, 154, 198, 0.54)',
    mistA: 'rgba(236, 112, 156, 0.58)',
    mistB: 'rgba(56, 189, 248, 0.68)',
    horizonCore: 'rgba(186, 230, 253, 0.92)',
    horizonGlow: 'rgba(244, 114, 182, 0.45)',
  },
  sim: {
    mid: 'rgba(42, 158, 150, 0.52)',
    mistA: 'rgba(45, 212, 191, 0.68)',
    mistB: 'rgba(56, 189, 248, 0.56)',
    horizonCore: 'rgba(153, 246, 228, 0.9)',
    horizonGlow: 'rgba(20, 184, 166, 0.5)',
  },
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function segment(p: number, start: number, end: number): number {
  return clamp01((p - start) / Math.max(0.0001, end - start));
}

export interface ThemeTransitionBandProps {
  direction: 'to-dark' | 'to-light';
  onProgressThreshold?: () => void;
  pressTargetSelector?: string;
}

/**
 * 白 ↔ 深色精选区五层双驱动动画过渡带：
 * - 尺寸：桌面 180px，窄屏 110px。
 * - 自动播放层：雾面光团 6.4s/7.6s 缓移、星点 5.6s 微闪、地平线光晕 5.4s 呼吸；
 *   首次进入视口时地平线光晕自动左→右扫过一遍（1.2s），随后交由滚动 scrub 驱动。
 * - 滚动驱动层（零 React state 重渲染，直接写 DOM transform/opacity）：
 *   0.0–0.3 雾面下沉消散、底色近白→主题雾面；
 *   0.3–0.6 底色沉到 #0d111a、星点逐颗浮出（opacity 0→0.7）；
 *   0.6–0.8 地平线光晕左→右扫过停在精选标题上方，并触发标题揭示一次；
 *   0.8–1.0 加深队列底卡压进过渡带的阴影。
 *   反向滚动完全倒放，离屏与切后台暂停常驻动画。
 */
export function ThemeTransitionBand({
  direction,
  onProgressThreshold,
  pressTargetSelector,
}: ThemeTransitionBandProps) {
  const isToDark = direction === 'to-dark';
  const rootRef = useRef<HTMLDivElement | null>(null);
  const darkSinkRef = useRef<HTMLDivElement | null>(null);
  const mistWrapRef = useRef<HTMLDivElement | null>(null);
  const starsWrapRef = useRef<HTMLDivElement | null>(null);
  const horizonScrollRef = useRef<HTMLDivElement | null>(null);
  const thresholdFiredRef = useRef(false);
  const rafRef = useRef(0);

  const [heroTheme, setHeroTheme] = useState<HeroTheme>(() => {
    if (typeof document === 'undefined') return 'tavern';
    const raw = document.body.dataset.hero;
    if (raw === 'demon' || raw === 'stock' || raw === 'sim') return raw;
    return 'tavern';
  });
  const [inView, setInView] = useState(false);
  const [docHidden, setDocHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [autoSweepState, setAutoSweepState] = useState<'idle' | 'playing' | 'done'>('idle');

  // 监听 body[data-hero] 变化，跟随当前头图配色
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const sync = () => {
      const raw = document.body.dataset.hero;
      const next: HeroTheme =
        raw === 'demon' || raw === 'stock' || raw === 'sim' ? raw : 'tavern';
      setHeroTheme(next);
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-hero'] });
    return () => mo.disconnect();
  }, []);

  // 切后台暂停
  useEffect(() => {
    const onVis = () => setDocHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // 离屏暂停常驻动画 + 首次入视口自动扫光一遍（1.2s）
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        setInView(visible);
        if (visible) {
          setAutoSweepState((prev) => (prev === 'idle' ? 'playing' : prev));
        }
      },
      { threshold: 0.01, rootMargin: '120px 0px 120px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (autoSweepState !== 'playing') return;
    const timer = window.setTimeout(() => setAutoSweepState('done'), 1250);
    return () => window.clearTimeout(timer);
  }, [autoSweepState]);

  // 滚动 scrub 引擎（零 React state 逐帧更新，支持正向与反向完全倒放）
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof window === 'undefined') return;

    const applyProgress = () => {
      rafRef.current = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      // 当过渡带顶部进入视口 92% 位置记为 0，滑至视口 22% 位置记为 1
      const startY = vh * 0.92;
      const endY = vh * 0.22;
      const p = clamp01((startY - rect.top) / Math.max(1, startY - endY));
      el.dataset.scrollProgress = p.toFixed(3);

      // 0.0–0.3 雾面下沉消散（opacity 0.5 -> 0，y 0 -> 40px）
      const mistOut = segment(p, 0, 0.72);
      if (mistWrapRef.current) {
        const mistOpacity = isToDark ? 0.5 * (1 - mistOut) : 0.5 * mistOut;
        const mistY = isToDark ? mistOut * 40 : (1 - mistOut) * -40;
        mistWrapRef.current.style.opacity = mistOpacity.toFixed(3);
        mistWrapRef.current.style.transform = `translate3d(0, ${mistY.toFixed(1)}px, 0)`;
      }

      // 0.3–0.6 深色沉降层（底色从雾面进一步沉入 #0d111a）
      const sinkP = segment(p, 0.3, 0.6);
      if (darkSinkRef.current) {
        darkSinkRef.current.style.opacity = (isToDark ? sinkP * 0.55 : (1 - sinkP) * 0.55).toFixed(3);
      }

      // 0.3–0.6 星点逐颗浮出（opacity 0 -> 0.7）
      const starsP = segment(p, 0.3, 0.6);
      if (starsWrapRef.current) {
        const starOpacity = isToDark ? starsP * 0.7 : (1 - starsP) * 0.7;
        starsWrapRef.current.style.opacity = starOpacity.toFixed(3);
      }

      // 0.6–0.8 地平线光晕左→右扫过停在精选标题上方
      const sweepP = segment(p, 0.58, 0.84);
      if (horizonScrollRef.current) {
        const xPct = isToDark ? -52 + sweepP * 52 : sweepP * 52;
        const op = isToDark
          ? 0.25 + segment(p, 0.5, 0.78) * 0.75
          : 0.9 - segment(p, 0.5, 0.9) * 0.65;
        horizonScrollRef.current.style.transform = `translate3d(${xPct.toFixed(1)}%, 0, 0)`;
        horizonScrollRef.current.style.opacity = op.toFixed(3);
      }

      // 0.6 触发一次精选区标题揭示
      if (isToDark && p >= 0.6 && !thresholdFiredRef.current && onProgressThreshold) {
        thresholdFiredRef.current = true;
        onProgressThreshold();
      }

      // 0.8–1.0 加深队列底卡压进过渡带的阴影
      if (pressTargetSelector) {
        const pressEl = document.querySelector<HTMLElement>(pressTargetSelector);
        if (pressEl) {
          const shadowP = segment(p, 0.78, 1);
          const alpha = 0.16 + shadowP * 0.22;
          const blur = 34 + shadowP * 24;
          const yOff = 16 + shadowP * 14;
          pressEl.style.setProperty(
            '--rail-press-shadow',
            `0 ${yOff.toFixed(0)}px ${blur.toFixed(0)}px rgba(10, 13, 24, ${alpha.toFixed(3)}), 0 1px 0 rgba(255, 255, 255, 0.24)`
          );
        }
      }
    };

    const schedule = () => {
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(applyProgress);
      }
    };

    applyProgress();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [isToDark, onProgressThreshold, pressTargetSelector]);

  const palette = PALETTES[heroTheme];
  const paused = !inView || docHidden;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-transition-band={isToDark ? 'top' : 'bottom'}
      data-band-theme={heroTheme}
      data-band-paused={paused ? 'true' : 'false'}
      data-scroll-progress="0.000"
      className="pointer-events-none relative h-[110px] w-full overflow-hidden bg-transparent md:h-[180px]"
      style={{
        WebkitMaskImage:
          'linear-gradient(180deg, transparent 0%, #000 26%, #000 74%, transparent 100%)',
        maskImage:
          'linear-gradient(180deg, transparent 0%, #000 26%, #000 74%, transparent 100%)',
      }}
    >
      {/* 滚动驱动 0.3–0.6：极轻中间柔雾（上下边缘完全羽化，无横向分界边） */}
      <div
        ref={darkSinkRef}
        className="absolute inset-0"
        style={{
          opacity: isToDark ? 0 : 0.2,
          background:
            'radial-gradient(ellipse 72% 65% at 50% 50%, rgba(13, 17, 26, 0.22) 0%, transparent 72%)',
        }}
      />

      {/* 层 2：两团雾面柔光团（blur 60px，自动慢漂移 + 滚动下沉消散） */}
      <div
        ref={mistWrapRef}
        className="absolute inset-0"
        style={{ opacity: isToDark ? 0.5 : 0.15 }}
      >
        <div
          className="tb-mist-a absolute -left-16 top-2 h-[140px] w-[52%] rounded-full md:h-[210px]"
          style={{
            background: palette.mistA,
            filter: 'blur(60px)',
          }}
        />
        <div
          className="tb-mist-b absolute -right-12 bottom-0 h-[130px] w-[48%] rounded-full md:h-[190px]"
          style={{
            background: palette.mistB,
            filter: 'blur(60px)',
          }}
        />
      </div>

      {/* 层 3：星点细点阵（点径 1–1.5px，只在深色半段显现，窄屏密度减半） */}
      <div
        ref={starsWrapRef}
        className={`absolute inset-x-0 h-[62%] ${
          isToDark ? 'bottom-0' : 'top-0'
        }`}
        style={{
          opacity: isToDark ? 0 : 0.7,
          WebkitMaskImage: isToDark
            ? 'linear-gradient(180deg, transparent 0%, #000 55%, #000 100%)'
            : 'linear-gradient(180deg, #000 0%, #000 45%, transparent 100%)',
          maskImage: isToDark
            ? 'linear-gradient(180deg, transparent 0%, #000 55%, #000 100%)'
            : 'linear-gradient(180deg, #000 0%, #000 45%, transparent 100%)',
        }}
      >
        <div className="tb-stars-layer tb-stars-dot-sm absolute inset-0" />
        <div className="tb-stars-layer tb-stars-dot-md absolute inset-0" />
      </div>

      {/* 层 4：地平线光晕（1px 渐变光线 + 24px 辉光；首次入视口自动扫一遍，之后交由滚动驱动） */}
      <div
        className={`absolute inset-x-0 ${
          isToDark ? 'bottom-[14px] md:bottom-[22px]' : 'top-[14px] md:top-[22px]'
        }`}
      >
        <div className="tb-horizon-breathe relative h-[26px] w-full">
          {/* 首次自动扫光一遍（1.2s） */}
          {autoSweepState === 'playing' && (
            <div className="tb-horizon-autosweep absolute inset-0">
              <div
                className="absolute inset-x-[15%] top-1/2 h-[24px] -translate-y-1/2 rounded-full"
                style={{
                  background: `radial-gradient(50% 100% at 50% 50%, ${palette.horizonGlow} 0%, transparent 78%)`,
                  filter: 'blur(6px)',
                }}
              />
              <div
                className="absolute inset-x-[10%] top-1/2 h-[1px] -translate-y-1/2"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${palette.horizonCore} 50%, transparent 100%)`,
                }}
              />
            </div>
          )}

          {/* 滚动 scrub 地平线光线 + 24px 辉光 */}
          <div
            ref={horizonScrollRef}
            className="absolute inset-0"
            style={{
              opacity: isToDark ? 0.3 : 0.85,
              transform: isToDark ? 'translate3d(-52%, 0, 0)' : 'translate3d(0%, 0, 0)',
            }}
          >
            <div
              className="absolute inset-x-[6%] top-1/2 h-[24px] -translate-y-1/2 rounded-full"
              style={{
                background: `radial-gradient(50% 100% at 50% 50%, ${palette.horizonGlow} 0%, transparent 76%)`,
                filter: 'blur(6px)',
              }}
            />
            <div
              className="absolute inset-x-[2%] top-1/2 h-[1px] -translate-y-1/2"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${palette.horizonCore} 48%, transparent 100%)`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
