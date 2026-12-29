import { useState } from 'react';
import { Bot, Check, Cpu, LayoutGrid, Sparkles } from 'lucide-react';
import type { PreviewKind } from '../data/projects';
import { useViewportActive } from '../hooks/useViewportActive';
import { MiniStockPreview } from '../games/stock-price-reveal/MiniStockPreview';
import { PukeyMotionCover } from './covers/PukeyMotionCover';
import { StockSimMotionCover } from './covers/StockSimMotionCover';
import { MonolithStackCover } from './covers/MonolithStackCover';
import { AkinaDriftMotionCover } from './covers/AkinaDriftMotionCover';
import { NeonRainMotionCover } from './covers/NeonRainMotionCover';

interface ProjectPreviewGraphicProps {
  kind: PreviewKind;
  image?: string;
  alt?: string;
  title: string;
  stockVariant?: 'reveal' | 'kline';
  hovered?: boolean;
}

/**
 * 作品专属封面区（一卡一招，各自贴合内容）：
 * - Bistro's Tavern：真实像素风大图 + 暖琥珀灯火微闪 + 窗外月光呼吸 + 悬停微视差。
 * - 《酒诡 Pukey》：三只酒杯液面缓涨落 + 上浮气泡 + 悬停中杯升高一档。
 * - 股票模拟交易小游戏：K 线逐根生长 + B/S 呼吸脉冲 + 悬停新长一根虚拟阳线。
 * - 股票走势揭晓工作台：行情线循环描绘 + 末端光点 + 悬停加速播放头扫过。
 * - AI 自动化实验室：Agent 节点网络数据流（5 节点 + 沿线光点 + 悬停加速亮起）。
 * - Web Frontend Design Skills：绿色虚线方格 + 折角翻转 + 清单逐行淡入打勾。
 */
