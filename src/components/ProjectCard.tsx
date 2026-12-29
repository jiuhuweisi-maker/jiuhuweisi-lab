import { useCallback, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { DOMAIN_META, STATUS_META, type ProjectItem } from '../data/projects';
import { ProjectPreviewGraphic } from './ProjectPreviewGraphic';

export interface ProjectCardProps {
  project: ProjectItem;
  variant?: 'featured-wide' | 'standard';
}

interface AccentConfig {
  labelText: string;
  badgeClass: string;
  dotClass: string;
  ctaClass: string;
  borderHoverClass: string;
  metaBadge?: string;
}

const PROJECT_ACCENT: Record<string, AccentConfig> = {
  // NEON RAIN 雨夜冰蓝霓虹
  'neon-rain': {
    labelText: 'text-[#0284c7]',
    badgeClass: 'border-sky-200 bg-sky-50 text-[#075985]',
    dotClass: 'bg-[#0ea5e9]',
    ctaClass: 'bg-[#0f172a] text-white hover:bg-[#1e293b]',
    borderHoverClass: 'hover:border-sky-300/85 focus-within:border-sky-300/85',
    metaBadge: '4K 音游 · 11 首曲库 · 60/120Hz',
  },
  // AKINA 01 赛道朱红橙
  'akina-01-drift': {
    labelText: 'text-[#c2410c]',
    badgeClass: 'border-orange-200 bg-orange-50 text-[#9a3412]',
    dotClass: 'bg-[#ea580c]',
    ctaClass: 'bg-[#d94832] text-white hover:bg-[#b83724]',
    borderHoverClass: 'hover:border-orange-300/85 focus-within:border-orange-300/85',
    metaBadge: 'Web 3D · 6 车实车 · 亲录车神 AI',
  },
  // 酒馆紫
  'bistros-tavern': {
    labelText: 'text-[#6d28d9]',
    badgeClass: 'border-violet-200 bg-violet-50 text-[#5b21b6]',
    dotClass: 'bg-[#7c3aed]',
    ctaClass: 'bg-[#5b21b6] text-white hover:bg-[#4c1d95]',
    borderHoverClass: 'hover:border-violet-300/80 focus-within:border-violet-300/80',
  },
  // Pukey 琥珀
  'pukey-auto-drink': {
    labelText: 'text-[#92400e]',
    badgeClass: 'border-amber-200 bg-amber-50 text-[#92400e]',
    dotClass: 'bg-[#d97706]',
    ctaClass: 'bg-[#1f1612] text-[#fde68a] hover:bg-[#322119]',
    borderHoverClass: 'hover:border-amber-300/80 focus-within:border-amber-300/80',
  },
  // 走势粉
  'stock-price-reveal': {
    labelText: 'text-[#be185d]',
    badgeClass: 'border-pink-200 bg-pink-50 text-[#9d174d]',
    dotClass: 'bg-[#db2777]',
    ctaClass: 'bg-[#9d174d] text-white hover:bg-[#831843]',
    borderHoverClass: 'hover:border-pink-300/80 focus-within:border-pink-300/80',
    metaBadge: 'A股/港股/美股 · PNG/CSV 导出',
  },
  // 模拟交易青绿
  'stock-sim-game': {
    labelText: 'text-[#0f766e]',
    badgeClass: 'border-teal-200 bg-teal-50 text-[#115e59]',
    dotClass: 'bg-[#0d9488]',
    ctaClass: 'bg-[#0f766e] text-white hover:bg-[#115e59]',
    borderHoverClass: 'hover:border-teal-300/80 focus-within:border-teal-300/80',
    metaBadge: '可试玩 · 虚拟行情交易面板',
  },
  // 实验室蓝
  'ai-automation-lab': {
    labelText: 'text-[#1d4ed8]',
    badgeClass: 'border-blue-200 bg-blue-50 text-[#1e40af]',
    dotClass: 'bg-[#2563eb]',
    ctaClass: 'bg-[#1d4ed8] text-white hover:bg-[#1e40af]',
    borderHoverClass: 'hover:border-blue-300/80 focus-within:border-blue-300/80',
  },
  // Skills 绿
  'web-frontend-design': {
    labelText: 'text-[#15803d]',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-[#166534]',
    dotClass: 'bg-[#16a34a]',
    ctaClass: 'bg-[#166534] text-white hover:bg-[#14532d]',
    borderHoverClass: 'hover:border-emerald-400/80 focus-within:border-emerald-400/80',
  },
  // 凑企鹅 雪地冰蓝
  'minato-penguin': {
    labelText: 'text-[#0369a1]',
    badgeClass: 'border-sky-200 bg-sky-50 text-[#075985]',
    dotClass: 'bg-[#0284c7]',
    ctaClass: 'bg-[#142a4c] text-white hover:bg-[#0f213d]',
    borderHoverClass: 'hover:border-sky-300/80 focus-within:border-sky-300/80',
    metaBadge: '独立 3D 预览 · /penguin/',
  },
  // 静物叠塔 棚拍石板灰
  'monolith-stack': {
    labelText: 'text-[#334155]',
    badgeClass: 'border-slate-200 bg-slate-50 text-[#334155]',
    dotClass: 'bg-[#475569]',
    ctaClass: 'bg-[#1d1e26] text-white hover:bg-[#0f172a]',
    borderHoverClass: 'hover:border-slate-400/80 focus-within:border-slate-400/80',
    metaBadge: '懒加载 · 白昼/暗夜双光影',
  },
};

const DEFAULT_ACCENT: AccentConfig = {
  labelText: 'text-[#1d4ed8]',
  badgeClass: 'border-slate-200 bg-slate-50 text-[#334155]',
  dotClass: 'bg-[#0071e3]',
  ctaClass: 'bg-[#1d1e26] text-white hover:bg-black',
  borderHoverClass: 'hover:border-black/[0.16] focus-within:border-black/[0.16]',
};

/**
 * 全部作品三层结构卡片（Shift Card 覆盖式 highlights 揭示）：
 * - 层 1：预览窗（hover/focus 预览 scale 1.03；底部滑出真实 highlights 一行，不撑高布局）
 * - 层 2：纯白标题与简介区（每项目一强调色，带色 Badge 替代同款灰框）
 * - 层 3：浅灰托盘层（灰色只用托盘层，放真实元信息与 CTA）
 */
export function ProjectCard({ project, variant = 'standard' }: ProjectCardProps) {
  const location = useLocation();
  const cardRef = useRef<HTMLElement | null>(null);
  const statusMeta = STATUS_META[project.status];
  const domainMeta = DOMAIN_META[project.domain];
  const accent = PROJECT_ACCENT[project.slug] || DEFAULT_ACCENT;
  const isSkills = project.slug === 'web-frontend-design';
  const isWide = variant === 'featured-wide';
  const isStockKline = project.preview.kind === 'stock-kline';
  const [isStockHovered, setIsStockHovered] = useState(false);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el || e.pointerType !== 'mouse') return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--bento-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--bento-y', `${e.clientY - rect.top}px`);
  }, []);

  const ctaLabel =
    project.launch.ctaLabel ||
    (project.launch.mode === 'internal'
      ? '立即试玩'
      : project.launch.mode === 'iframe'
        ? '站内预览'
        : '查看详情');

  const firstHighlight = project.highlights[0] || '';

  return (
    <article
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onMouseEnter={isStockKline ? () => setIsStockHovered(true) : undefined}
      onMouseLeave={isStockKline ? () => setIsStockHovered(false) : undefined}
      onFocus={isStockKline ? () => setIsStockHovered(true) : undefined}
      onBlur={isStockKline ? () => setIsStockHovered(false) : undefined}
      data-project-card={project.slug}
      data-card-variant={variant}
      className={`bento-card group relative z-10 flex h-full flex-col overflow-hidden rounded-[22px] border border-black/[0.08] bg-white shadow-[var(--shadow-card)] transition-[transform,border-color,box-shadow] duration-150 ease-out hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] focus-within:-translate-y-1 focus-within:shadow-[var(--shadow-card-hover)] ${accent.borderHoverClass} ${
        isSkills ? 'skills-folded-card' : ''
      }`}
    >
      {/* 层 1：预览区（覆盖式 highlights 浮层绝不撑高卡片布局） */}
      <Link
        to={`/play/${project.slug}`}
        state={{ fromSearch: location.search }}
        tabIndex={-1}
        aria-hidden="true"
        className={`relative block w-full overflow-hidden border-b border-black/[0.06] bg-[#1a1822] ${
          isWide ? 'aspect-[16/9] lg:aspect-[21/10]' : 'aspect-[16/10]'
        }`}
      >
        <div className="h-full w-full transition-transform duration-150 ease-out group-hover:scale-[1.03] group-focus-within:scale-[1.03]">
          <ProjectPreviewGraphic
            kind={project.preview.kind}
            image={project.preview.image}
            alt={project.preview.alt}
            title={project.title}
            stockVariant={project.slug === 'stock-price-reveal' ? 'reveal' : 'kline'}
            hovered={isStockHovered}
          />
        </div>

        {/* 覆盖式真实 highlights 滑出浮层（hover / focus-within） */}
        {firstHighlight && (
          <div className="shift-overlay-drawer pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0d111a]/92 via-[#0d111a]/76 to-transparent px-4 pb-3 pt-8">
            <p className="line-clamp-1 text-[12px] font-medium text-white/95">
              {firstHighlight}
            </p>
          </div>
        )}
      </Link>

      {/* 层 2：纯白标题与带色 Badge 区 */}
      <div className={`flex flex-1 flex-col bg-white ${isWide ? 'p-6' : 'p-5'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium ${accent.labelText}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${accent.dotClass}`} />
            {domainMeta.shortLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass} border-black/[0.05]`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </span>
        </div>

        <h3
          className={`mt-3 font-semibold tracking-tight text-[#1d1e26] ${
            isWide ? 'text-[21px]' : 'text-[17.5px]'
          }`}
        >
          <Link
            to={`/play/${project.slug}`}
            state={{ fromSearch: location.search }}
            className="transition-colors duration-120 hover:opacity-80"
          >
            {project.title}
          </Link>
        </h3>

        <p className="zh-copy mt-2 line-clamp-2 text-[14px] text-[#585b68]">
          {project.description}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {accent.metaBadge && (
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${accent.badgeClass}`}
            >
              {accent.metaBadge}
            </span>
          )}
          {project.tags.slice(0, isWide ? 3 : 2).map((tag) => (
            <span
              key={tag}
              className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${accent.badgeClass}`}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* 层 3：浅灰托盘层（全卡唯一灰色背景层，承载真实元信息与 CTA） */}
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-black/[0.06] bg-[#f4f4f1] px-5 py-3.5">
        <span className="min-w-0 truncate tabular-nums text-[11.5px] font-medium text-[#585b68]">
          更新 {project.updatedAt}
        </span>
        <Link
          to={`/play/${project.slug}`}
          state={{ fromSearch: location.search }}
          className={`btn-interactive inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-medium ${accent.ctaClass}`}
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-120 ease-out group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}
