import { ArrowDownRight } from 'lucide-react';
import { useViewportActive } from '../hooks/useViewportActive';
import { Magnetic } from './motion-primitives/Magnetic';
import { ClickSpark } from './effects/ClickSpark';
import { HeroParticles } from './effects/HeroParticles';
import { HeroGeminiAurora } from './effects/HeroGeminiAurora';
import { HeroMosaicStage } from './hero/HeroMosaicStage';
import { MovingIndexRail } from './hero/MovingIndexRail';
import { projects } from '../data/projects';

const DISCIPLINE_TAGS = [
  'Web',
  'Desktop Tools',
  'Game Utility',
  'Data Viz',
  'AI Workflows',
  'Design Systems',
] as const;

/**
 * 首屏（近白光雾 + 英文编辑感左文右图 + 下方全宽双列反向弧线队列）
 */
export function HeroShowcase() {
  const { ref: sectionRef, isActive } = useViewportActive<HTMLElement>(0.08);

  return (
    <section
      ref={sectionRef}
      data-anim-active={isActive ? 'true' : 'false'}
      className="relative bg-transparent"
    >
      {/* 严格层级：全局背景 (-z-10) < Gemini 流光 (z-[1]) < 粒子 (z-[2]) < 文字与卡片 (z-10) */}
      <HeroGeminiAurora inViewport={isActive} />
      <HeroParticles containerRef={sectionRef} mode="hero-perimeter" className="z-[2]" />

      <div className="page-container relative z-10 grid grid-cols-1 items-center gap-8 pb-8 pt-12 sm:pb-12 sm:pt-16 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-12 lg:pb-12 lg:pt-16">
        {/* 左侧：英文编辑感主文案 + 必要中文辅助标签（绑定整页明暗变量） */}
        <div className="hero-entry-left text-center lg:text-left">
          <p
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium tracking-[0.12em] shadow-[var(--shadow-card)] backdrop-blur-xs"
            style={{
              backgroundColor: 'var(--page-pill-bg)',
              borderColor: 'var(--page-border)',
              color: 'var(--page-muted)',
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#7c6fe0]" />
            <span>JIUHUWEISI LAB</span>
            <span className="h-2.5 w-px" style={{ backgroundColor: 'var(--page-border)' }} />
            <span className="tracking-normal">个人创作实验室</span>
          </p>

          <h1
            className="mx-auto mt-6 max-w-[11ch] text-[clamp(40px,5.2vw,68px)] font-medium leading-[1.03] tracking-[-0.028em] lg:mx-0"
            style={{ color: 'var(--page-fg)' }}
          >
            Work, in motion.
          </h1>

          <p
            className="mx-auto mt-4 max-w-[38ch] text-[15.5px] leading-[1.6] sm:text-[16px] lg:mx-0"
            style={{ color: 'var(--page-muted)' }}
          >
            Websites, Windows desktop tools, market visualizers, and AI workflows — built and shared from one studio.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            {DISCIPLINE_TAGS.map((tag) => (
              <span
                key={tag}
                className="rounded-full border px-3 py-1 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--page-pill-bg)',
                  borderColor: 'var(--page-border)',
                  color: 'var(--page-fg)',
                }}
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Magnetic intensity={0.14} range={64} maxOffset={4}>
              <ClickSpark color="#7c6fe0" radius={20}>
                <a
                  href="#featured"
                  className="btn-interactive inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#1d1e26] px-6 text-[14px] font-medium text-white shadow-[0_8px_22px_rgba(29,30,38,0.16)] hover:bg-[#323442]"
                >
                  <span>Explore Selected</span>
                  <ArrowDownRight className="h-4 w-4" />
                </a>
              </ClickSpark>
            </Magnetic>
            <a
              href="#projects"
              className="btn-interactive inline-flex min-h-[44px] items-center rounded-full border px-6 text-[14px] font-medium shadow-[var(--shadow-card)]"
              style={{
                backgroundColor: 'var(--page-pill-bg)',
                borderColor: 'var(--page-border)',
                color: 'var(--page-fg)',
              }}
            >
              Full Index
            </a>
          </div>

          <p
            className="mt-6 text-[12px] tracking-[0.02em]"
            style={{ color: 'var(--page-muted)' }}
          >
            0{projects.length} verified works · 3 disciplines · 中文/EN
          </p>
        </div>

        {/* 右侧：4 件真实精选作品轮换主舞台 */}
        <div className="hero-entry-stage">
          <HeroMosaicStage inViewport={isActive} />
        </div>
      </div>

      {/* 下方全宽：双列反向弧线队列（全部 6 件真实作品） */}
      <MovingIndexRail />
    </section>
  );
}
