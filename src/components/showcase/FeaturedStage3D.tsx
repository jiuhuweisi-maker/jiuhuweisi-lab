import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { usePerfTier } from '../../hooks/usePerfTier';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { DOMAIN_META, STATUS_META, type ProjectItem } from '../../data/projects';
import { useViewportActive } from '../../hooks/useViewportActive';
import { SlidingNumber } from '../motion/SlidingNumber';
import { TavernPixelPreview } from './TavernPixelPreview';
import { PukeyDesktopPreview } from './PukeyDesktopPreview';
import { StockRevealSvgPreview } from './StockRevealSvgPreview';
import { StockSimPreview } from './StockSimPreview';
import { AkinaDriftMotionCover } from '../covers/AkinaDriftMotionCover';
import { NeonRainMotionCover } from '../covers/NeonRainMotionCover';

interface FeaturedStage3DProps {
  activeProject: ProjectItem;
  activeIndex: number;
  total: number;
  playedSlugs: ReadonlySet<string>;
}

const BACKDROP_BY_SLUG: Record<string, string> = {
  'neon-rain':
    'radial-gradient(ellipse 80% 70% at 28% 24%, rgba(56, 189, 248, 0.34), transparent 70%), radial-gradient(ellipse 68% 64% at 78% 74%, rgba(244, 63, 94, 0.28), transparent 72%), #070d18',
  'akina-01-drift':
    'radial-gradient(ellipse 80% 70% at 32% 26%, rgba(255, 102, 74, 0.34), transparent 72%), #07101c',
  'bistros-tavern':
    'radial-gradient(ellipse 80% 70% at 30% 25%, rgba(168, 124, 240, 0.34), transparent 72%), #161320',
  'stock-sim-game':
    'radial-gradient(ellipse 80% 70% at 35% 28%, rgba(20, 184, 166, 0.3), transparent 72%), #0b1820',
  'pukey-auto-drink':
    'radial-gradient(ellipse 80% 70% at 72% 28%, rgba(229, 184, 135, 0.28), transparent 72%), #1c1015',
  'stock-price-reveal':
    'radial-gradient(ellipse 80% 70% at 62% 30%, rgba(56, 189, 248, 0.28), transparent 72%), #0a1524',
};

function renderStageMedia(project: ProjectItem, shouldPlay: boolean) {
  if (project.slug === 'neon-rain') {
    return <NeonRainMotionCover playReveal={shouldPlay} />;
  }
  if (project.slug === 'akina-01-drift') {
    return <AkinaDriftMotionCover playReveal={shouldPlay} />;
  }
  if (project.slug === 'bistros-tavern') {
    return <TavernPixelPreview playReveal={shouldPlay} />;
  }
  if (project.slug === 'stock-sim-game') {
    return <StockSimPreview playReveal={shouldPlay} />;
  }
  if (project.slug === 'pukey-auto-drink') {
    return <PukeyDesktopPreview playReveal={shouldPlay} />;
  }
  return <StockRevealSvgPreview playReveal={shouldPlay} />;
}

/**
 * 精选区桌面端 ±7° 多层 Z 深度 3D 主舞台（仅此处运行 3D 视差）：
 * - 背景投影层（Z=-38px）随指针反向微移，主体（Z=0px）纵深揭幕/退场，
 *   镜面柔和聚光层（Z=+18px）跟随指针，前景外沿角标与芯片（Z=+44px）同向视差悬浮。
 * - 使用 transform/opacity + rAF Lerp；离开鼠标、离屏或页面隐藏自动停更。
 */
