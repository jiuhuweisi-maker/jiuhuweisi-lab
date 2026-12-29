import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import {
  WORKS_FILTER_OPTIONS,
  projects,
  type WorksFilterId,
} from '../data/projects';
import { AnimatedTabs } from '../components/motion/AnimatedTabs';
import { InView } from '../components/motion-primitives/InView';
import { BeamField } from '../components/ui/BeamField';
import { HeroShowcase } from '../components/HeroShowcase';
import { ShowcaseGallery } from '../components/ShowcaseGallery';
import { ProjectCard } from '../components/ProjectCard';
import { applyPageDarknessToRoot } from '../utils/pageDarkness';

const LazyInteractiveLabContent = lazy(
  () => import('../components/InteractiveLabSection')
);

function LazyLabSection() {
  const { hash } = useLocation();
  const hostRef = useRef<HTMLElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(() => hash === '#lab');

  useEffect(() => {
    if (hash === '#lab') {
      setShouldLoad(true);
    }
  }, [hash]);

  useEffect(() => {
    if (shouldLoad) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoad(true);
          io.disconnect();
        }
      },
      { rootMargin: '600px 0px 600px 0px', threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shouldLoad]);

  return (
    <section
      id="lab"
      ref={hostRef}
      className="mt-20 scroll-mt-16 border-y border-black/[0.06] bg-[#e8ebf2]/55 py-16 backdrop-blur-[2px] sm:mt-24 sm:py-20"
    >
      {shouldLoad ? (
        <Suspense
          fallback={
            <div className="page-container">
              <div className="h-[360px] w-full animate-pulse rounded-[22px] border border-black/[0.06] bg-white/75" />
            </div>
          }
        >
          <LazyInteractiveLabContent />
        </Suspense>
      ) : (
        <div className="page-container">
          <div className="h-[360px] w-full rounded-[22px] border border-black/[0.05] bg-white/55" />
        </div>
      )}
    </section>
  );
}

const BENTO_ORDER = [
  'neon-rain',
  'pukey-auto-drink',
  'akina-01-drift',
  'bistros-tavern',
  'stock-sim-game',
  'minato-penguin',
  'monolith-stack',
  'ai-automation-lab',
  'web-frontend-design',
  'stock-price-reveal',
] as const;

const BENTO_SPAN_CLASS: Record<string, string> = {
  'neon-rain': 'lg:col-span-4',
  'pukey-auto-drink': 'lg:col-span-2',
  'akina-01-drift': 'lg:col-span-4',
  'bistros-tavern': 'lg:col-span-2',
  'stock-sim-game': 'lg:col-span-2',
  'minato-penguin': 'lg:col-span-2',
  'monolith-stack': 'lg:col-span-2',
  'ai-automation-lab': 'lg:col-span-2',
  'web-frontend-design': 'lg:col-span-2',
  'stock-price-reveal': 'lg:col-span-2',
};

