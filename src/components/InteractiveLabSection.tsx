import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Box, Pause, Play, Sparkles } from 'lucide-react';
import { useViewportActive } from '../hooks/useViewportActive';
import { usePerfTier } from '../hooks/usePerfTier';
import { GooeySlider } from './ui/GooeySlider';
import { SlidingNumber } from './motion/SlidingNumber';
import { HeroParticles } from './effects/HeroParticles';
import { StageBorderBeam } from './ui/StageBorderBeam';
import { BeamField } from './ui/BeamField';
import { InView } from './motion-primitives/InView';
import { MonolithStackCover } from './covers/MonolithStackCover';

/**
 * 交互实验区（#lab 内容体，由 HomePage 外层 #lab 壳懒加载挂载）：
 * - 与「可试玩」小游戏明确区分，单独以冷灰背景带呈现。
 * - 收录 3 个真正可操作的 UI / 动效小样：Gooey 液态滑块、稀疏粒子指针交互、边缘流光与焦点扫光。
 */
export function InteractiveLabSection() {
  const perfTier = usePerfTier();
  const { ref: beamCardRef, isActive: beamInViewport } = useViewportActive<HTMLElement>(0.08);
  const [gooeyValue, setGooeyValue] = useState(64);
  const [particleDensity, setParticleDensity] = useState<'sparse' | 'medium'>('sparse');
  const [particlesPaused, setParticlesPaused] = useState(false);
  const [beamEnabled, setBeamEnabled] = useState(true);
  const [beamHovered, setBeamHovered] = useState(false);
  const [beamText, setBeamText] = useState('');
  const sandboxRef = useRef<HTMLDivElement | null>(null);

  return (
    <div className="page-container">
        <InView className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/85 px-3 py-1 text-[11.5px] font-medium text-[#515154]">
              <Sparkles className="h-3.5 w-3.5 text-[#0071e3]" />
              交互实验
            </span>
            <h2 className="mt-3 text-[28px] font-semibold tracking-tight text-[#1d1d1f]">
              动效与控件小样
            </h2>
            <p className="mt-1.5 max-w-[56ch] text-[14px] leading-relaxed text-[#6e6e73]">
              这里存放本站实际复用的 UI 交互实验，可以直接拖动、悬停或点击体验，与上面的正式作品与可试玩项目区分归类。
            </p>
          </div>
          <span className="tabular-nums text-[12.5px] text-[#86868b]">
            3 组控件小样 · 1 个 3D 互动实验
          </span>
        </InView>

        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* 实验 1：Gooey 液态滑块 */}
          <InView delay={0.02}>
            <article className="flex h-full flex-col rounded-[22px] border border-black/[0.07] bg-white p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3]/10 px-2.5 py-1 text-[11px] font-medium text-[#005bb5]">
                  交互实验
                </span>
                <span className="text-[11px] text-[#86868b]">Gooey Slider</span>
              </div>

              <h3 className="mt-3 text-[16.5px] font-semibold tracking-tight text-[#1d1d1f]">
                液态弹性滑块
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#6e6e73]">
                基于原生 range 语义叠加液态拖尾，保留键盘方向键、焦点与减少动效降级。
              </p>

              <div className="mt-auto pt-5">
                <div className="rounded-2xl border border-black/[0.06] bg-[#f5f5f7] p-4">
                  <div className="mb-3 flex items-baseline justify-between">
                    <span className="text-[12px] font-medium text-[#6e6e73]">当前数值</span>
                    <span className="inline-flex items-baseline gap-0.5 text-[24px] font-semibold tracking-tight text-[#1d1d1f]">
                      <SlidingNumber value={gooeyValue} />
                      <span className="text-[13px] font-medium text-[#86868b]">%</span>
                    </span>
                  </div>
                  <GooeySlider
                    id="lab-gooey-slider"
                    min={0}
                    max={100}
                    step={1}
                    value={gooeyValue}
                    onValueChange={setGooeyValue}
                    ariaLabel="Gooey 液态滑块实验数值"
                    formatTooltip={(v) => `${Math.round(v)}%`}
                    tone="light"
                  />
                </div>
              </div>
            </article>
          </InView>

          {/* 实验 2：稀疏粒子指针交互 */}
          <InView delay={0.06}>
            <article className="flex h-full flex-col rounded-[22px] border border-black/[0.07] bg-white p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3]/10 px-2.5 py-1 text-[11px] font-medium text-[#005bb5]">
                  交互实验
                </span>
                <span className="text-[11px] text-[#86868b]">Canvas 2D</span>
              </div>

              <h3 className="mt-3 text-[16.5px] font-semibold tracking-tight text-[#1d1d1f]">
                稀疏粒子指针场
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#6e6e73]">
                在沙盒内移动指针观察轻排斥，点击出现极淡涟漪；离屏或手动暂停时停止绘制。
              </p>

              <div className="mt-auto pt-5">
                <div
                  ref={sandboxRef}
                  data-lab-particle-sandbox="true"
                  className="relative h-[126px] overflow-hidden rounded-2xl border border-black/[0.07] bg-[#f7f9fc]"
                >
                  <HeroParticles
                    containerRef={sandboxRef}
                    mode="sandbox"
                    density={particleDensity}
                    paused={particlesPaused}
                  />
                  <div className="pointer-events-none relative z-10 flex h-full items-center justify-center px-4 text-center">
                    <span className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-medium text-[#6e6e73] backdrop-blur-xs">
                      {particlesPaused
                        ? '已暂停'
                        : particleDensity === 'medium'
                          ? '36 粒 · 轻移指针试试'
                          : '22 粒 · 轻移指针试试'}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div
                    role="group"
                    aria-label="粒子密度"
                    className="inline-flex items-center gap-0.5 rounded-full bg-black/[0.05] p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={particleDensity === 'sparse'}
                      onClick={() => setParticleDensity('sparse')}
                      className={`btn-interactive min-h-[30px] cursor-pointer rounded-full px-3 text-[12px] font-medium ${
                        particleDensity === 'sparse'
                          ? 'bg-white text-[#1d1d1f] shadow-xs'
                          : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                      }`}
                    >
                      稀疏
                    </button>
                    <button
                      type="button"
                      aria-pressed={particleDensity === 'medium'}
                      onClick={() => setParticleDensity('medium')}
                      className={`btn-interactive min-h-[30px] cursor-pointer rounded-full px-3 text-[12px] font-medium ${
                        particleDensity === 'medium'
                          ? 'bg-white text-[#1d1d1f] shadow-xs'
                          : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                      }`}
                    >
                      适中
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-pressed={particlesPaused}
                    onClick={() => setParticlesPaused((p) => !p)}
                    className="btn-interactive inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-black/[0.09] bg-white px-3 text-[12px] font-medium text-[#1d1d1f] hover:bg-black/[0.03]"
                  >
                    {particlesPaused ? (
                      <>
                        <Play className="h-3 w-3 translate-x-[0.5px]" />
                        <span>运行</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3 w-3" />
                        <span>暂停</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          </InView>

          {/* 实验 3：边缘流光与焦点扫光（接入视口可见性暂停，离屏零重绘） */}
          <InView delay={0.1}>
            <article
              ref={beamCardRef}
              className="flex h-full flex-col rounded-[22px] border border-black/[0.07] bg-white p-5 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3]/10 px-2.5 py-1 text-[11px] font-medium text-[#005bb5]">
                  交互实验
                </span>
                <span className="text-[11px] text-[#86868b]">Border Beam</span>
              </div>

              <h3 className="mt-3 text-[16.5px] font-semibold tracking-tight text-[#1d1d1f]">
                边缘流光与焦点扫光
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-[#6e6e73]">
                零 JS 循环纯 CSS 绕边细流光；下方输入框仅在聚焦瞬间扫光一次，失焦后恢复安静。
              </p>

              <div className="mt-auto pt-5">
                <StageBorderBeam
                  theme="light"
                  active={beamEnabled && beamInViewport && perfTier < 2}
                  hovered={beamHovered}
                  radiusClass="rounded-2xl"
                >
                  <div
                    onPointerEnter={() => setBeamHovered(true)}
                    onPointerLeave={() => setBeamHovered(false)}
                    className="rounded-2xl border border-black/[0.08] bg-[#f8fafc] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[#515154]">
                        卡片边缘流光
                      </span>
                      <button
                        type="button"
                        aria-pressed={beamEnabled}
                        onClick={() => setBeamEnabled((v) => !v)}
                        className={`btn-interactive min-h-[28px] cursor-pointer rounded-full px-3 text-[11.5px] font-medium ${
                          beamEnabled
                            ? 'bg-[#0071e3] text-white'
                            : 'border border-black/[0.1] bg-white text-[#515154]'
                        }`}
                      >
                        {beamEnabled ? '已开启' : '已暂停'}
                      </button>
                    </div>

                    <BeamField radiusClass="rounded-[10px]">
                      <input
                        id="lab-beam-input"
                        type="text"
                        value={beamText}
                        onChange={(e) => setBeamText(e.target.value)}
                        placeholder="点击聚焦测试单次扫光…"
                        aria-label="测试输入框焦点扫光"
                        className="min-h-[38px] w-full rounded-[10px] border border-black/[0.1] bg-white px-3 text-[13px] text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/15"
                      />
                    </BeamField>
                  </div>
                </StageBorderBeam>
              </div>
            </article>
          </InView>
        </div>

        {/* 轻量 3D 互动实验入口卡片（纯 SVG 封面，点击跳转懒加载路由 /play/monolith-stack） */}
        <InView delay={0.14} className="mt-5">
          <article className="group grid grid-cols-1 overflow-hidden rounded-[22px] border border-black/[0.07] bg-white shadow-[var(--shadow-card)] transition-[box-shadow,border-color] duration-200 hover:border-slate-300/90 hover:shadow-[var(--shadow-card-hover)] md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
            <Link
              to="/play/monolith-stack"
              tabIndex={-1}
              aria-hidden="true"
              className="relative block aspect-[16/10] w-full overflow-hidden border-b border-black/[0.06] md:aspect-auto md:min-h-[190px] md:border-b-0 md:border-r"
            >
              <div className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.03]">
                <MonolithStackCover />
              </div>
            </Link>

            <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 md:flex-row md:items-center md:gap-8">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#334155]">
                    <Box className="h-3 w-3" />
                    3D 空间实验
                  </span>
                  <span className="text-[11px] text-[#86868b]">Three.js · 按需懒加载</span>
                </div>
                <h3 className="mt-2.5 text-[19px] font-semibold tracking-tight text-[#1d1e26]">
                  <Link to="/play/monolith-stack" className="hover:opacity-80">
                    静物叠塔 · Monolith Stack
                  </Link>
                </h3>
                <p className="zh-copy mt-1 max-w-[52ch] text-[13.5px] text-[#585b68]">
                  等轴正交棚拍几何堆叠小游戏，内置五声音阶合成音效与白昼/暗夜双展厅光影；首页仅渲染静态矢量封面，点击后按需加载 3D 引擎。
                </p>
              </div>

              <div className="shrink-0">
                <Link
                  to="/play/monolith-stack"
                  data-lab-monolith-entry="true"
                  className="btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#1d1e26] px-5 text-[13.5px] font-medium text-white hover:bg-[#0f172a]"
                >
                  <span>进入 3D 体验</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </article>
        </InView>
      </div>
  );
}

export default InteractiveLabSection;
