import { useId } from 'react';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { motion } from 'motion/react';
import { useViewportActive } from '../../hooks/useViewportActive';

interface StockSimMotionCoverProps {
  compact?: boolean;
  playReveal?: boolean;
  hideFooter?: boolean;
}

const CANDLES = [
  { x: 44, o: 184, c: 170, h: 162, l: 194, v: 20 },
  { x: 71, o: 170, c: 179, h: 164, l: 188, v: 15 },
  { x: 98, o: 179, c: 156, h: 148, l: 184, v: 28 },
  { x: 125, o: 156, c: 164, h: 149, l: 176, v: 18 },
  { x: 152, o: 164, c: 140, h: 132, l: 170, v: 34 },
  { x: 179, o: 140, c: 148, h: 134, l: 158, v: 20 },
  { x: 206, o: 148, c: 122, h: 112, l: 154, v: 38 },
  { x: 233, o: 122, c: 104, h: 96, l: 128, v: 42 },
  { x: 260, o: 104, c: 118, h: 98, l: 126, v: 26 },
  { x: 287, o: 118, c: 96, h: 88, l: 124, v: 31 },
  { x: 314, o: 96, c: 108, h: 90, l: 118, v: 22 },
  { x: 341, o: 108, c: 86, h: 78, l: 114, v: 36 },
  { x: 368, o: 86, c: 98, h: 80, l: 108, v: 24 },
  { x: 395, o: 98, c: 78, h: 70, l: 104, v: 32 },
];

const MA_PATH = 'M44,179 Q98,166 152,151 T260,113 T368,93 L395,86';

/**
 * 「股票模拟交易小游戏」精修动态封面：
 * - 深青墨背景 + K 线逐根生长 + B/S 呼吸脉冲 + 悬停新长一根虚拟阳线。
 * - 明确标注虚拟行情、模拟事件与非投资建议。
 */
