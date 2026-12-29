import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, CheckCircle2, Globe2 } from 'lucide-react';
import {
  DOMAIN_META,
  STATUS_META,
  getFeaturedProjects,
  type ProjectItem,
} from '../data/projects';
import { FeaturedStage3D } from './showcase/FeaturedStage3D';
import { ThemeTransitionBand } from './showcase/ThemeTransitionBand';
import { TavernPixelPreview } from './showcase/TavernPixelPreview';
import { PukeyDesktopPreview } from './showcase/PukeyDesktopPreview';
import { StockRevealSvgPreview } from './showcase/StockRevealSvgPreview';
import { StockSimPreview } from './showcase/StockSimPreview';
import { AkinaDriftMotionCover } from './covers/AkinaDriftMotionCover';
import { NeonRainMotionCover } from './covers/NeonRainMotionCover';

const SHORT_NAMES: Record<string, string> = {
  'neon-rain': 'NEON RAIN',
  'akina-01-drift': 'AKINA 01',
  'bistros-tavern': 'Tavern',
  'stock-sim-game': '模拟交易',
  'pukey-auto-drink': 'Pukey',
  'stock-price-reveal': '走势揭晓',
};

const AMBIENT_TINT: Record<string, string> = {
  'neon-rain': 'rgba(56, 189, 248, 0.16)',
  'akina-01-drift': 'rgba(255, 102, 74, 0.14)',
  'bistros-tavern': 'rgba(139, 92, 246, 0.14)',
  'stock-sim-game': 'rgba(20, 184, 166, 0.13)',
  'pukey-auto-drink': 'rgba(217, 155, 92, 0.13)',
  'stock-price-reveal': 'rgba(56, 189, 248, 0.13)',
};

function getAccent(slug: string) {
  if (slug === 'neon-rain') {
    return {
      bar: 'bg-sky-400',
      tag: 'bg-sky-400/16 text-sky-100 border-sky-300/32',
      check: 'text-sky-300',
      btn: 'bg-sky-400 text-[#07111e] hover:bg-sky-300',
      identityLabel: '4K 雨夜音游 · 11 首曲库 · 60/120Hz',
    };
  }
  if (slug === 'akina-01-drift') {
    return {
      bar: 'bg-[#ff6b52]',
      tag: 'bg-[#ff6b52]/16 text-orange-100 border-[#ff896c]/30',
      check: 'text-[#ff896c]',
      btn: 'bg-[#ff6b52] text-[#09111c] hover:bg-[#ff856c]',
      identityLabel: '秋名山 · 赛博涩谷双闭环 · 6 车实车',
    };
  }
  if (slug === 'bistros-tavern') {
    return {
      bar: 'bg-violet-400',
      tag: 'bg-violet-400/14 text-violet-200 border-violet-300/20',
      check: 'text-violet-300',
      btn: 'bg-white text-[#0d111a] hover:bg-violet-100',
    };
  }
  if (slug === 'stock-sim-game') {
    return {
      bar: 'bg-teal-400',
      tag: 'bg-teal-400/14 text-teal-200 border-teal-300/20',
      check: 'text-teal-300',
      btn: 'bg-teal-400 text-[#071618] hover:bg-teal-300',
    };
  }
  if (slug === 'pukey-auto-drink') {
    return {
      bar: 'bg-[#e5b887]',
      tag: 'bg-[#e5b887]/14 text-[#f5d8b8] border-[#e5b887]/25',
      check: 'text-[#e5b887]',
      btn: 'bg-[#e5b887] text-[#1a0f12] hover:bg-[#f0caa0]',
    };
  }
  if (slug === 'stock-price-reveal') {
    return {
      bar: 'bg-pink-400',
      tag: 'bg-pink-400/14 text-pink-100 border-pink-300/28',
      check: 'text-pink-300',
      btn: 'bg-pink-400 text-[#1b0812] hover:bg-pink-300',
      identityLabel: 'A股/港股/美股 · PNG/CSV 导出',
    };
  }
  return {
    bar: 'bg-sky-400',
    tag: 'bg-sky-400/14 text-sky-200 border-sky-300/20',
    check: 'text-sky-300',
    btn: 'bg-white text-[#0d111a] hover:bg-sky-100',
    identityLabel: '',
  };
}

