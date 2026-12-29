import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { usePerfTier } from '../../hooks/usePerfTier';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { PukeyMotionCover } from '../covers/PukeyMotionCover';
import { StockSimMotionCover } from '../covers/StockSimMotionCover';
import { AkinaDriftMotionCover } from '../covers/AkinaDriftMotionCover';
import { NeonRainMotionCover } from '../covers/NeonRainMotionCover';
import { StockRevealSvgPreview } from '../showcase/StockRevealSvgPreview';
import { StageBorderBeam } from '../ui/StageBorderBeam';
import { SlidingNumber } from '../motion/SlidingNumber';

const ROTATION_MS = 8000;
const MANUAL_HOLD_MS = 12000;

interface HeroSlideItem {
  slug: 'neon-rain' | 'akina-01-drift' | 'bistros-tavern' | 'pukey-auto-drink' | 'stock-price-reveal' | 'stock-sim-game';
  heroTheme: 'neon' | 'akina' | 'tavern' | 'demon' | 'stock' | 'sim';
  kicker: string;
  effectLabel: string;
  title: string;
  zhNote: string;
  to: string;
  borderClass: string;
  accentBar: string;
}

const HERO_SLIDES: HeroSlideItem[] = [
  {
    slug: 'neon-rain',
    heroTheme: 'neon',
    kicker: 'WEB 3D · 4K RHYTHM',
    effectLabel: 'ARRIVAL · Neon laser',
    title: 'NEON RAIN',
    zhNote: '雨夜一闪 · 11 首曲库 · 60/120Hz',
    to: '/play/neon-rain',
    borderClass: 'border-sky-300/45',
    accentBar: 'bg-sky-400',
  },
  {
    slug: 'akina-01-drift',
    heroTheme: 'akina',
    kicker: 'WEB 3D · THREE.JS',
    effectLabel: 'ARRIVAL · Night drift',
    title: 'AKINA 01',
    zhNote: '雨夜漂移环线 · 6 车实车',
    to: '/play/akina-01-drift',
    borderClass: 'border-[#ff876b]/45',
    accentBar: 'bg-[#ff6b52]',
  },
  {
    slug: 'bistros-tavern',
    heroTheme: 'tavern',
    kicker: 'SELECTED · HOMEPAGE',
    effectLabel: 'ARRIVAL · Warm light',
    title: "Bistro's Tavern",
    zhNote: '像素个人小酒馆',
    to: '/play/bistros-tavern',
    borderClass: 'border-violet-300/40',
    accentBar: 'bg-violet-500',
  },
  {
    slug: 'pukey-auto-drink',
    heroTheme: 'demon',
    kicker: 'WEBVIEW2 · VISION',
    effectLabel: 'ARRIVAL · Amber rise',
    title: 'Demon Bar',
    zhNote: '酒诡 Pukey 桌面工具',
    to: '/play/pukey-auto-drink',
    borderClass: 'border-[#e5b887]/40',
    accentBar: 'bg-[#c59259]',
  },
  {
    slug: 'stock-price-reveal',
    heroTheme: 'stock',
    kicker: 'DATA VIZ · CANVAS 2D',
    effectLabel: 'ARRIVAL · Line draw',
    title: 'Stock Reveal',
    zhNote: '真实行情走势揭晓',
    to: '/play/stock-price-reveal',
    borderClass: 'border-sky-300/40',
    accentBar: 'bg-[#0071e3]',
  },
  {
    slug: 'stock-sim-game',
    heroTheme: 'sim',
    kicker: 'SIMULATION · CASH GAME',
    effectLabel: 'ARRIVAL · Event sim',
    title: 'Market Sim',
    zhNote: '虚拟行情模拟交易',
    to: '/play/stock-sim-game',
    borderClass: 'border-teal-300/40',
    accentBar: 'bg-teal-500',
  },
];

interface HeroMosaicStageProps {
  inViewport: boolean;
}

type PauseReason =
  | 'none'
  | 'offscreen'
  | 'hidden'
  | 'blur'
  | 'manual'
  | 'manual-hold'
  | 'hover'
  | 'focus';

/**
 * 首屏 4 件真实精选作品轮换主舞台：
 * - Tavern、Demon Bar (Pukey)、Stock Reveal、Market Sim 轮流进入主视觉位。
 * - 切换时同步更新 `document.body.dataset.hero`，驱动全局近白光雾柔和过渡。
 * - 每件作品入场播放贴合内容的短动画；下方双列反向弧线队列由 MovingIndexRail 独立承接。
 */
