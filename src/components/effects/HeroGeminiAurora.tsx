import { useEffect, useRef, useState } from 'react';
import { usePerfTier } from '../../hooks/usePerfTier';
import { subscribeSharedPointer } from '../../utils/sharedPointer';

type HeroTheme = 'tavern' | 'demon' | 'stock' | 'sim';

interface HeroGeminiAuroraProps {
  /** 是否处于视口内（离屏暂停动画） */
  inViewport: boolean;
}

/**
 * Gemini 式柔和流光（严格限定在 Hero 左侧与标题上方空白、队列区上下空白）：
 * - 3 团低饱和光雾，blur 88–110px，透明度 0.12–0.18，8–12s 缓慢流动变形。
 * - 颜色绑定 --aurora-a/b/c，跟随 4 件头图 1.4s 柔和过渡。
 * - 与 HeroParticles 共用 sharedPointer（不重复监听 window），桌面视差 ≤ 12px，触屏无视差。
 * - 整页变黑时平滑沉成雾面（opacity 随 --page-darkness 微降不跳变），离屏/切后台暂停。
 */
export function HeroGeminiAurora({ inViewport }: HeroGeminiAuroraProps) {
  const perfTier = usePerfTier();
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const fadeWrapRef = useRef<HTMLDivElement | null>(null);
  const [heroTheme, setHeroTheme] = useState<HeroTheme>(() => {
    if (typeof document === 'undefined') return 'tavern';
    const raw = document.body.dataset.hero;
    if (raw === 'demon' || raw === 'stock' || raw === 'sim') return raw;
    return 'tavern';
  });
  const [docHidden, setDocHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  // 同步当前头图主题，便于核验
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const sync = () => {
      const raw = document.body.dataset.hero;
      setHeroTheme(
        raw === 'demon' || raw === 'stock' || raw === 'sim' ? raw : 'tavern'
      );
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

  // 整页变黑时平滑沉成雾面（不单独消失、不跳变）
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let raf = 0;
    const syncDark = () => {
      raf = 0;
      const raw = parseFloat(document.documentElement.dataset.pageDarkness || '0');
      const p = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0;
      if (fadeWrapRef.current) {
        const op = 1 - p * 0.36;
        fadeWrapRef.current.style.opacity = op.toFixed(3);
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(syncDark);
    };
    syncDark();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
    };
  }, []);

  // 桌面端轻量鼠标视差（≤ 12px，与粒子排斥共用 sharedPointer；触屏与降级档关闭视差）
  useEffect(() => {
    if (perfTier >= 1) {
      if (parallaxRef.current) {
        parallaxRef.current.style.transform = 'translate3d(0px, 0px, 0)';
      }
      return;
    }
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)');
    if (!mq.matches) return;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let raf = 0;

    const tick = () => {
      const dx = target.x - current.x;
      const dy = target.y - current.y;
      current.x += dx * 0.08;
      current.y += dy * 0.08;
      if (parallaxRef.current) {
        parallaxRef.current.style.transform = `translate3d(${current.x.toFixed(2)}px, ${current.y.toFixed(2)}px, 0)`;
      }
      if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    const ensure = () => {
      if (!raf && !document.hidden) {
        raf = requestAnimationFrame(tick);
      }
    };

    const unsub = subscribeSharedPointer((ptr) => {
      if (ptr.pointerType !== 'mouse') return;
      if (ptr.active) {
        const nx = ptr.x / Math.max(1, window.innerWidth) - 0.5;
        const ny = ptr.y / Math.max(1, window.innerHeight) - 0.5;
        target.x = Math.max(-12, Math.min(12, nx * 24));
        target.y = Math.max(-12, Math.min(12, ny * 24));
      } else {
        target.x = 0;
        target.y = 0;
      }
      ensure();
    });

    return () => {
      unsub();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [perfTier]);

  const paused = !inViewport || docHidden || perfTier >= 1;

  return (
    <div
      aria-hidden="true"
      data-gemini-aurora="ready"
      data-aurora-theme={heroTheme}
      data-aurora-paused={paused ? 'true' : 'false'}
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
    >
      <div ref={fadeWrapRef} className="absolute inset-0">
        <div ref={parallaxRef} className="absolute inset-0">
          {/* 光雾 1：Hero 左侧与标题上方空白 */}
          <div
            className="gemini-blob-a absolute -left-24 -top-16 h-[340px] w-[420px] rounded-full sm:h-[420px] sm:w-[540px]"
            style={{
              backgroundColor: 'var(--aurora-a)',
              opacity: 0.16,
              filter: 'blur(96px)',
            }}
          />

          {/* 光雾 2：队列区上方与右侧边缘空白 */}
          <div
            className="gemini-blob-b absolute -right-28 top-[36%] h-[300px] w-[380px] rounded-full sm:h-[380px] sm:w-[500px]"
            style={{
              backgroundColor: 'var(--aurora-b)',
              opacity: 0.145,
              filter: 'blur(110px)',
            }}
          />

          {/* 光雾 3：队列区下方空白柔暖收尾 */}
          <div
            className="gemini-blob-c absolute bottom-[-40px] left-[20%] h-[260px] w-[440px] rounded-full sm:h-[320px] sm:w-[600px]"
            style={{
              backgroundColor: 'var(--aurora-c)',
              opacity: 0.135,
              filter: 'blur(88px)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
