import { useReducedMotionPref } from '../hooks/useReducedMotionPref';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, Layers } from 'lucide-react';

interface NavEntry {
  id: string;
  label: string;
  mobileLabel?: string;
  to: string;
}

const NAV_ENTRIES: NavEntry[] = [
  { id: 'featured', label: 'Selected', to: '/#featured' },
  { id: 'projects', label: 'Index', mobileLabel: 'Index', to: '/#projects' },
  { id: 'lab', label: 'Lab', mobileLabel: 'Lab', to: '/#lab' },
];

const SECTION_IDS = ['featured', 'projects', 'lab'] as const;

/**
 * 顶部导航栏（平权胶囊导航，不再把股票单品设为唯一主按钮）：
 * - 在首页自然向下滚动时，通过轻量 IntersectionObserver 自动同步当前区块高亮。
 * - 使用 motion layoutId 平滑切换胶囊底色，保留清晰 focus-visible。
 * - 移动端单行精简文案，确保 390px 宽度不换行、不裁切。
 */
export function Navbar() {
  const location = useLocation();
  const reduced = useReducedMotionPref();
  const [scrollSpyId, setScrollSpyId] = useState<string>('');

  useEffect(() => {
    if (location.pathname !== '/') {
      setScrollSpyId('');
      return;
    }

    const elements = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const visibleMap = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visibleMap.set(entry.target.id, entry.intersectionRatio);
          } else {
            visibleMap.delete(entry.target.id);
          }
        }

        if (window.scrollY < 260 && visibleMap.size === 0) {
          setScrollSpyId('');
          return;
        }

        let bestId = '';
        let bestRatio = -1;
        for (const id of SECTION_IDS) {
          const ratio = visibleMap.get(id);
          if (ratio !== undefined && ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id;
          }
        }
        if (bestId) {
          setScrollSpyId(bestId);
        }
      },
      {
        rootMargin: '-22% 0px -48% 0px',
        threshold: [0, 0.15, 0.35, 0.6],
      }
    );

    elements.forEach((el) => observer.observe(el));

    const onScrollTop = () => {
      if (window.scrollY < 200) setScrollSpyId('');
    };
    window.addEventListener('scroll', onScrollTop, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScrollTop);
    };
  }, [location.pathname]);

  const activeId = useMemo(() => {
    if (location.pathname === '/') {
      if (scrollSpyId) return scrollSpyId;
      if (location.hash === '#featured') return 'featured';
      if (location.hash === '#lab') return 'lab';
      if (location.hash === '#projects') return 'projects';
    }
    return '';
  }, [location.pathname, location.hash, scrollSpyId]);

  const isPlayRoute = location.pathname.startsWith('/play/');

  return (
    <header className={`glass-nav sticky top-0 z-40 ${isPlayRoute ? 'play-route-nav' : ''}`}>
      <a href="#main-content" className="skip-link">
        跳转到主要内容
      </a>
      <div className="page-container flex h-14 items-center justify-between gap-2 sm:gap-4">
        <Link
          to="/"
          className="group inline-flex shrink-0 items-center gap-2 text-[15px] font-semibold tracking-tight transition-opacity hover:opacity-85 whitespace-nowrap"
          style={{ color: 'var(--page-fg)' }}
        >
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#1d1e26] text-white transition-transform duration-150 group-hover:scale-105 group-active:scale-95">
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="sr-only min-[450px]:not-sr-only sm:hidden">Jiuhuweisi</span>
          <span className="hidden sm:inline">Jiuhuweisi Lab</span>
        </Link>

        <nav
          aria-label="主导航"
          className="flex shrink-0 items-center gap-0.5 rounded-full border p-1 shadow-[0_1px_4px_rgba(0,0,0,0.03)] backdrop-blur-md"
          style={{
            backgroundColor: 'var(--page-pill-bg)',
            borderColor: 'var(--page-border)',
          }}
        >
          {NAV_ENTRIES.map((item) => {
            const isActive = activeId === item.id;
            return (
              <Link
                key={item.id}
                to={item.to}
                className="btn-interactive relative inline-flex min-h-[40px] max-[449px]:px-1.5 shrink-0 items-center rounded-full px-2.5 text-[12.5px] font-medium whitespace-nowrap sm:min-h-[34px] sm:px-3.5 sm:text-[13px]"
                style={{ color: isActive ? 'var(--page-fg)' : 'var(--page-muted)' }}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-pill-bg"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 34 }
                    }
                    className="absolute inset-0 -z-10 rounded-full shadow-[0_1px_4px_rgba(0,0,0,0.08)]"
                    style={{ backgroundColor: 'var(--page-pill-active-bg)' }}
                  />
                )}
                {item.mobileLabel ? (
                  <>
                    <span className="sm:hidden">{item.mobileLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </>
                ) : (
                  <span>{item.label}</span>
                )}
              </Link>
            );
          })}
          <a
            href="https://github.com/jiuhuweisi-maker"
            target="_blank"
            rel="noreferrer"
            className="btn-interactive inline-flex min-h-[40px] max-[449px]:px-1.5 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-medium hover:opacity-80 whitespace-nowrap sm:min-h-[34px] sm:px-3 sm:text-[13px]"
            style={{ color: 'var(--page-muted)' }}
          >
            <span>GitHub</span>
            <ArrowUpRight className="hidden h-3.5 w-3.5 min-[450px]:inline" />
          </a>
        </nav>
      </div>
    </header>
  );
}