export function FeaturedStage3D({
  activeProject,
  activeIndex,
  total,
  playedSlugs,
}: FeaturedStage3DProps) {
  const { ref: visibilityRef, isActive: inViewport } = useViewportActive<HTMLDivElement>(0.05);
  const reduced = useReducedMotionPref();
  const perfTier = usePerfTier();
  const outerRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const backShadowRef = useRef<HTMLDivElement | null>(null);
  const fgTopRef = useRef<HTMLDivElement | null>(null);
  const fgBottomRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const [finePointer, setFinePointer] = useState(false);

  const targetRef = useRef({ rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 });
  const currentRef = useRef({ rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 });
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setFinePointer(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const canTilt = finePointer && !reduced && inViewport && perfTier < 2;

  const writeDom = useCallback(
    (c: typeof currentRef.current) => {
      if (tiltRef.current) {
        tiltRef.current.style.transform = `rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg)`;
      }
      if (backShadowRef.current) {
        backShadowRef.current.style.transform = `translate3d(${(-c.nx * 16).toFixed(1)}px, ${(-c.ny * 12).toFixed(1)}px, -38px) scale(0.985)`;
      }
      if (fgTopRef.current) {
        fgTopRef.current.style.transform = `translate3d(${(c.nx * 11).toFixed(1)}px, ${(c.ny * 8).toFixed(1)}px, 44px)`;
      }
      if (fgBottomRef.current) {
        fgBottomRef.current.style.transform = `translate3d(${(c.nx * 14).toFixed(1)}px, ${(c.ny * 9).toFixed(1)}px, 44px)`;
      }
      if (glowRef.current) {
        glowRef.current.style.setProperty('--stage-gx', `${c.gx.toFixed(1)}%`);
        glowRef.current.style.setProperty('--stage-gy', `${c.gy.toFixed(1)}%`);
        glowRef.current.style.setProperty('--stage-glow', c.glow.toFixed(3));
      }
      if (outerRef.current) {
        const tilted = Math.abs(c.rx) > 0.15 || Math.abs(c.ry) > 0.15;
        outerRef.current.dataset.stageTilted = tilted ? 'true' : 'false';
        outerRef.current.dataset.stageRx = c.rx.toFixed(2);
        outerRef.current.dataset.stageRy = c.ry.toFixed(2);
        outerRef.current.dataset.stageParallaxX = (c.nx * 11).toFixed(1);
        outerRef.current.dataset.stageParallaxY = (c.ny * 8).toFixed(1);
      }
    },
    []
  );

  const stopAndReset = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    targetRef.current = { rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 };
    currentRef.current = { rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 };
    writeDom(currentRef.current);
  }, [writeDom]);

  useEffect(() => {
    if (!canTilt) stopAndReset();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [canTilt, stopAndReset]);

  const startLoop = useCallback(() => {
    if (rafRef.current || !canTilt) return;

    const tick = () => {
      const c = currentRef.current;
      const t = targetRef.current;
      const k = 0.11;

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
        writeDom(c);
        rafRef.current = 0;
        return;
      }

      writeDom(c);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [canTilt, writeDom]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!canTilt || e.pointerType !== 'mouse' || !outerRef.current) return;
      const rect = outerRef.current.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1)));
      const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / (rect.height || 1)));
      const nx = (px - 0.5) * 2;
      const ny = (py - 0.5) * 2;
      targetRef.current = {
        rx: -ny * 7,
        ry: nx * 7,
        nx,
        ny,
        gx: px * 100,
        gy: py * 100,
        glow: 1,
      };
      startLoop();
    },
    [canTilt, startLoop]
  );

  const handlePointerLeave = useCallback(() => {
    if (!canTilt) return;
    targetRef.current = { rx: 0, ry: 0, nx: 0, ny: 0, gx: 50, gy: 50, glow: 0 };
    startLoop();
  }, [canTilt, startLoop]);

  const domainLabel = DOMAIN_META[activeProject.domain].shortLabel;
  const statusMeta = STATUS_META[activeProject.status];
  const shouldPlay = playedSlugs.has(activeProject.slug);
  const bgStyle = BACKDROP_BY_SLUG[activeProject.slug] || BACKDROP_BY_SLUG['bistros-tavern'];

  return (
    <div ref={visibilityRef} className="relative w-full">
      <div
        ref={outerRef}
        data-stage-3d={finePointer && !reduced ? 'ready' : 'static'}
        data-stage-active-slug={activeProject.slug}
        data-stage-tilted="false"
        data-stage-rx="0.00"
        data-stage-ry="0.00"
        data-stage-parallax-x="0.0"
        data-stage-parallax-y="0.0"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative w-full"
        style={{ perspective: finePointer && !reduced ? '960px' : undefined }}
      >
        <div
          ref={tiltRef}
          className="relative aspect-[16/10] w-full rounded-[26px]"
          style={{
            transformStyle: finePointer && !reduced ? 'preserve-3d' : undefined,
            transform: 'rotateX(0deg) rotateY(0deg)',
          }}
        >
          {/* Z=-38px：反向偏移的柔和投影与氛围背板 */}
          <div
            ref={backShadowRef}
            aria-hidden="true"
            className="absolute inset-0 rounded-[26px] shadow-[0_38px_86px_rgba(0,0,0,0.52)] transition-[background] duration-500"
            style={{
              background: bgStyle,
              transform: finePointer && !reduced ? 'translate3d(0px, 0px, -38px) scale(0.985)' : undefined,
            }}
          />

          {/* Z=0px：主视觉内容层（同步交叉纵深揭幕/退场，零切换空白期） */}
          <div className="relative h-full w-full overflow-hidden rounded-[26px] border border-white/14 bg-[#121622]">
            <AnimatePresence initial={false}>
              <motion.div
                key={activeProject.slug}
                initial={
                  reduced
                    ? false
                    : {
                        clipPath: 'inset(12% 0% 0% 0% round 24px)',
                        opacity: 0,
                        scale: 1.05,
                        y: 20,
                        rotateX: -5,
                      }
                }
                animate={{
                  clipPath: 'inset(0% 0% 0% 0% round 24px)',
                  opacity: 1,
                  scale: 1,
                  y: 0,
                  rotateX: 0,
                }}
                exit={
                  reduced
                    ? undefined
                    : {
                        clipPath: 'inset(0% 0% 14% 0% round 24px)',
                        opacity: 0,
                        scale: 0.94,
                        y: -16,
                        rotateX: 5,
                      }
                }
                transition={
                  reduced
                    ? { duration: 0 }
                    : { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
                }
                className="absolute inset-0 h-full w-full"
                style={{ transformOrigin: 'center center' }}
              >
                {renderStageMedia(activeProject, shouldPlay)}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Z=+18px：随指针平滑跟随的柔和镜面聚光 */}
          <div
            ref={glowRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[26px]"
            style={
              {
                transform: finePointer && !reduced ? 'translateZ(18px)' : undefined,
                '--stage-gx': '50%',
                '--stage-gy': '50%',
                '--stage-glow': '0',
              } as React.CSSProperties
            }
          >
            {finePointer && !reduced && (
              <div
                className="absolute inset-0"
                style={{
                  opacity: 'var(--stage-glow)',
                  background:
                    'radial-gradient(400px circle at var(--stage-gx) var(--stage-gy), rgba(255,255,255,0.22), transparent 64%)',
                }}
              />
            )}
          </div>

          {/* Z=+44px：左上外沿轻悬浮序号角标（层间视差，零遮挡画面） */}
          <div
            ref={fgTopRef}
            aria-hidden="true"
            className="pointer-events-none absolute -top-3.5 left-5 hidden items-center gap-2 rounded-full border border-white/20 bg-[#141926]/94 px-3 py-1 text-[11px] font-medium text-white shadow-[0_12px_28px_rgba(0,0,0,0.36)] md:inline-flex"
            style={{
              transform: finePointer && !reduced ? 'translate3d(0px, 0px, 44px)' : undefined,
            }}
          >
            <span className="inline-flex items-center gap-1 tabular-nums text-white">
              <SlidingNumber value={activeIndex + 1} padStart={2} />
              <span className="text-white/75">/ {String(total).padStart(2, '0')}</span>
            </span>
            <span className="h-2.5 w-px bg-white/25" />
            <span className="text-slate-200">{domainLabel}</span>
          </div>

          {/* Z=+44px：右下外沿轻悬浮状态芯片（强化 3D 视差空间感，零遮挡） */}
          <div
            ref={fgBottomRef}
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-3 right-5 hidden items-center gap-1.5 rounded-full border border-white/18 bg-[#141926]/94 px-3 py-1 text-[11px] font-medium text-slate-100 shadow-[0_12px_28px_rgba(0,0,0,0.36)] md:inline-flex"
            style={{
              transform: finePointer && !reduced ? 'translate3d(0px, 0px, 44px)' : undefined,
            }}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
            <span>{statusMeta.label}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
