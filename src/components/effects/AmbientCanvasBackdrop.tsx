import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { usePerfTier } from '../../hooks/usePerfTier';
import { applyPageDarknessToRoot } from '../../utils/pageDarkness';
import { subscribeSharedPointer } from '../../utils/sharedPointer';

const REST_X = 74;
const REST_Y = 22;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function segment(p: number, start: number, end: number): number {
  return clamp01((p - start) / Math.max(0.0001, end - start));
}

/**
 * 全局层次背景 + 全屏星点层 + 整页滚动明暗驱动器：
 * - 以 #featured 进入/离开视口作为单一进度源（桌面 82vh，窄屏 68vh），
 *   实时写入 --page-bg / --page-fg / --page-muted / --page-accent / --page-border 等 CSS 变量。
 * - 整页一起黑下去、再一起白出来；星点随变暗在全屏逐渐浮出，反向滚动全部倒放。
 * - 桌面鼠标聚光（560px，透明度随明暗插值且暗色阶段略强）与 HeroParticles 共用同一套 sharedPointer 监听。
 */
export function AmbientCanvasBackdrop() {
  const reduced = useReducedMotionPref();
  const perfTier = usePerfTier();
  const { pathname } = useLocation();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const gridMistRef = useRef<HTMLDivElement | null>(null);
  const dotGridRef = useRef<HTMLDivElement | null>(null);
  const starsRef = useRef<HTMLDivElement | null>(null);
  const spotRef = useRef<HTMLDivElement | null>(null);
  const [pointerState, setPointerState] = useState<'active' | 'rest'>('rest');
  const [docHidden, setDocHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  const darknessRef = useRef(0);
  const targetRef = useRef({ x: REST_X, y: REST_Y, active: false });
  const currentRef = useRef({ x: REST_X, y: REST_Y, opacity: 0.07 });
  const rafRef = useRef<number>(0);
  const scrollRafRef = useRef<number>(0);
  const activeFlagRef = useRef(false);

  const computeSpotTargetOpacity = (active: boolean, p: number) => {
    // 3A 分工：在 Hero/队列区（页面顶部且处于浅底）自动减淡底层鼠标聚光，避免与 Gemini 流光叠加
    const inHeroArea =
      typeof window !== 'undefined' && window.scrollY < 760 && p < 0.15;
    if (inHeroArea) {
      return active ? 0.048 : 0.025;
    }
    const restOp = 0.08 + p * 0.04; // 白天 0.08 → 夜晚 0.12
    const activeOp = 0.11 + p * 0.07; // 白天 0.11 → 夜晚 0.18
    return active ? activeOp : restOp;
  };

  // 整页滚动暗度驱动器（以 #featured top / bottom 为进出进度源）
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateDarkness = () => {
      scrollRafRef.current = 0;
      const featured = document.getElementById('featured');
      if (!featured) {
        darknessRef.current = 0;
        applyPageDarknessToRoot(0);
        if (gridMistRef.current) gridMistRef.current.style.opacity = '1';
        if (dotGridRef.current) dotGridRef.current.style.opacity = '0.88';
        if (starsRef.current) starsRef.current.style.opacity = '0';
        if (rootRef.current) {
          rootRef.current.style.setProperty(
            '--ambient-glow-opacity',
            computeSpotTargetOpacity(targetRef.current.active, 0).toFixed(3)
          );
        }
        return;
      }

      const rect = featured.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const isMobile = window.innerWidth < 768;

      const enterStart = vh * (isMobile ? 0.96 : 1.02);
      const enterEnd = vh * (isMobile ? 0.28 : 0.2);
      const enterP = clamp01((enterStart - rect.top) / Math.max(1, enterStart - enterEnd));

      const exitStart = vh * (isMobile ? 0.96 : 1.02);
      const exitEnd = vh * (isMobile ? 0.28 : 0.2);
      const exitP = clamp01((exitStart - rect.bottom) / Math.max(1, exitStart - exitEnd));

      const p = clamp01(enterP * (1 - exitP));
      darknessRef.current = p;
      applyPageDarknessToRoot(p);

      if (gridMistRef.current) {
        gridMistRef.current.style.opacity = (1 - p * 0.62).toFixed(3);
      }
      if (dotGridRef.current) {
        dotGridRef.current.style.opacity = ((1 - p) * 0.88).toFixed(3);
      }
      if (starsRef.current) {
        const starOpacity = segment(p, 0.22, 0.88) * 0.72;
        starsRef.current.style.opacity = starOpacity.toFixed(3);
      }
      if (rootRef.current && !isMobile) {
        const nextOp = computeSpotTargetOpacity(targetRef.current.active, p);
        currentRef.current.opacity = nextOp;
        rootRef.current.style.setProperty('--ambient-glow-opacity', nextOp.toFixed(3));
      }
    };

    const schedule = () => {
      if (!scrollRafRef.current) {
        scrollRafRef.current = requestAnimationFrame(updateDarkness);
      }
    };

    updateDarkness();
    // 路由切换时延迟一帧兜底同步，确保目标页 DOM 已就位
    const routeRaf = requestAnimationFrame(updateDarkness);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      cancelAnimationFrame(routeRaf);
      if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [pathname]);

  // 桌面端鼠标聚光响应（同源订阅 sharedPointer + 纯 GPU translate3d 移动预绘光斑，零全屏重绘）
  useEffect(() => {
    const el = rootRef.current;
    const spot = spotRef.current;
    if (!el) return;

    const placeSpot = (pctX: number, pctY: number, opacity: number) => {
      el.style.setProperty('--ambient-glow-opacity', opacity.toFixed(3));
      if (spot && typeof window !== 'undefined') {
        const px = (pctX / 100) * window.innerWidth;
        const py = (pctY / 100) * window.innerHeight;
        spot.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate3d(-50%, -50%, 0)`;
      }
    };

    placeSpot(REST_X, REST_Y, 0.07);

    if (reduced || perfTier >= 1 || typeof window === 'undefined' || !window.matchMedia) {
      if (perfTier >= 1) {
        placeSpot(REST_X, REST_Y, 0.05);
      }
      return;
    }

    const mq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)');
    if (!mq.matches) {
      el.style.setProperty('--ambient-glow-opacity', '0');
      return;
    }

    const applyVars = () => {
      const c = currentRef.current;
      placeSpot(c.x, c.y, c.opacity);
    };

    const tick = () => {
      const c = currentRef.current;
      const t = targetRef.current;
      const tOpacity = computeSpotTargetOpacity(t.active, darknessRef.current);
      const dx = t.x - c.x;
      const dy = t.y - c.y;
      const doVal = tOpacity - c.opacity;

      c.x += dx * 0.09;
      c.y += dy * 0.09;
      c.opacity += doVal * 0.09;
      applyVars();

      if (Math.abs(dx) < 0.06 && Math.abs(dy) < 0.06 && Math.abs(doVal) < 0.005) {
        c.x = t.x;
        c.y = t.y;
        c.opacity = tOpacity;
        applyVars();
        rafRef.current = 0;
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    const ensureRunning = () => {
      if (!rafRef.current && !document.hidden) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    const setActive = (next: boolean) => {
      if (activeFlagRef.current !== next) {
        activeFlagRef.current = next;
        setPointerState(next ? 'active' : 'rest');
      }
    };

    const unsubscribe = subscribeSharedPointer((ptr) => {
      if (ptr.pointerType !== 'mouse') return;
      if (ptr.active) {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        targetRef.current = {
          x: Math.max(0, Math.min(100, (ptr.x / w) * 100)),
          y: Math.max(0, Math.min(100, (ptr.y / h) * 100)),
          active: true,
        };
        setActive(true);
      } else {
        targetRef.current = { x: REST_X, y: REST_Y, active: false };
        setActive(false);
      }
      ensureRunning();
    });

    const onVisibilityChange = () => {
      setDocHidden(document.hidden);
      if (document.hidden && rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      unsubscribe();
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [reduced, perfTier]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-ambient-backdrop="ready"
      data-ambient-pointer={pointerState}
      data-backdrop-hidden={docHidden ? 'true' : 'false'}
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ backgroundColor: 'var(--page-bg)' }}
    >
      {/* 层 1：恢复完整近白底渐层 + 低饱和渐变网格 + 3 处动态光雾（叠加在 --page-bg 之上） */}
      <div
        ref={gridMistRef}
        className="absolute inset-0"
        style={{
          background: [
            'linear-gradient(to right, rgba(29, 30, 38, 0.032) 1px, transparent 1px)',
            'linear-gradient(to bottom, rgba(29, 30, 38, 0.032) 1px, transparent 1px)',
            'radial-gradient(ellipse 56% 38% at 8% 8%, var(--glow-a) 0%, transparent 72%)',
            'radial-gradient(ellipse 50% 38% at 94% 12%, var(--glow-b) 0%, transparent 72%)',
            'radial-gradient(ellipse 46% 32% at 62% 58%, var(--glow-c) 0%, transparent 74%)',
            'linear-gradient(160deg, rgba(251,251,248,0.86) 0%, rgba(245,245,242,0.72) 52%, rgba(248,247,244,0.82) 100%)',
          ].join(', '),
          backgroundSize: '48px 48px, 48px 48px, 100% 100%, 100% 100%, 100% 100%, 100% 100%',
        }}
      />

      {/* 层 2A：白天细点阵纹理（随变暗渐隐） */}
      <div
        ref={dotGridRef}
        className="absolute inset-0"
        style={{
          opacity: 0.88,
          backgroundImage:
            'radial-gradient(rgba(29, 29, 31, 0.055) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          WebkitMaskImage:
            'radial-gradient(ellipse 84% 72% at 50% 34%, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.75) 100%)',
          maskImage:
            'radial-gradient(ellipse 84% 72% at 50% 34%, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.75) 100%)',
        }}
      />

      {/* 层 2B：全屏星点层（随整页变暗 0.22→0.88 在全屏逐渐浮出） */}
      <div
        ref={starsRef}
        className="page-stars-field absolute inset-0"
        style={{ opacity: 0 }}
      />

      {/* 鼠标聚光层：预绘固定尺寸光斑 + 纯 GPU translate3d 位移（消除全屏 radial-gradient 重绘） */}
      <div
        className="absolute inset-0 hidden transition-opacity duration-300 md:block"
        style={{ opacity: 'var(--ambient-glow-opacity, 0.07)' }}
      >
        <div
          ref={spotRef}
          className="absolute left-0 top-0 h-[1120px] w-[1120px] rounded-full will-change-transform"
          style={{
            transform: 'translate3d(74vw, 22vh, 0) translate3d(-50%, -50%, 0)',
            background:
              'radial-gradient(circle, rgba(96, 165, 250, 0.92) 0%, rgba(139, 92, 246, 0.58) 44%, transparent 72%)',
          }}
        />
      </div>
    </div>
  );
}