export function ProjectPreviewGraphic({
  kind,
  image,
  alt,
  title,
  stockVariant = 'kline',
  hovered = false,
}: ProjectPreviewGraphicProps) {
  const { ref, isActive } = useViewportActive<HTMLDivElement>(0.12);
  const [imgLoaded, setImgLoaded] = useState(false);

  if (image) {
    const isTavern = kind === 'tavern-grid';
    const isPenguin = kind === 'minato-penguin';
    return (
      <div
        ref={ref}
        data-anim-active={isActive ? 'true' : 'false'}
        className={`relative h-full w-full overflow-hidden ${
          isPenguin ? 'bg-[#cfe8f8]' : 'bg-[#1a1822]'
        }`}
      >
        <img
          src={image}
          srcSet={isTavern ? "/images/covers/bistros-tavern-800.webp 800w, /images/covers/bistros-tavern-hero.webp 1600w" : undefined}
          sizes="(max-width: 640px) 100vw, 960px"
          alt={alt || title}
          loading="lazy"
          decoding="async"
          onLoad={() => setImgLoaded(true)}
          className={`h-full w-full object-cover object-center transition-[opacity,transform] duration-300 ease-out ${
            isTavern ? 'pixel-art-crisp cover-tavern-img' : ''
          } ${isPenguin ? 'cover-penguin-img' : ''} ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
        />
        {isTavern && (
          <>
            {/* 像素灯火暖光微闪 */}
            <div
              aria-hidden="true"
              className="cover-tavern-lantern pointer-events-none absolute inset-0"
            />
            {/* 窗外冷月光呼吸 */}
            <div
              aria-hidden="true"
              className="cover-tavern-moon pointer-events-none absolute inset-0"
            />
          </>
        )}
        {isPenguin && (
          <>
            {/* 凑企鹅漫画 hey? 气泡预览动画 */}
            <span
              aria-hidden="true"
              className="cover-penguin-bubble pointer-events-none"
            >
              hey?
            </span>
            {/* 轻量雪花点缀 */}
            <span aria-hidden="true" className="cover-penguin-snow cover-penguin-snow-1 pointer-events-none" />
            <span aria-hidden="true" className="cover-penguin-snow cover-penguin-snow-2 pointer-events-none" />
            <span aria-hidden="true" className="cover-penguin-snow cover-penguin-snow-3 cover-penguin-snow-sec pointer-events-none" />
            <span aria-hidden="true" className="cover-penguin-snow cover-penguin-snow-4 cover-penguin-snow-sec pointer-events-none" />
          </>
        )}
      </div>
    );
  }

  if (kind === 'stock-kline') {
    return (
      <MiniStockPreview
        stockId="1.600519"
        variant={stockVariant}
        compact
        boostOnHover={hovered}
      />
    );
  }

  if (kind === 'game-deck') {
    return <PukeyMotionCover compact />;
  }

  if (kind === 'stock-sim-game') {
    return <StockSimMotionCover compact />;
  }

  if (kind === 'monolith-stack') {
    return <MonolithStackCover compact />;
  }

  if (kind === 'akina-01-drift') {
    return <AkinaDriftMotionCover compact />;
  }

  if (kind === 'neon-rain') {
    return <NeonRainMotionCover compact />;
  }

  return (
    <div
      ref={ref}
      data-anim-active={isActive ? 'true' : 'false'}
      className="relative h-full w-full overflow-hidden"
    >
      {/* AI 自动化实验室：多 Agent 节点网络数据流（告别纯深蓝底加文字） */}
      {kind === 'lab-nodes' && (
        <div
          data-ai-network-cover="true"
          className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0b1324] via-[#101e38] to-[#081020] p-4 text-white"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-24"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(96, 165, 250, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(96, 165, 250, 0.22) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />

          {/* 顶部精简标识条 */}
          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-300/28 bg-blue-950/75 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-blue-100">
              <Bot className="h-3 w-3 text-sky-300" />
              Agent 协作网络
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-300/20 bg-slate-900/70 px-2 py-0.5 text-[9.5px] font-medium text-sky-200/90">
              <Cpu className="h-2.5 w-2.5" />
              多模型实践
            </span>
          </div>

          {/* 核心主体：SVG 节点网络拓扑与沿线流动数据包 */}
          <svg
            viewBox="0 0 420 180"
            className="relative z-10 my-1 block h-full w-full min-h-[120px]"
            role="img"
            aria-label="AI 自动化实验室示意：Planner、Router、Vision、Tools、Memory 节点数据流网络"
          >
            {/* 连接线 */}
            <g stroke="rgba(96, 165, 250, 0.34)" strokeWidth="1.4" fill="none">
              <line x1="66" y1="88" x2="178" y2="54" />
              <line x1="66" y1="88" x2="178" y2="128" />
              <line x1="178" y1="54" x2="310" y2="44" />
              <line x1="178" y1="54" x2="310" y2="132" />
              <line x1="178" y1="128" x2="310" y2="132" />
              <line x1="310" y1="44" x2="366" y2="88" strokeDasharray="3 4" />
              <line x1="310" y1="132" x2="366" y2="88" strokeDasharray="3 4" />
            </g>

            {/* 沿线流动发光数据包（纯 transform/opacity） */}
            <g className="cover-ai-packet cover-ai-packet-1">
              <circle cx="0" cy="0" r="3.4" fill="#7dd3fc" />
              <circle cx="0" cy="0" r="7" fill="#38bdf8" fillOpacity="0.28" />
            </g>
            <g className="cover-ai-packet cover-ai-packet-2">
              <circle cx="0" cy="0" r="3.2" fill="#a5b4fc" />
              <circle cx="0" cy="0" r="6.5" fill="#818cf8" fillOpacity="0.28" />
            </g>
            <g className="cover-ai-packet cover-ai-packet-3 cover-ai-packet-sec">
              <circle cx="0" cy="0" r="3" fill="#5eead4" />
              <circle cx="0" cy="0" r="6" fill="#2dd4bf" fillOpacity="0.26" />
            </g>
            <g className="cover-ai-packet cover-ai-packet-4 cover-ai-packet-sec">
              <circle cx="0" cy="0" r="3" fill="#60a5fa" />
              <circle cx="0" cy="0" r="6" fill="#3b82f6" fillOpacity="0.26" />
            </g>

            {/* 5 个语义化 Agent 节点 */}
            {[
              { x: 66, y: 88, label: 'Planner', sub: '规划', color: '#38bdf8', delay: '0ms' },
              { x: 178, y: 54, label: 'Router', sub: '路由', color: '#818cf8', delay: '70ms' },
              { x: 178, y: 128, label: 'Vision', sub: '视觉', color: '#2dd4bf', delay: '140ms' },
              { x: 310, y: 44, label: 'Tools', sub: '工具', color: '#60a5fa', delay: '210ms' },
              { x: 310, y: 132, label: 'Memory', sub: '记录', color: '#a78bfa', delay: '280ms' },
            ].map((node) => (
              <g
                key={node.label}
                transform={`translate(${node.x}, ${node.y})`}
                className="cover-ai-node"
                style={{ transitionDelay: node.delay }}
              >
                <circle
                  className="cover-ai-node-ring"
                  cx="0"
                  cy="0"
                  r="22"
                  fill={node.color}
                  fillOpacity="0.14"
                />
                <rect
                  x="-36"
                  y="-16"
                  width="72"
                  height="32"
                  rx="10"
                  fill="#0f1c33"
                  stroke={node.color}
                  strokeOpacity="0.58"
                  strokeWidth="1.2"
                  className="cover-ai-node-box"
                  style={{ transitionDelay: node.delay }}
                />
                <circle cx="-22" cy="0" r="3" fill={node.color} />
                <text
                  x="-14"
                  y="-1"
                  fill="#f8fafc"
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
                >
                  {node.label}
                </text>
                <text
                  x="-14"
                  y="10"
                  fill="#94a3b8"
                  fontSize="8.5"
                  fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
                >
                  {node.sub}
                </text>
              </g>
            ))}

            {/* 右侧输出端点 */}
            <g transform="translate(366, 88)">
              <circle cx="0" cy="0" r="10" fill="#1e3a5f" stroke="#7dd3fc" strokeWidth="1.2" />
              <circle cx="0" cy="0" r="3.5" fill="#7dd3fc" className="preview-anim-dot" />
            </g>
          </svg>

          {/* 底部轻量真实方向徽章 */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-blue-100/80">
            <span className="truncate">脱敏脚本与阶段性实验记录</span>
            <span className="shrink-0 rounded border border-blue-300/22 bg-blue-950/60 px-1.5 py-0.5 text-[9px] text-sky-200">
              示意拓扑
            </span>
          </div>
        </div>
      )}

      {/* Web Frontend Design Skills：绿色虚线网格 + 折角翻转 + 核验清单逐行淡入打勾 */}
      {kind === 'skill-cards' && (
        <div
          className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#f2f7f3] p-4 text-[#14301f]"
          style={{
            backgroundImage: [
              'linear-gradient(to right, rgba(21, 128, 61, 0.11) 1px, transparent 1px)',
              'linear-gradient(to bottom, rgba(21, 128, 61, 0.11) 1px, transparent 1px)',
            ].join(', '),
            backgroundSize: '20px 20px',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#15803d]/25 bg-white text-[#15803d] shadow-xs">
              <LayoutGrid className="h-4 w-4" />
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#15803d]/25 bg-white/92 px-2.5 py-0.5 text-[9.5px] font-semibold tracking-wider text-[#166534]">
              <Sparkles className="h-3 w-3" />
              AGENT SKILLS
            </span>
          </div>

          <div className="mt-2 space-y-1.5">
            {[
              {
                name: 'frontend-layout-systems',
                desc: '响应式与间距栅格规范',
                cls: 'cover-skills-row-1',
              },
              {
                name: 'react-ui-library-selection',
                desc: '动效与许可核验清单',
                cls: 'cover-skills-row-2',
              },
              {
                name: 'accessibility-check',
                desc: '对比度与键盘焦点态',
                cls: 'cover-skills-row-3',
              },
            ].map((item) => (
              <div
                key={item.name}
                className={`cover-skills-row ${item.cls} flex items-center gap-2 rounded-lg border border-dashed border-[#15803d]/32 bg-white/94 px-2.5 py-1.5`}
              >
                <span className="cover-skills-check inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#15803d] text-white">
                  <Check className="h-2.5 w-2.5 stroke-[2.8]" />
                </span>
                <div className="min-w-0">
                  <div className="truncate font-mono text-[10px] font-semibold text-[#14301f]">
                    {item.name}
                  </div>
                  <div className="truncate text-[9px] text-[#3f624e]">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
