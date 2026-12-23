import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useViewportActive } from '../../hooks/useViewportActive';
import { usePerfTier } from '../../hooks/usePerfTier';
import {
  getSharedPointer,
  subscribeSharedPointer,
} from '../../utils/sharedPointer';

export interface HeroParticlesProps {
  /** 可选容器引用，用于限定点击涟漪范围 */
  containerRef?: RefObject<HTMLElement | null>;
  /** hero-perimeter：主要分布在容器外围，保持中心文字与图表干净；sandbox：均匀分布用于实验演示 */
  mode?: 'hero-perimeter' | 'sandbox';
  /** sandbox 模式密度 */
  density?: 'sparse' | 'medium';
  /** 外部手动暂停 */
  paused?: boolean;
  /** 是否响应指针/触摸排斥与点击涟漪 */
  interactive?: boolean;
  className?: string;
}

type RGB = readonly [number, number, number];

interface Particle {
  x: number;
  y: number;
  bx: number;
  by: number;
  vx: number;
  vy: number;
  svx: number;
  svy: number;
  r: number;
  alphaDay: number;
  alphaNight: number;
  phase: number;
  dayRgb: RGB;
  nightRgb: RGB;
  trail: Array<{ x: number; y: number }>;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

// 白天低饱和蓝/青灰微粒；夜里柔和星点
const DAY_PALETTE: readonly RGB[] = [
  [79, 123, 184],
  [56, 189, 248],
  [100, 116, 139],
  [124, 111, 224],
];

const NIGHT_PALETTE: readonly RGB[] = [
  [248, 250, 252],
  [186, 230, 253],
  [221, 214, 254],
  [253, 230, 138],
];

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/**
 * 轻量 Canvas 2D 高密度自适应粒子场：
 * - 桌面 hero-perimeter 116 粒（90–140）、窄屏 48 粒（40–60），粒径 1–3px 三档层次 + 呼吸闪烁。
 * - 颜色随整页 --page-darkness 实时插值（白天浅色微粒 → 夜里星点）。
 * - 复用全站唯一 sharedPointer（绝不重复绑定 window listener）：
 *   140px 排斥半径 + 尾迹光晕 + 弹簧回位 + 触屏排斥。
 * - 帧率自适应降密度（连续 30 帧平均耗时 > 24ms 时自动降活跃密度），离屏与切后台暂停。
 */
export function HeroParticles({
  mode = 'hero-perimeter',
  density = 'sparse',
  paused = false,
  interactive = true,
  className = '',
}: HeroParticlesProps) {
  const { ref: canvasWrapRef, isActive: inViewport } = useViewportActive<HTMLDivElement>(0.02);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = useReducedMotionPref();
  const perfTier = usePerfTier();

  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [docHidden, setDocHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  const particlesRef = useRef<Particle[]>([]);
  const ripplesRef = useRef<Ripple[]>([]);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const wrapRectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(
    null
  );
  const activeCountRef = useRef<number>(0);
  const lastDownAtRef = useRef<number>(0);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const compactMq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsCompact(compactMq.matches);
    sync();
    compactMq.addEventListener?.('change', sync);
    return () => compactMq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const onVis = () => setDocHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const baseCount =
    mode === 'hero-perimeter'
      ? isCompact
        ? 48
        : 116
      : density === 'medium'
        ? 36
        : 22;

  const targetCount =
    perfTier === 0
      ? baseCount
      : perfTier === 1
        ? Math.max(16, Math.round(baseCount * 0.5))
        : Math.max(14, Math.round(baseCount * 0.35));

  const allowTrails = perfTier === 0;
  const maxDpr = perfTier >= 1 ? 1.25 : 2;
  const canInteract = interactive && !reduced && !paused && perfTier < 2;
  const shouldAnimate = inViewport && !paused && !docHidden && !reduced && perfTier < 2;

  const seedParticles = (w: number, h: number, count: number) => {
    const list: Particle[] = [];
    const cx = w * 0.5;
    const cy = h * 0.45;
    const rx = w * 0.30;
    const ry = h * 0.28;

    for (let i = 0; i < count; i++) {
      let x = rand(10, Math.max(16, w - 10));
      let y = rand(10, Math.max(16, h - 10));

      if (mode === 'hero-perimeter' && i < Math.round(count * 0.78)) {
        for (let attempt = 0; attempt < 16; attempt++) {
          const tx = rand(10, Math.max(16, w - 10));
          const ty = rand(10, Math.max(16, h - 10));
          const dx = (tx - cx) / (rx || 1);
          const dy = (ty - cy) / (ry || 1);
          if (dx * dx + dy * dy > 1.0) {
            x = tx;
            y = ty;
            break;
          }
        }
      }

      // 粒径 1–3px 三档层次
      const tier = i % 10;
      const r = tier < 5 ? rand(1.0, 1.5) : tier < 8 ? rand(1.6, 2.2) : rand(2.3, 3.0);

      list.push({
        x,
        y,
        bx: x,
        by: y,
        vx: rand(-0.18, 0.18),
        vy: rand(-0.14, 0.14),
        svx: 0,
        svy: 0,
        r,
        alphaDay: rand(0.24, 0.46),
        alphaNight: rand(0.45, 0.88),
        phase: rand(0, Math.PI * 2),
        dayRgb: DAY_PALETTE[i % DAY_PALETTE.length],
        nightRgb: NIGHT_PALETTE[i % NIGHT_PALETTE.length],
        trail: [],
      });
    }
    particlesRef.current = list;
    activeCountRef.current = count;
    if (canvasWrapRef.current) {
      canvasWrapRef.current.dataset.activeParticles = String(count);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const syncRect = () => {
      const rect = wrap.getBoundingClientRect();
      wrapRectRef.current = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      };
      return rect;
    };

    const resize = () => {
      const rect = syncRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      sizeRef.current = { w, h };

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      seedParticles(w, h, targetCount);
    };

    resize();

    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    ro.observe(wrap);

    let scrollRaf = 0;
    const onScrollOrResize = () => {
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0;
          syncRect();
        });
      }
    };
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
      cancelAnimationFrame(resizeRaf);
      cancelAnimationFrame(scrollRaf);
      ro.disconnect();
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetCount, mode, maxDpr]);

  // 订阅全站唯一共享指针（点击生成轻涟漪）
  useEffect(() => {
    if (!canInteract) return;
    return subscribeSharedPointer((ptr) => {
      if (ptr.downAt > lastDownAtRef.current && ptr.active && canvasWrapRef.current) {
        lastDownAtRef.current = ptr.downAt;
        const rect = canvasWrapRef.current.getBoundingClientRect();
        const lx = ptr.x - rect.left;
        const ly = ptr.y - rect.top;
        if (lx >= -10 && lx <= rect.width + 10 && ly >= -10 && ly <= rect.height + 10) {
          ripplesRef.current.push({
            x: lx,
            y: ly,
            radius: 4,
            maxRadius: mode === 'sandbox' ? 84 : 96,
            alpha: 0.34,
          });
          if (ripplesRef.current.length > 5) {
            ripplesRef.current.shift();
          }
        }
      }
    });
  }, [canInteract, mode, canvasWrapRef]);

  // 绘制循环（自适应帧率监测 + 140px 排斥 + 尾迹光晕 + 阻尼弹簧回位）
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const repelRadius = mode === 'sandbox' ? 110 : 140;
    const repelRadiusSq = repelRadius * repelRadius;
    const springK = 0.065;
    const damping = 0.82;

    const drawFrame = (advance: boolean, nowMs: number) => {
      const { w, h } = sizeRef.current;
      if (w <= 0 || h <= 0) return;

      ctx.clearRect(0, 0, w, h);

      const rawDark =
        typeof document !== 'undefined'
          ? parseFloat(document.documentElement.dataset.pageDarkness || '0')
          : 0;
      const darkP = Number.isFinite(rawDark) ? Math.max(0, Math.min(1, rawDark)) : 0;
      const timeSec = nowMs * 0.001;

      const wrapRect = canInteract ? wrapRectRef.current : null;
      const shared = getSharedPointer();
      const ptrActive = Boolean(canInteract && shared.active && wrapRect);
      const ptrX = wrapRect ? shared.x - wrapRect.left : -9999;
      const ptrY = wrapRect ? shared.y - wrapRect.top : -9999;

      const list = particlesRef.current;
      const drawLimit = Math.min(list.length, activeCountRef.current || list.length);

      for (let i = 0; i < drawLimit; i++) {
        const p = list[i];

        if (advance) {
          p.bx += p.vx;
          p.by += p.vy;

          if (p.bx < 8 || p.bx > w - 8) p.vx *= -1;
          if (p.by < 8 || p.by > h - 8) p.vy *= -1;

          // 目标点默认回归基准位置，指针/触摸进入 140px 半径时施加排斥
          let tx = p.bx;
          let ty = p.by;
          let repelled = false;

          if (ptrActive) {
            const dx = p.bx - ptrX;
            const dy = p.by - ptrY;
            const distSq = dx * dx + dy * dy;
            if (distSq > 0.01 && distSq < repelRadiusSq) {
              const dist = Math.sqrt(distSq);
              const strength = 1 - dist / repelRadius;
              const push = strength * strength * (mode === 'sandbox' ? 38 : 54);
              tx += (dx / dist) * push;
              ty += (dy / dist) * push;
              repelled = true;
            }
          }

          // 阻尼弹簧积分
          const ax = (tx - p.x) * springK;
          const ay = (ty - p.y) * springK;
          p.svx = (p.svx + ax) * damping;
          p.svy = (p.svy + ay) * damping;
          p.x += p.svx;
          p.y += p.svy;

          if (allowTrails) {
            const speed = Math.hypot(p.svx, p.svy);
            const disp = Math.hypot(p.x - p.bx, p.y - p.by);
            if (repelled || speed > 0.35 || disp > 3.5) {
              p.trail.push({ x: p.x, y: p.y });
              if (p.trail.length > 6) p.trail.shift();
            } else if (p.trail.length > 0) {
              p.trail.shift();
            }
          } else if (p.trail.length > 0) {
            p.trail.length = 0;
          }
        }

        const rCol = lerpChannel(p.dayRgb[0], p.nightRgb[0], darkP);
        const gCol = lerpChannel(p.dayRgb[1], p.nightRgb[1], darkP);
        const bCol = lerpChannel(p.dayRgb[2], p.nightRgb[2], darkP);
        const twinkle = 0.72 + 0.28 * Math.sin(timeSec * (1.2 + (i % 5) * 0.25) + p.phase);
        const baseAlpha = p.alphaDay + (p.alphaNight - p.alphaDay) * darkP;
        const finalAlpha = Math.min(1, baseAlpha * twinkle);

        // 排斥尾迹光晕（仅在 Tier 0 且产生偏移/速度时绘制，静止零开销）
        if (allowTrails && p.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let t = 1; t < p.trail.length; t++) {
            ctx.lineTo(p.trail[t].x, p.trail[t].y);
          }
          ctx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${(finalAlpha * 0.42).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.9, p.r * 0.72);
          ctx.lineCap = 'round';
          ctx.stroke();

          // 柔和微光晕
          ctx.globalAlpha = finalAlpha * 0.26;
          ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.7, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = finalAlpha;
        ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 沙盒模式下绘制极轻邻近连线
      if (mode === 'sandbox') {
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = '#64748b';
        for (let i = 0; i < drawLimit; i++) {
          for (let j = i + 1; j < drawLimit; j++) {
            const dx = list[i].x - list[j].x;
            const dy = list[i].y - list[j].y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 68 * 68) {
              const d = Math.sqrt(d2);
              ctx.globalAlpha = (1 - d / 68) * 0.14;
              ctx.beginPath();
              ctx.moveTo(list[i].x, list[i].y);
              ctx.lineTo(list[j].x, list[j].y);
              ctx.stroke();
            }
          }
        }
      }

      // 轻柔点击涟漪
      if (advance && ripplesRef.current.length > 0) {
        const nextRipples: Ripple[] = [];
        for (let i = 0; i < ripplesRef.current.length; i++) {
          const rp = ripplesRef.current[i];
          rp.radius += 2.1;
          rp.alpha *= 0.935;
          if (rp.radius < rp.maxRadius && rp.alpha > 0.015) {
            ctx.globalAlpha = rp.alpha;
            ctx.strokeStyle = `rgb(${lerpChannel(0, 186, darkP)}, ${lerpChannel(113, 230, darkP)}, ${lerpChannel(227, 253, darkP)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
            ctx.stroke();
            nextRipples.push(rp);
          }
        }
        ripplesRef.current = nextRipples;
      }

      ctx.globalAlpha = 1;
    };

    drawFrame(false, performance.now());

    if (!shouldAnimate) return;

    const loop = (now: number) => {
      drawFrame(true, now);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [shouldAnimate, canInteract, allowTrails, mode, targetCount, canvasWrapRef]);

  return (
    <div
      ref={canvasWrapRef}
      aria-hidden="true"
      data-hero-particles="ready"
      data-particles-active={shouldAnimate ? 'true' : 'false'}
      data-particle-count={targetCount}
      data-active-particles={targetCount}
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
