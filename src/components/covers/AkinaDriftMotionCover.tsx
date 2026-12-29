import { useId } from 'react';
import { motion } from 'motion/react';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useViewportActive } from '../../hooks/useViewportActive';

interface AkinaDriftMotionCoverProps {
  compact?: boolean;
  playReveal?: boolean;
  hideFooter?: boolean;
  inHero?: boolean;
}

const CIRCUIT_PATH =
  'M 92 206 C 58 206, 52 152, 86 126 C 122 98, 178 134, 212 104 C 244 76, 294 64, 342 86 C 392 108, 404 166, 366 196 C 328 226, 256 184, 206 202 C 168 216, 126 206, 92 206 Z';

/**
 * 「AKINA 01 · 雨夜漂移环线」精修动态矢量小卡片：
 * - 严格延续 Jiuhuweisi Lab 暗夜玻璃网格与 SVG 动态视觉语言（对标 StockSimMotionCover / lab-nodes）。
 * - 闭环发卡弯光轨 + 循环飞驰尾灯拖影 + APEX/NITRO 呼吸锚点 + 轻斜雨丝 + 悬停出弯涡轮徽标。
 * - 零 Three.js 首屏开销，接入 useViewportActive 实现离屏自动暂停。
 */
export function AkinaDriftMotionCover({
  compact = false,
  playReveal = false,
  hideFooter = false,
  inHero = false,
}: AkinaDriftMotionCoverProps) {
  const { ref, isActive } = useViewportActive<HTMLDivElement>(0.08);
  const reduced = useReducedMotionPref();
  const animate = playReveal && !compact && !reduced;
  const uid = useId().replace(/:/g, '');
  const lineGradId = `akinaLineGrad-${uid}`;
  const tailGradId = `akinaTailGrad-${uid}`;
  const headConeId = `akinaHeadCone-${uid}`;

  return (
    <div
      ref={ref}
      data-anim-active={isActive ? 'true' : 'false'}
      data-akina-cover="ready"
      className="relative h-full w-full overflow-hidden bg-[#07101c] text-white select-none"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 74% 58% at 24% 26%, rgba(56, 189, 248, 0.19) 0%, transparent 66%), radial-gradient(ellipse 68% 58% at 80% 76%, rgba(255, 102, 74, 0.22) 0%, transparent 68%)',
      }}
    >
      {/* 极细雨夜遥测网格背景 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,175,204,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,175,204,0.16) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
        }}
      />

      <motion.svg
        viewBox="0 0 480 300"
        initial={animate ? { opacity: 0.58, scale: 1.03 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 block h-full w-full"
        role="img"
        aria-label="AKINA 01 雨夜漂移环线示意封面：秋名山与赛博涩谷双闭环赛道、尾灯光流、Apex 弯心与亲录车神 AI"
      >
        <defs>
          <linearGradient id={lineGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#ff7456" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id={tailGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ff4d4d" stopOpacity="0.98" />
            <stop offset="60%" stopColor="#ff885b" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id={headConeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#e0f7ff" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* 细腻斜落雨丝（纯 transform 轻缓滑动） */}
        <g stroke="rgba(186, 230, 253, 0.24)" strokeWidth="1" strokeLinecap="round">
          <line x1="72" y1="36" x2="62" y2="62" className="cover-akina-rain cover-akina-rain-1" />
          <line x1="168" y1="22" x2="158" y2="48" className="cover-akina-rain cover-akina-rain-2" />
          <line x1="264" y1="40" x2="254" y2="66" className="cover-akina-rain cover-akina-rain-3" />
          <line x1="418" y1="78" x2="408" y2="104" className="cover-akina-rain cover-akina-rain-4 cover-akina-sec" />
          <line x1="132" y1="158" x2="122" y2="184" className="cover-akina-rain cover-akina-rain-2 cover-akina-sec" />
        </g>

        {/* 左上清晰定位徽章（Hero 模式隐藏，彻底避让外层 FEATURED 角标） */}
        {!inHero && (
          <g transform="translate(24, 20)">
            <rect
              width="156"
              height="24"
              rx="12"
              fill="rgba(11, 20, 34, 0.8)"
              stroke="rgba(255, 116, 86, 0.36)"
              strokeWidth="1"
            />
            <circle cx="13" cy="12" r="3.5" fill="#ff6b52" />
            <text
              x="24"
              y="16"
              fill="#f1f5f9"
              fontSize="11"
              fontWeight="600"
              fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
            >
              秋名山 · 赛博涩谷双闭环
            </text>
          </g>
        )}

        {/* 右上暗色玻璃「遥测 · 车神 AI」小卡（Hero 模式下移避让右上页码胶囊，且在赛道组之上绘制保证永不被压） */}
        {/* 核心主体：雨夜无缝闭环赛道（柏油底带 + 护栏微光 + 最佳走线 + 流动红橙尾灯光轨） */}
        <g transform={inHero ? 'translate(0, 24) scale(0.95) translate(12, 0)' : 'translate(0, 12)'}>
          {/* 柏油环道阴影 */}
          <path
            d={CIRCUIT_PATH}
            fill="none"
            stroke="rgba(2, 6, 14, 0.85)"
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 湿滑沥青路面带 */}
          <path
            d={CIRCUIT_PATH}
            fill="none"
            stroke="rgba(30, 48, 72, 0.72)"
            strokeWidth="15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 路面外缘反光细线 */}
          <path
            d={CIRCUIT_PATH}
            fill="none"
            stroke="rgba(148, 197, 232, 0.28)"
            strokeWidth="15.5"
            strokeDasharray="1 11"
            strokeLinecap="round"
          />
          {/* 发光青色最佳走线 */}
          <path
            d={CIRCUIT_PATH}
            fill="none"
            stroke={`url(#${lineGradId})`}
            strokeWidth="2.4"
            strokeOpacity="0.88"
            strokeLinecap="round"
          />
          {/* 沿闭环高速循环流动的红橙尾灯流光 */}
          <path
            d={CIRCUIT_PATH}
            fill="none"
            stroke={`url(#${tailGradId})`}
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeDasharray="58 840"
            className="cover-akina-trail"
          />
          {/* 次级蓝白残影 Ghost 光流 */}
          <path
            d={CIRCUIT_PATH}
            fill="none"
            stroke="#7dd3fc"
            strokeWidth="2.4"
            strokeOpacity="0.72"
            strokeLinecap="round"
            strokeDasharray="34 864"
            className="cover-akina-ghost"
          />

          {/* 起终点方格拱门标记 */}
          <g transform="translate(154, 205) rotate(-6)">
            <rect x="-4" y="-11" width="8" height="22" rx="1.5" fill="#0f172a" stroke="rgba(255,255,255,0.45)" strokeWidth="0.9" />
            <rect x="-3" y="-9" width="3" height="4.5" fill="#f8fafc" />
            <rect x="0" y="-4.5" width="3" height="4.5" fill="#f8fafc" />
            <rect x="-3" y="0" width="3" height="4.5" fill="#f8fafc" />
            <rect x="0" y="4.5" width="3" height="4.5" fill="#f8fafc" />
          </g>

          {/* 锚点 A：弯心 APEX 呼吸脉冲环 */}
          <g transform="translate(92, 124)">
            <circle className="cover-akina-pulse" cx="0" cy="0" r="14" fill="#38bdf8" fillOpacity="0.28" />
            <circle cx="0" cy="0" r="9" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.2" />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
            >
              A
            </text>
          </g>

          {/* 锚点 N：出弯 NITRO 涡轮呼吸脉冲环 */}
          <g transform="translate(362, 192)">
            <circle className="cover-akina-pulse cover-akina-pulse-delay" cx="0" cy="0" r="14.5" fill="#ff6b52" fillOpacity="0.3" />
            <circle cx="0" cy="0" r="9.5" fill="#e14635" stroke="#fecaca" strokeWidth="1.2" />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
            >
              N
            </text>
          </g>

          {/* 精致熊猫 AE86 侧后剪影（位于高速出弯段，配头灯光锥与红尾灯） */}
          <g transform="translate(264, 80) rotate(14)">
            {/* 头灯柔和光锥 */}
            <polygon points="18,-4 62,-16 62,12 18,4" fill={`url(#${headConeId})`} />
            {/* 车身底盘投影 */}
            <ellipse cx="0" cy="4" rx="22" ry="7.5" fill="#020617" fillOpacity="0.65" />
            {/* 经典熊猫双色车体 */}
            <rect x="-20" y="-7" width="40" height="14" rx="4" fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.2" />
            <rect x="-19" y="1.5" width="38" height="4.5" rx="1.5" fill="#1e293b" />
            <polygon points="-9,-5.5 7,-5.5 11,0 -11,0" fill="#0f172a" />
            {/* 红橙尾灯亮点 */}
            <rect x="-21" y="-5.2" width="2.8" height="3.2" rx="1" fill="#ff4d4d" />
            <rect x="-21" y="2" width="2.8" height="3.2" rx="1" fill="#ff4d4d" />
            {/* 跳灯冷白前灯 */}
            <rect x="18.5" y="-5" width="2.6" height="3" rx="1" fill="#e0f7ff" />
            <rect x="18.5" y="2" width="2.6" height="3" rx="1" fill="#e0f7ff" />
          </g>

          {/* 悬停专属彩蛋：EXIT TURBO 爆发徽标（hover / focus 弹出） */}
          <g transform="translate(310, 128)" className="cover-akina-hover-boost">
            <rect
              width="136"
              height="30"
              rx="15"
              fill="rgba(225, 70, 53, 0.92)"
              stroke="rgba(255, 224, 210, 0.72)"
              strokeWidth="1"
            />
            <text
              x="68"
              y="19"
              textAnchor="middle"
              fill="#fff7ed"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
            >
              EXIT TURBO · 212 KM/H
            </text>
          </g>
        </g>

        {/* 底部极轻注记栏（与其他动态卡片严格对齐） */}
        {/* 右上暗色玻璃「遥测 · 车神 AI」小卡（置于顶层并留出呼吸间距，绝不被赛道遮挡） */}
        <g transform={inHero ? 'translate(298, 42)' : 'translate(298, 18)'}>
          <rect
            width="158"
            height="58"
            rx="12"
            fill="rgba(10, 19, 34, 0.92)"
            stroke="rgba(125, 211, 252, 0.32)"
            strokeWidth="1"
          />
          <circle cx="14" cy="16" r="3.2" fill="#38bdf8" />
          <text
            x="24"
            y="20"
            fill="#f8fafc"
            fontSize="10.5"
            fontWeight="600"
            fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
          >
            亲录车神 AI · 同场竞速
          </text>
          <text
            x="14"
            y="36"
            fill="#94a3b8"
            fontSize="9"
            fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
          >
            NITRO
          </text>
          <rect x="48" y="30" width="94" height="5.5" rx="2.75" fill="rgba(148,163,184,0.22)" />
          <rect
            x="48"
            y="30"
            width="76"
            height="5.5"
            rx="2.75"
            fill={`url(#${lineGradId})`}
            className="cover-akina-nitro-bar"
          />
          <text
            x="14"
            y="50"
            fill="#7dd3fc"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
          >
            6 车车库 · 4 维改装
          </text>
        </g>

        {!hideFooter && (
          <>
            <line x1="24" x2="456" y1="256" y2="256" stroke="rgba(148,175,204,0.16)" strokeWidth="1" />
            <text
              x="24"
              y="278"
              fill="#94a3b8"
              fontSize="10.5"
              fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
            >
              Three.js 3D · 6 台实车与雨夜突发事件
            </text>
            <text
              x="456"
              y="278"
              textAnchor="end"
              fill="#ff876b"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
            >
              127 BPM · 在线试玩
            </text>
          </>
        )}
      </motion.svg>
    </div>
  );
}

export default AkinaDriftMotionCover;