export function HeroMosaicStage({ inViewport }: HeroMosaicStageProps) {
  const reduced = useReducedMotionPref();
  const perfTier = usePerfTier();
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [manualPaused, setManualPaused] = useState(false);
  const [holdUntil, setHoldUntil] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedWithin, setIsFocusedWithin] = useState(false);
  const [docHidden, setDocHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [winFocused, setWinFocused] = useState(() =>
    typeof document !== 'undefined' ? document.hasFocus() : true
  );
  const [finePointer, setFinePointer] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const mediaParallaxRef = useRef<HTMLDivElement | null>(null);
  const fgRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const progressBarRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const elapsedRef = useRef(0);
  const tiltTargetRef = useRef({ rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 });
  const tiltCurrentRef = useRef({ rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 });
  const tiltRafRef = useRef<number>(0);

  // 同步当前主图主题到 body[data-hero]，驱动全站近白光雾柔光色平滑过渡
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.dataset.hero = HERO_SLIDES[activeIndex].heroTheme;
    return () => {
      delete document.body.dataset.hero;
    };
  }, [activeIndex]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setFinePointer(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const onVisibility = () => setDocHidden(document.hidden);
    const onFocus = () => setWinFocused(true);
    const onBlur = () => setWinFocused(false);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // 暂缓计时结束后自动恢复
  useEffect(() => {
    if (holdUntil <= Date.now()) return;
    const ms = Math.max(0, holdUntil - Date.now());
    const timer = window.setTimeout(() => setHoldUntil(0), ms + 20);
    return () => window.clearTimeout(timer);
  }, [holdUntil]);

  const inManualHold = holdUntil > Date.now();

  const pauseReason: PauseReason = !inViewport
    ? 'offscreen'
    : docHidden
      ? 'hidden'
      : !winFocused
        ? 'blur'
        : manualPaused
          ? 'manual'
          : isHovered
            ? 'hover'
            : isFocusedWithin
              ? 'focus'
              : inManualHold
                ? 'manual-hold'
                : 'none';

  const autoRunning = pauseReason === 'none';
  const idleActive = inViewport && !docHidden && !manualPaused;

  const paintProgress = useCallback((idx: number, ratio: number) => {
    for (let i = 0; i < HERO_SLIDES.length; i += 1) {
      const el = progressBarRefs.current[i];
      if (!el) continue;
      if (i === idx) {
        el.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio)).toFixed(4)})`;
      } else {
        el.style.transform = i < idx ? 'scaleX(1)' : 'scaleX(0)';
      }
    }
  }, []);

  useEffect(() => {
    paintProgress(activeIndex, elapsedRef.current / ROTATION_MS);
  }, [activeIndex, paintProgress]);

  useEffect(() => {
    if (!autoRunning) return;

    let raf = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(now - lastNow, 50);
      lastNow = now;
      elapsedRef.current += dt;

      if (elapsedRef.current >= ROTATION_MS) {
        elapsedRef.current = 0;
        setDirection(1);
        setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
        return;
      }

      paintProgress(activeIndex, elapsedRef.current / ROTATION_MS);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoRunning, activeIndex, paintProgress]);

  const selectSlide = useCallback(
    (nextIndex: number, dir?: 1 | -1) => {
      const normalized = (nextIndex + HERO_SLIDES.length) % HERO_SLIDES.length;
      if (dir) {
        setDirection(dir);
      } else {
        setDirection(normalized >= activeIndex ? 1 : -1);
      }
      elapsedRef.current = 0;
      setActiveIndex(normalized);
      setHoldUntil(Date.now() + MANUAL_HOLD_MS);
      paintProgress(normalized, 0);
    },
    [activeIndex, paintProgress]
  );

  const toggleAutoPlay = useCallback(() => {
    setHoldUntil(0);
    setManualPaused((prev) => !prev);
  }, []);

  // 主图 ±5° 3D 深度与内部小幅 Z 视差（Tier 2 流畅优先档自动关闭 3D 退回平面）
  const canTilt = finePointer && !reduced && inViewport && perfTier < 2;

  const writeTiltDom = useCallback((c: typeof tiltCurrentRef.current) => {
    if (tiltRef.current) {
      tiltRef.current.style.transform = `rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg)`;
    }
    if (mediaParallaxRef.current) {
      mediaParallaxRef.current.style.transform = `translate3d(${(-c.nx * 3.5).toFixed(2)}px, ${(-c.ny * 2.8).toFixed(2)}px, 0px)`;
    }
    if (fgRef.current) {
      fgRef.current.style.transform = `translate3d(${(c.nx * 5).toFixed(2)}px, ${(c.ny * 3.5).toFixed(2)}px, 24px)`;
    }
    if (glowRef.current) {
      glowRef.current.style.setProperty('--hm-gx', `${c.gx.toFixed(1)}%`);
      glowRef.current.style.setProperty('--hm-gy', `${c.gy.toFixed(1)}%`);
      glowRef.current.style.setProperty('--hm-glow', c.glow.toFixed(3));
    }
    if (stageRef.current) {
      stageRef.current.dataset.heroTiltRx = c.rx.toFixed(2);
      stageRef.current.dataset.heroTiltRy = c.ry.toFixed(2);
    }
  }, []);

  const stopTilt = useCallback(() => {
    if (tiltRafRef.current) {
      cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = 0;
    }
    tiltTargetRef.current = { rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 };
    tiltCurrentRef.current = { rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 };
    writeTiltDom(tiltCurrentRef.current);
  }, [writeTiltDom]);

  useEffect(() => {
    if (!canTilt) stopTilt();
    return () => {
      if (tiltRafRef.current) cancelAnimationFrame(tiltRafRef.current);
    };
  }, [canTilt, stopTilt]);

  const startTiltLoop = useCallback(() => {
    if (tiltRafRef.current || !canTilt) return;
    const tick = () => {
      const c = tiltCurrentRef.current;
      const t = tiltTargetRef.current;
      const k = 0.12;
      c.rx += (t.rx - c.rx) * k;
      c.ry += (t.ry - c.ry) * k;
      c.nx += (t.nx - c.nx) * k;
      c.ny += (t.ny - c.ny) * k;
      c.gx += (t.gx - c.gx) * 0.16;
      c.gy += (t.gy - c.gy) * 0.16;
      c.glow += (t.glow - c.glow) * 0.14;

      const done =
        Math.abs(t.rx - c.rx) < 0.025 &&
        Math.abs(t.ry - c.ry) < 0.025 &&
        Math.abs(t.glow - c.glow) < 0.01;

      if (done) {
        c.rx = t.rx;
        c.ry = t.ry;
        c.nx = t.nx;
        c.ny = t.ny;
        c.glow = t.glow;
        writeTiltDom(c);
        tiltRafRef.current = 0;
        return;
      }

      writeTiltDom(c);
      tiltRafRef.current = requestAnimationFrame(tick);
    };
    tiltRafRef.current = requestAnimationFrame(tick);
  }, [canTilt, writeTiltDom]);

  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!canTilt || e.pointerType !== 'mouse' || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1)));
      const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / (rect.height || 1)));
      const nx = (px - 0.5) * 2;
      const ny = (py - 0.5) * 2;
      tiltTargetRef.current = {
        rx: -ny * 5,
        ry: nx * 5,
        nx,
        ny,
        gx: px * 100,
        gy: py * 100,
        glow: 1,
      };
      startTiltLoop();
    },
    [canTilt, startTiltLoop]
  );

  const handleStagePointerLeave = useCallback(() => {
    if (!canTilt) return;
    tiltTargetRef.current = { rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 };
    startTiltLoop();
  }, [canTilt, startTiltLoop]);

  const activeSlide = HERO_SLIDES[activeIndex];

  const renderMainVisual = (slug: HeroSlideItem['slug']) => {
    if (slug === 'neon-rain') {
      return (
        <div className="hero-arrive-neon relative h-full w-full overflow-hidden bg-[#070d18]">
          <NeonRainMotionCover playReveal hideFooter inHero />
        </div>
      );
    }
    if (slug === 'akina-01-drift') {
      return (
        <div className="hero-arrive-akina relative h-full w-full overflow-hidden bg-[#07101c]">
          <AkinaDriftMotionCover playReveal hideFooter inHero />
        </div>
      );
    }
    if (slug === 'bistros-tavern') {
      return (
        <div className="hero-arrive-warm relative h-full w-full overflow-hidden bg-[#1a1822]">
          <img
            src="/images/covers/bistros-tavern-hero.webp"
            srcSet="/images/covers/bistros-tavern-800.webp 800w, /images/covers/bistros-tavern-hero.webp 1600w"
            sizes="(max-width: 640px) 100vw, 960px"
            alt="Bistro's Tavern pixel art homepage"
            loading="eager"
            decoding="async"
            className="pixel-art-crisp h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="hero-tavern-glow pointer-events-none absolute inset-0"
          />
        </div>
      );
    }
    if (slug === 'pukey-auto-drink') {
      return (
        <div className="hero-arrive-amber relative h-full w-full overflow-hidden bg-[#140d11]">
          <div className="hero-pukey-float h-full w-full">
            <PukeyMotionCover playReveal hideBottomText />
          </div>
          <span
            aria-hidden="true"
            className="hero-pukey-rare-scan pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px]"
          />
        </div>
      );
    }
    if (slug === 'stock-sim-game') {
      return (
        <div className="hero-arrive-sim relative h-full w-full overflow-hidden bg-[#08131b]">
          <StockSimMotionCover playReveal hideFooter />
        </div>
      );
    }
    return <StockRevealSvgPreview playReveal idlePulse hideDates />;
  };

  return (
    <div
      data-hero-carousel="ready"
      data-hero-active-slug={activeSlide.slug}
      data-hero-auto-running={autoRunning ? 'true' : 'false'}
      data-hero-pause-reason={pauseReason}
      data-hero-idle={idleActive ? 'true' : 'false'}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => {
        setIsHovered(false);
        handleStagePointerLeave();
      }}
      onFocusCapture={() => setIsFocusedWithin(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusedWithin(false);
        }
      }}
      onTouchStart={() => setHoldUntil(Date.now() + MANUAL_HOLD_MS)}
      className="space-y-3.5"
    >
      {/* 1. 大主视觉 3D 舞台（全站唯一低强度 Beam 绕边，strength 约 0.35，一圈 7s，颜色随头图） */}
      <div
        ref={stageRef}
        data-hero-tilt-rx="0.00"
        data-hero-tilt-ry="0.00"
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
        className="relative w-full"
        style={{ perspective: finePointer && !reduced ? '1000px' : undefined }}
      >
        <div
          ref={tiltRef}
          className="relative aspect-[16/10] w-full rounded-[22px]"
          style={{
            transformStyle: finePointer && !reduced ? 'preserve-3d' : undefined,
            transform: 'rotateX(0deg) rotateY(0deg)',
          }}
        >
          <StageBorderBeam
            accentTheme={activeSlide.heroTheme}
            active={inViewport && !docHidden && perfTier < 2}
            hovered={isHovered}
            radiusClass="rounded-[22px]"
            className={`h-full w-full border bg-[#121520] shadow-[0_24px_56px_rgba(43,40,70,0.18)] transition-colors duration-200 ${activeSlide.borderClass}`}
          >
          {/* 主视觉画面层（Z=0px + 入场 400ms / 退场 200ms 分层遮罩交接） */}
          <div className="relative h-full w-full overflow-hidden rounded-[21px]">
            <div ref={mediaParallaxRef} className="h-full w-full">
              <AnimatePresence initial={false} custom={direction}>
                <motion.div
                  key={activeSlide.slug}
                  custom={direction}
                  initial={
                    reduced
                      ? false
                      : {
                          clipPath:
                            direction > 0
                              ? 'inset(0% 0% 0% 100% round 20px)'
                              : 'inset(0% 100% 0% 0% round 20px)',
                          opacity: 0.45,
                          scale: 1.045,
                          rotateY: direction > 0 ? -5 : 5,
                        }
                  }
                  animate={{
                    clipPath: 'inset(0% 0% 0% 0% round 20px)',
                    opacity: 1,
                    scale: 1,
                    rotateY: 0,
                    transition: { duration: 0.4, ease: [0, 0, 0.3, 1] },
                  }}
                  exit={
                    reduced
                      ? undefined
                      : {
                          opacity: 0,
                          scale: 0.96,
                          x: direction > 0 ? -16 : 16,
                          rotateY: direction > 0 ? 4 : -4,
                          transition: { duration: 0.2, ease: [0.2, 0, 0.38, 0.9] },
                        }
                  }
                  className="absolute inset-0 h-full w-full"
                >
                  {renderMainVisual(activeSlide.slug)}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* 柔和镜面聚光层（Z=+14px） */}
          <div
            ref={glowRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[21px]"
            style={
              {
                transform: finePointer && !reduced ? 'translateZ(14px)' : undefined,
                '--hm-gx': '50%',
                '--hm-gy': '50%',
                '--hm-glow': '0',
              } as React.CSSProperties
            }
          >
            {finePointer && !reduced && (
              <div
                className="absolute inset-0"
                style={{
                  opacity: 'var(--hm-glow)',
                  background:
                    'radial-gradient(360px circle at var(--hm-gx) var(--hm-gy), rgba(255,255,255,0.18), transparent 65%)',
                }}
              />
            )}
          </div>

          {/* 顶部角标：Featured + SlidingNumber 逐位滚动编号 */}
          <div className="pointer-events-none absolute inset-x-3.5 top-3.5 z-20 flex items-center justify-between text-[10px] font-medium tracking-[0.12em] text-white sm:inset-x-4 sm:top-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0b0e16]/72 px-2.5 py-1 backdrop-blur-md">
              <span className={`h-1.5 w-1.5 rounded-full ${activeSlide.accentBar}`} />
              <span>FEATURED ·</span>
              <SlidingNumber value={activeIndex + 1} padStart={2} />
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0b0e16]/72 px-2.5 py-1 backdrop-blur-md">
              <SlidingNumber value={activeIndex + 1} padStart={2} />
              <span className="text-white/75">/ 0{HERO_SLIDES.length}</span>
            </span>
          </div>

          {/* 底部前景信息与直达入口（Z=+24px） */}
          <div
            ref={fgRef}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 rounded-b-[21px] bg-gradient-to-t from-[#0b0e16]/90 via-[#0b0e16]/48 to-transparent px-4 pb-4 pt-10"
            style={{
              transform: finePointer && !reduced ? 'translate3d(0px, 0px, 24px)' : undefined,
            }}
          >
            <div className="min-w-0">
              <div className="hidden items-center gap-2 text-[10px] font-medium tracking-[0.12em] text-white/85 sm:flex">
                <span>{activeSlide.kicker}</span>
                <span className="h-2.5 w-px bg-white/30" />
                <span>{activeSlide.effectLabel}</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2 truncate">
                <span className="text-[18px] font-medium tracking-tight text-white sm:text-[22px]">
                  {activeSlide.title}
                </span>
                <span className="hidden truncate text-[11.5px] text-white/80 sm:inline">
                  {activeSlide.zhNote}
                </span>
              </div>
            </div>

            <Link
              to={activeSlide.to}
              className="btn-interactive pointer-events-auto inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full bg-white/95 px-3.5 text-[12px] font-medium text-[#1d1e26] shadow-sm hover:bg-white"
            >
              <span>Open</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          </StageBorderBeam>
        </div>
      </div>

      {/* 2. 4 段进度圆点条与前后/暂停控件 */}
      <div className="flex items-center gap-2.5 px-0.5">
        <div
          role="group"
          aria-label="Select featured hero work"
          className="flex flex-1 items-center gap-1.5"
        >
          {HERO_SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.slug}
                type="button"
                aria-label={`Show ${slide.title}`}
                aria-pressed={isActive}
                onClick={() => selectSlide(idx)}
                className="group flex h-7 flex-1 cursor-pointer items-center focus-visible:rounded-full"
              >
                <span className="relative block h-1.5 w-full overflow-hidden rounded-full bg-black/[0.1]">
                  <span
                    ref={(el) => {
                      progressBarRefs.current[idx] = el;
                    }}
                    className={`block h-full w-full origin-left ${slide.accentBar} transition-opacity ${
                      isActive ? 'opacity-100' : 'opacity-40 group-hover:opacity-75'
                    }`}
                    style={{ transform: idx < activeIndex ? 'scaleX(1)' : 'scaleX(0)' }}
                  />
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Previous featured project"
            onClick={() => selectSlide(activeIndex - 1, -1)}
            className="btn-interactive inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/[0.1] bg-white/85 text-[#1d1e26] hover:bg-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={manualPaused ? 'Resume hero rotation' : 'Pause hero rotation'}
            aria-pressed={manualPaused}
            onClick={toggleAutoPlay}
            className="btn-interactive inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/[0.1] bg-white/85 text-[#1d1e26] hover:bg-white"
          >
            {manualPaused ? (
              <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            aria-label="Next featured project"
            onClick={() => selectSlide(activeIndex + 1, 1)}
            className="btn-interactive inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/[0.1] bg-white/85 text-[#1d1e26] hover:bg-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