function renderSecondaryAction(project: ProjectItem, forceDarkCard = false) {
  const styleObj = forceDarkCard
    ? {
        borderColor: 'rgba(255, 255, 255, 0.2)',
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        color: '#f1f5f9',
      }
    : {
        borderColor: 'var(--page-border)',
        backgroundColor: 'var(--page-pill-bg)',
        color: 'var(--page-fg)',
      };

  if (project.slug === 'bistros-tavern' && project.launch.url) {
    return (
      <a
        href={project.launch.url}
        target="_blank"
        rel="noreferrer"
        className="btn-interactive inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full border px-4 text-[13px] font-medium hover:opacity-85"
        style={styleObj}
      >
        <Globe2 className="h-3.5 w-3.5" />
        <span>访问站点</span>
      </a>
    );
  }
  if (!project.repoUrl) return null;
  return (
    <a
      href={project.repoUrl}
      target="_blank"
      rel="noreferrer"
      className="btn-interactive inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full border px-4 text-[13px] font-medium hover:opacity-85"
      style={styleObj}
    >
      <span>
        {project.slug === 'stock-price-reveal' || project.slug === 'stock-sim-game'
          ? '查看源码'
          : 'GitHub 仓库'}
      </span>
      <ArrowUpRight className="h-3.5 w-3.5" />
    </a>
  );
}

function renderMobilePreview(slug: string) {
  if (slug === 'neon-rain') {
    return <NeonRainMotionCover compact playReveal={false} />;
  }
  if (slug === 'akina-01-drift') {
    return <AkinaDriftMotionCover compact playReveal={false} />;
  }
  if (slug === 'bistros-tavern') {
    return <TavernPixelPreview playReveal={false} staticMode />;
  }
  if (slug === 'stock-sim-game') {
    return <StockSimPreview playReveal={false} staticMode />;
  }
  if (slug === 'pukey-auto-drink') {
    return <PukeyDesktopPreview playReveal={false} staticMode />;
  }
  return <StockRevealSvgPreview playReveal={false} staticMode />;
}

/**
 * 暗夜展厅级「精选作品展映」（#featured）：
 * - 断点从 lg: 下调至 md: (768px)，让半屏/侧栏窗口与大屏均能体验真正的 sticky ±7° 3D 舞台。
 * - 左列 sticky 舞台 + 右列自然向下滚动章节（极简左侧竖轨排版，绝不堆叠套娃卡片或拦截 wheel）。
 * - 窄屏 (<768px) 关闭 sticky 与指针 3D，以同等暗夜高级质感呈现纵向展映卡。
 */