export function StockSimMotionCover({
  compact = false,
  playReveal = false,
  hideFooter = false,
}: StockSimMotionCoverProps) {
  const { ref, isActive } = useViewportActive<HTMLDivElement>(0.08);
  const reduced = useReducedMotionPref();
  const animate = playReveal && !compact && !reduced;
  const uid = useId().replace(/:/g, '');
  const maGradId = `simMaGrad-${uid}`;

  return (
    <div
      ref={ref}
      data-anim-active={isActive ? 'true' : 'false'}
      data-stock-sim-preview="ready"
      className="relative h-full w-full overflow-hidden bg-[#08131b] text-white select-none"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 75% 60% at 28% 28%, rgba(20, 184, 166, 0.22) 0%, transparent 68%), radial-gradient(ellipse 65% 55% at 80% 72%, rgba(56, 189, 248, 0.14) 0%, transparent 68%)',
      }}
    >
      {/* 极细金融网格背景 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,175,204,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,175,204,0.16) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      <motion.svg
        viewBox="0 0 480 300"
        initial={animate ? { opacity: 0.55, scale: 1.03 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 block h-full w-full"
        role="img"
        aria-label="股票模拟交易小游戏示意封面：虚拟 K 线、买卖决策点与模拟事件卡"
      >
        <defs>
          <linearGradient id={maGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#5eead4" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* 左上清晰定位徽章 */}
        <g transform="translate(26, 22)">
          <rect
            width="138"
            height="24"
            rx="12"
            fill="rgba(15, 23, 42, 0.72)"
            stroke="rgba(94, 234, 212, 0.32)"
            strokeWidth="1"
          />
          <circle cx="13" cy="12" r="3.5" fill="#2dd4bf" />
          <text
            x="24"
            y="16"
            fill="#e2e8f0"
            fontSize="11"
            fontWeight="600"
            fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
          >
            现金账户 · 无限模拟
          </text>
        </g>

        {/* 成交量柱 */}
        {CANDLES.map((c, idx) => {
          const isUp = c.c <= c.o;
          return (
            <rect
              key={`v-${c.x}`}
              x={c.x - 5}
              y={254 - c.v * 0.75}
              width="10"
              height={c.v * 0.75}
              rx="2"
              fill={isUp ? '#fb617e' : '#34d399'}
              fillOpacity="0.24"
              className="cover-sim-candle"
              style={{ animationDelay: `${idx * 0.14}s` }}
            />
          );
        })}

        {/* 平滑均线 */}
        <path
          d={MA_PATH}
          fill="none"
          stroke={`url(#${maGradId})`}
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* K 线蜡烛序列：循环逐根生长 */}
        {CANDLES.map((c, idx) => {
          const isUp = c.c <= c.o;
          const color = isUp ? '#fb617e' : '#34d399';
          const top = Math.min(c.o, c.c);
          const bodyH = Math.max(4, Math.abs(c.c - c.o));
          return (
            <g
              key={c.x}
              className="cover-sim-candle"
              style={{ animationDelay: `${idx * 0.14}s` }}
            >
              <line x1={c.x} y1={c.h} x2={c.x} y2={c.l} stroke={color} strokeWidth="1.6" />
              <rect
                x={c.x - 6}
                y={top}
                width="12"
                height={bodyH}
                rx="2"
                fill={color}
              />
            </g>
          );
        })}

        {/* 悬停时新长出的一根虚拟阳线（示意动画） */}
        <g className="cover-sim-hover-candle">
          <line x1="426" y1="54" x2="426" y2="86" stroke="#fb617e" strokeWidth="1.8" />
          <rect x="419" y="60" width="14" height="20" rx="2" fill="#fb617e" />
          <rect x="421" y="224" width="10" height="30" rx="2" fill="#fb617e" fillOpacity="0.32" />
          <circle cx="426" cy="54" r="3" fill="#fda4af" />
        </g>

        {/* 决策锚点 B（买入） */}
        <g transform="translate(98, 198)">
          <circle
            className="cover-sim-bs-ring"
            cx="0"
            cy="0"
            r="14"
            fill="#fb617e"
            fillOpacity="0.28"
          />
          <circle cx="0" cy="0" r="9.5" fill="#e11d48" />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
          >
            B
          </text>
        </g>

        {/* 决策锚点 S（卖出） */}
        <g transform="translate(233, 78)">
          <circle
            className="cover-sim-bs-ring cover-sim-bs-ring-delay"
            cx="0"
            cy="0"
            r="14"
            fill="#34d399"
            fillOpacity="0.28"
          />
          <circle cx="0" cy="0" r="9.5" fill="#059669" />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
          >
            S
          </text>
        </g>

        {/* 右上精致暗色「模拟事件」卡 */}
        <g transform="translate(292, 22)">
          <rect
            width="162"
            height="58"
            rx="12"
            fill="rgba(15, 25, 38, 0.86)"
            stroke="rgba(94, 234, 212, 0.3)"
            strokeWidth="1"
          />
          <circle cx="15" cy="18" r="3.5" fill="#2dd4bf" />
          <text
            x="25"
            y="22"
            fill="#f1f5f9"
            fontSize="11"
            fontWeight="600"
            fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
          >
            模拟事件 · 待决策
          </text>
          <rect x="13" y="32" width="112" height="5" rx="2.5" fill="rgba(148,163,184,0.4)" />
          <rect x="13" y="42" width="76" height="5" rx="2.5" fill="rgba(45,212,191,0.5)" />
        </g>

        {/* 底部极轻免责注记 */}
        {!hideFooter && (
          <>
            <line x1="26" x2="454" y1="256" y2="256" stroke="rgba(148,175,204,0.16)" strokeWidth="1" />
            <text
              x="26"
              y="278"
              fill="#94a3b8"
              fontSize="10.5"
              fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
            >
              示意画面 · 虚拟行情与事件
            </text>
            <text
              x="454"
              y="278"
              textAnchor="end"
              fill="#5eead4"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
            >
              非真实投资建议
            </text>
          </>
        )}
      </motion.svg>
    </div>
  );
}