export function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const rawFilter = searchParams.get('filter') || 'all';
  const activeFilter = (
    WORKS_FILTER_OPTIONS.some((o) => o.id === rawFilter) ? rawFilter : 'all'
  ) as WorksFilterId;
  const query = searchParams.get('q') || '';
  const trimmedQuery = query.trim().toLowerCase();

  // 离开首页（跳转到 /play/* 详情页）时确保重置为白天亮色底
  useEffect(() => {
    return () => {
      applyPageDarknessToRoot(0);
    };
  }, []);

  // 键盘快捷键：按 `/` 聚焦搜索框，按 `Esc` 清空
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        if (query) {
          const next = new URLSearchParams(searchParams);
          next.delete('q');
          setSearchParams(next, { replace: true });
        } else {
          searchInputRef.current?.blur();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [query, searchParams, setSearchParams]);

  const setFilter = (nextFilter: WorksFilterId) => {
    const next = new URLSearchParams(searchParams);
    if (nextFilter === 'all') next.delete('filter');
    else next.set('filter', nextFilter);
    setSearchParams(next, { replace: true });
  };

  const setQuery = (nextQ: string) => {
    const next = new URLSearchParams(searchParams);
    if (!nextQ) next.delete('q');
    else next.set('q', nextQ);
    setSearchParams(next, { replace: true });
  };

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (activeFilter === 'playable' && p.status !== 'playable') return false;
      if (
        (activeFilter === 'web-viz' ||
          activeFilter === 'desktop-game' ||
          activeFilter === 'ai-design') &&
        p.domain !== activeFilter
      ) {
        return false;
      }
      if (!trimmedQuery) return true;
      return (
        p.title.toLowerCase().includes(trimmedQuery) ||
        p.subtitle.toLowerCase().includes(trimmedQuery) ||
        p.description.toLowerCase().includes(trimmedQuery) ||
        p.tags.some((t) => t.toLowerCase().includes(trimmedQuery))
      );
    });
  }, [activeFilter, trimmedQuery]);

  const isDefaultBento = activeFilter === 'all' && !trimmedQuery;

  const displayProjects = useMemo(() => {
    if (!isDefaultBento) return filteredProjects;
    const ordered = BENTO_ORDER.map((slug) => filteredProjects.find((p) => p.slug === slug)).filter(
      (p): p is (typeof filteredProjects)[number] => Boolean(p)
    );
    const orderedSlugs = new Set(ordered.map((p) => p.slug));
    const extras = filteredProjects.filter((p) => !orderedSlugs.has(p.slug));
    return [...ordered, ...extras];
  }, [filteredProjects, isDefaultBento]);

  const filterItems = useMemo(
    () => [
      { id: 'all' as WorksFilterId, label: '全部', count: projects.length },
      {
        id: 'web-viz' as WorksFilterId,
        label: '网页与可视化',
        count: projects.filter((p) => p.domain === 'web-viz').length,
      },
      {
        id: 'desktop-game' as WorksFilterId,
        label: '桌面与游戏工具',
        count: projects.filter((p) => p.domain === 'desktop-game').length,
      },
      {
        id: 'ai-design' as WorksFilterId,
        label: 'AI 与设计系统',
        count: projects.filter((p) => p.domain === 'ai-design').length,
      },
      {
        id: 'playable' as WorksFilterId,
        label: '站内可玩',
        count: projects.filter((p) => p.status === 'playable').length,
      },
    ],
    []
  );

  return (
    <main id="main-content" className="pb-16">
      {/* 1. 首屏：多元创作实验室定位 + 三件真实作品拼贴 */}
      <HeroShowcase />

      {/* 2. 精选作品：三列等宽平权陈列（像素主页 / Windows 工具 / 数据可视化） */}
      <ShowcaseGallery />

      {/* 3. 全部作品：默认 6 栏错落 Bento，筛选/搜索后退回规整网格 */}
      <section id="projects" className="page-container mt-16 scroll-mt-20 sm:mt-24">
        <div
          className="flex flex-col gap-6 border-b pb-6"
          style={{ borderColor: 'var(--page-border)' }}
        >
          <InView className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                className="text-[28px] font-semibold tracking-tight"
                style={{ color: 'var(--page-fg)' }}
              >
                全部作品
              </h2>
              <p
                className="zh-copy mt-1 text-[14px]"
                style={{ color: 'var(--page-muted)' }}
              >
                共 {projects.length} 件真实作品，按方向筛选或关键词检索。
              </p>
            </div>
            <span
              className="tabular-nums text-[13px] font-medium"
              style={{ color: 'var(--page-muted)' }}
            >
              当前显示 {filteredProjects.length} 项
            </span>
          </InView>

          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative md:min-w-0">
              <div className="no-scrollbar -mx-1 overflow-x-auto px-1 pb-0.5">
                <AnimatedTabs
                  layoutId="home-category-filter"
                  ariaLabel="按方向筛选作品"
                  items={filterItems}
                  value={activeFilter}
                  onChange={setFilter}
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-8 md:hidden"
                style={{
                  background: 'linear-gradient(to left, var(--page-bg), transparent)',
                }}
              />
            </div>

            <div className="relative w-full md:max-w-[280px]">
              <BeamField radiusClass="rounded-full">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2"
                  style={{ color: 'var(--page-muted)' }}
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索项目、标签…（按 /）"
                  aria-label="搜索项目或标签"
                  className="min-h-[42px] w-full rounded-full border pl-10 pr-9 text-[13.5px] shadow-[var(--shadow-card)] placeholder:text-[color:var(--page-muted)] focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20"
                  style={{
                    backgroundColor: 'var(--page-surface)',
                    borderColor: 'var(--page-border)',
                    color: 'var(--page-fg)',
                  }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="清空搜索"
                    className="absolute right-2.5 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#86868b] hover:bg-black/[0.06] hover:text-[#1d1d1f]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </BeamField>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {displayProjects.length > 0 ? (
            <motion.div
              key={`${activeFilter}-${trimmedQuery}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{
                opacity: 1,
                y: 0,
                transition: { duration: 0.3, ease: [0, 0, 0.3, 1] },
              }}
              exit={{
                opacity: 0,
                y: -6,
                transition: { duration: 0.15, ease: [0.2, 0, 0.38, 0.9] },
              }}
            >
              <div
                className={`mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 ${
                  isDefaultBento ? 'lg:grid-cols-6' : 'lg:grid-cols-3'
                }`}
              >
                {displayProjects.map((project, idx) => {
                  const spanClass = isDefaultBento ? BENTO_SPAN_CLASS[project.slug] || 'lg:col-span-2' : '';
                  const isWide = isDefaultBento && spanClass === 'lg:col-span-4';
                  return (
                    <InView
                      key={project.slug}
                      delay={Math.min(idx * 0.04, 0.16)}
                      className={`h-full ${spanClass}`}
                    >
                      <ProjectCard
                        project={project}
                        variant={isWide ? 'featured-wide' : 'standard'}
                      />
                    </InView>
                  );
                })}
              </div>

              {isDefaultBento && (
                <p
                  className="zh-copy mt-8 border-t border-dashed pt-5 text-center text-[13px]"
                  style={{
                    borderColor: 'var(--page-border)',
                    color: 'var(--page-muted)',
                  }}
                >
                  实验室持续更新中 · 新作品在完成开发与实测后加入列表
                </p>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.25 } }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              className="mt-10 rounded-[24px] border border-dashed border-black/[0.14] bg-white/85 px-6 py-16 text-center"
            >
              <p className="text-[15px] font-medium text-[#1d1e26]">
                没有找到匹配「{query}」的已上线项目
              </p>
              <p className="zh-copy mt-1.5 text-[13px] text-[#585b68]">
                试试清空关键词或切换回「全部」浏览。
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setQuery('');
                }}
                className="btn-interactive mt-6 inline-flex min-h-[40px] cursor-pointer items-center rounded-full bg-[#1d1e26] px-5 text-[13px] font-medium text-white hover:bg-black"
              >
                重置筛选
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 4. 交互实验区：外层保留 #lab 锚点壳，内部按需懒加载（剥离 liquid-gooey 出首屏） */}
      <LazyLabSection />

      {/* 5. Footer：英文编辑感主文案 + HarmonyOS Sans SC 免费商用许可标注 */}
      <footer
        className="page-container mt-16 border-t pt-10 text-[12.5px]"
        style={{
          borderColor: 'var(--page-border)',
          color: 'var(--page-muted)',
        }}
      >
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <p
              className="text-[15px] font-medium tracking-tight"
              style={{ color: 'var(--page-fg)' }}
            >
              Jiuhuweisi Lab
            </p>
            <p className="mt-2 max-w-[46ch] leading-relaxed">
              An independent studio for websites, Windows desktop tools, market visualizers, and AI workflows. Built from verified code and real previews.
            </p>
            <p className="zh-copy mt-1.5 text-[11.5px]">
              个人创作实验室 · 仅展示真实存在且经验证的作品
            </p>
          </div>

          <div className="flex flex-wrap gap-x-10 gap-y-5 sm:justify-end">
            <div>
              <p className="text-[11.5px] font-medium tracking-[0.06em] text-[#1d1e26]">
                Index
              </p>
              <ul className="mt-2.5 space-y-1.5">
                <li>
                  <a href="#featured" className="transition-colors hover:text-[#1d1e26]">
                    Selected
                  </a>
                </li>
                <li>
                  <a href="#projects" className="transition-colors hover:text-[#1d1e26]">
                    Full Index
                  </a>
                </li>
                <li>
                  <a href="#lab" className="transition-colors hover:text-[#1d1e26]">
                    Lab
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11.5px] font-medium tracking-[0.06em] text-[#1d1e26]">
                Links
              </p>
              <ul className="mt-2.5 space-y-1.5">
                <li>
                  <a
                    href="https://github.com/jiuhuweisi-maker"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 transition-colors hover:text-[#1d1e26]"
                  >
                    <span>GitHub</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://jiuhuweisi.me"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 transition-colors hover:text-[#1d1e26]"
                  >
                    <span>Bistro&apos;s Tavern</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-2 border-t border-black/[0.08] pt-5 text-[11px] text-[#585b68] sm:flex-row sm:items-center">
          <p>© Jiuhuweisi Lab · Local workspace</p>
          <p>
            Typeface · HarmonyOS Sans SC is used on this site (free for commercial use) ·{' '}
            <a
              href="https://developer.huawei.com/consumer/cn/design/resource/"
              target="_blank"
              rel="noreferrer"
              className="text-[#3b3e4a] underline underline-offset-2 transition-colors hover:text-[#1d1e26]"
            >
              Huawei design resources
            </a>
          </p>
        </div>
      </footer>
    </main>
  );
}