export function ShowcaseGallery() {
  const featuredList = useMemo(() => getFeaturedProjects(), []);
  const [activeSlug, setActiveSlug] = useState<string>(
    featuredList[0]?.slug ?? 'bistros-tavern'
  );
  const [playedSlugs, setPlayedSlugs] = useState<Set<string>>(
    () => new Set([featuredList[0]?.slug ?? 'bistros-tavern'])
  );
  const [headingRevealed, setHeadingRevealed] = useState(false);
  const chapterRefs = useRef<Record<string, HTMLElement | null>>({});

  const revealHeading = useCallback(() => {
    setHeadingRevealed(true);
  }, []);

  const activateChapter = useCallback((slug: string) => {
    setActiveSlug(slug);
    setPlayedSlugs((prev) => {
      if (prev.has(slug)) return prev;
      const next = new Set(prev);
      next.add(slug);
      return next;
    });
  }, []);

  // md+ (768px+) 监听右侧章节自然滚动进入阅读区域，切换左侧 sticky 3D 舞台
  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const mq = window.matchMedia('(min-width: 768px)');
    let observer: IntersectionObserver | null = null;

    const setup = () => {
      observer?.disconnect();
      if (!mq.matches) return;

      const targets = featuredList
        .map((item) => chapterRefs.current[item.slug])
        .filter((el): el is HTMLElement => Boolean(el));
      if (targets.length === 0) return;

      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          const best = visible[0];
          const slug = best?.target.getAttribute('data-chapter-slug');
          if (slug) {
            activateChapter(slug);
          }
        },
        {
          rootMargin: '-32% 0px -38% 0px',
          threshold: [0.1, 0.35, 0.65],
        }
      );

      targets.forEach((el) => observer?.observe(el));
    };

    setup();
    mq.addEventListener?.('change', setup);
    return () => {
      mq.removeEventListener?.('change', setup);
      observer?.disconnect();
    };
  }, [featuredList, activateChapter]);

  const activeIndex = Math.max(
    0,
    featuredList.findIndex((item) => item.slug === activeSlug)
  );
  const activeProject = featuredList[activeIndex] ?? featuredList[0];
  if (!activeProject) return null;

  const ambientTint = AMBIENT_TINT[activeProject.slug] || AMBIENT_TINT['bistros-tavern'];

  return (
    <div className="relative">
      {/* 顶部五层双驱动动画过渡带（近白 → 主题雾面 → #0d111a，桌面 180px / 窄屏 110px） */}
      <ThemeTransitionBand
        direction="to-dark"
        onProgressThreshold={revealHeading}
        pressTargetSelector="[data-moving-rail='ready']"
      />

      <section
        id="featured"
        className="relative scroll-mt-16 bg-transparent pb-16 pt-10 sm:pb-24 sm:pt-14"
        style={{ color: 'var(--page-fg)' }}
      >
        {/* 随当前激活作品柔和过渡的单一低饱和环境光 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="h-full w-full transition-[background] duration-700"
            style={{
              background: `radial-gradient(60% 50% at 24% 38%, ${ambientTint} 0%, transparent 72%)`,
            }}
          />
        </div>

        <div className="page-container relative z-10">
          {/* 展映区顶部标题（进度 0.6 或进入视口兜底触发一次：blur 12->0、y 24->0、800ms） */}
          <motion.div
            initial={{ opacity: 0, y: 24, filter: 'blur(12px)' }}
            animate={
              headingRevealed
                ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                : undefined
            }
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.8, ease: [0, 0, 0.3, 1] }}
            className="flex flex-col gap-3 border-b pb-6 sm:flex-row sm:items-end sm:justify-between"
            style={{ borderColor: 'var(--page-border)' }}
          >
            <div>
              <p
                className="text-[12px] font-semibold tracking-[0.08em]"
                style={{ color: 'var(--page-accent)' }}
              >
                精选作品展映 · 01–{String(featuredList.length).padStart(2, '0')}
              </p>
              <h2
                className="mt-1.5 text-[clamp(26px,3.4vw,36px)] font-semibold tracking-tight"
                style={{ color: 'var(--page-fg)' }}
              >
                多元作品，随滚动立体展开
              </h2>
            </div>
            <p
              className="zh-copy max-w-[38ch] text-[13.5px] sm:text-right"
              style={{ color: 'var(--page-muted)' }}
            >
              移动指针感受舞台 3D 视差与分层景深；向下自然滚动，依次进入 {featuredList.length} 件各自独立的真实作品。
            </p>
          </motion.div>

        {/* ── md+ (≥768px)：不对称双栏 sticky ±7° 3D 主舞台 + 极简滚动章节 ── */}
        <div className="mt-10 hidden md:grid md:grid-cols-[minmax(0,1.16fr)_minmax(0,0.84fr)] md:items-start md:gap-8 lg:gap-12">
          {/* 左列：短暂 sticky 3D 舞台（最后一章结束后自然释放） */}
          <div className="sticky top-24">
            <FeaturedStage3D
              activeProject={activeProject}
              activeIndex={activeIndex}
              total={featuredList.length}
              playedSlugs={playedSlugs}
            />

            {/* 简洁章节快速定位条（随整页 --page-* 连续插值） */}
            <div
              role="group"
              aria-label="切换精选展映章节"
              className="mt-7 flex flex-wrap items-center gap-1.5 rounded-full border p-1"
              style={{
                borderColor: 'var(--page-border)',
                backgroundColor: 'var(--page-pill-bg)',
              }}
            >
              {featuredList.map((item, idx) => {
                const isActive = item.slug === activeProject.slug;
                const accent = getAccent(item.slug);
                return (
                  <button
                    key={item.slug}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      activateChapter(item.slug);
                      chapterRefs.current[item.slug]?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      });
                    }}
                    className="btn-interactive flex min-h-[32px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: isActive ? 'var(--page-pill-active-bg)' : 'transparent',
                      color: isActive ? 'var(--page-fg)' : 'var(--page-muted)',
                    }}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isActive ? accent.bar : 'bg-current opacity-35'
                      }`}
                    />
                    <span className="tabular-nums opacity-80">0{idx + 1}</span>
                    <span className="hidden lg:inline">{SHORT_NAMES[item.slug] || item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 右列：随页面自然向下滚动的极简作品章节（颜色绑定 --page-* 随明暗插值） */}
          <div className="divide-y" style={{ borderColor: 'var(--page-border)' }}>
            {featuredList.map((project, idx) => {
              const isActive = project.slug === activeProject.slug;
              const statusMeta = STATUS_META[project.status];
              const domainMeta = DOMAIN_META[project.domain];
              const accent = getAccent(project.slug);
              const ctaLabel = project.launch.ctaLabel || '查看详情';

              return (
                <article
                  key={project.slug}
                  ref={(el) => {
                    chapterRefs.current[project.slug] = el;
                  }}
                  data-chapter-slug={project.slug}
                  data-chapter-active={isActive ? 'true' : 'false'}
                  onClick={() => activateChapter(project.slug)}
                  className="flex min-h-[48vh] cursor-default flex-col justify-center py-8"
                >
                  <motion.div
                    initial={{ opacity: 0, y: 32, filter: 'blur(6px)' }}
                    whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    viewport={{ once: true, margin: '0px 0px 15% 0px' }}
                    transition={{ duration: 0.8, ease: [0, 0, 0.3, 1] }}
                    className={`relative pl-5 transition-opacity duration-200 ${
                      isActive ? 'opacity-100' : 'opacity-65 hover:opacity-90'
                    }`}
                  >
                    {/* 左侧极简竖向激活进度轨 */}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-1 left-0 w-[2.5px] rounded-full transition-colors duration-200 ${
                        isActive ? accent.bar : 'bg-white/20'
                      }`}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-2 text-[12px] font-medium"
                        style={{ color: 'var(--page-muted)' }}
                      >
                        <span
                          className="tabular-nums font-semibold"
                          style={{ color: 'var(--page-fg)' }}
                        >
                          0{idx + 1}
                        </span>
                        <span className="h-3 w-px" style={{ backgroundColor: 'var(--page-border)' }} />
                        <span>{domainMeta.shortLabel}</span>
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                        style={{
                          borderColor: 'var(--page-border)',
                          backgroundColor: 'var(--page-pill-bg)',
                          color: 'var(--page-fg)',
                        }}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                        {statusMeta.label}
                      </span>
                    </div>

                    <h3
                      className="mt-3.5 text-[24px] font-semibold tracking-tight lg:text-[26px]"
                      style={{ color: 'var(--page-fg)' }}
                    >
                      <Link
                        to={`/play/${project.slug}`}
                        className="transition-opacity hover:opacity-80"
                      >
                        {project.title}
                      </Link>
                    </h3>
                    <p
                      className="mt-1 text-[12.5px] font-medium"
                      style={{ color: 'var(--page-muted)' }}
                    >
                      {project.subtitle}
                    </p>
                    <p
                      className="zh-copy mt-3.5 text-[14.5px]"
                      style={{ color: 'var(--page-fg)' }}
                    >
                      {project.description}
                    </p>

                    <ul
                      className="zh-copy mt-4 space-y-2 text-[13px]"
                      style={{ color: 'var(--page-muted)' }}
                    >
                      {project.highlights.slice(0, 2).map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <CheckCircle2
                            className={`mt-1 h-3.5 w-3.5 shrink-0 ${accent.check}`}
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {project.slug === 'stock-price-reveal' && (
                        <span className="rounded-md border border-pink-300/35 bg-pink-400/18 px-2.5 py-0.5 text-[11px] font-medium text-pink-100">
                          A股/港股/美股 · PNG/CSV 导出
                        </span>
                      )}
                      {project.slug === 'stock-sim-game' && (
                        <span className="rounded-md border border-teal-300/35 bg-teal-400/18 px-2.5 py-0.5 text-[11px] font-medium text-teal-100">
                          可试玩 · 虚拟行情交易面板
                        </span>
                      )}
                      {project.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${accent.tag}`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-2.5">
                      <Link
                        to={`/play/${project.slug}`}
                        className={`btn-interactive inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-5 text-[13px] font-semibold ${accent.btn}`}
                      >
                        <span>{ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      {renderSecondaryAction(project)}
                    </div>
                  </motion.div>
                </article>
              );
            })}
          </div>
        </div>

        {/* ── 窄屏 / 手机端（<768px）：暗夜质感自然纵向展映卡，无 sticky 与 3D ── */}
        <div className="mt-8 space-y-6 md:hidden">
          {featuredList.map((project, idx) => {
            const statusMeta = STATUS_META[project.status];
            const domainMeta = DOMAIN_META[project.domain];
            const accent = getAccent(project.slug);
            const ctaLabel = project.launch.ctaLabel || '查看详情';

            return (
              <article
                key={project.slug}
                data-featured-mobile-card={project.slug}
                className="overflow-hidden rounded-[22px] border border-white/14 bg-[#111622]/94 text-white shadow-[0_18px_42px_rgba(0,0,0,0.28)]"
              >
                <Link
                  to={`/play/${project.slug}`}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="relative block aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-[#121622]"
                >
                  {renderMobilePreview(project.slug)}
                </Link>

                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-400">
                      <span className="tabular-nums font-semibold text-white">
                        0{idx + 1}
                      </span>
                      <span>· {domainMeta.shortLabel}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                      <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                      {statusMeta.label}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-[19px] font-semibold tracking-tight text-white">
                    <Link to={`/play/${project.slug}`}>{project.title}</Link>
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-300">
                    {project.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {project.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${accent.tag}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <Link
                      to={`/play/${project.slug}`}
                      className={`btn-interactive inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold ${accent.btn}`}
                    >
                      <span>{ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    {renderSecondaryAction(project, true)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        </div>
      </section>

      {/* 底部反向五层双驱动过渡带（#0d111a → 主题雾面 → 近白） */}
      <ThemeTransitionBand direction="to-light" />
    </div>
  );
}
