import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';
import { useViewportActive } from '../../hooks/useViewportActive';

interface PukeyMotionCoverProps {
  compact?: boolean;
  playReveal?: boolean;
  hideBottomText?: boolean;
}

const MINI_NAV = ['对局代打', '11 结局', '快捷修改', '浮窗'];

/**
 * 《酒诡 Pukey》暗黑红金桌面控制中心精修封面：
 * - 忠实延续仓库 `ui/index.html` 与 `ui/style.css` 的黑金红配色（#141013 / #221117 / #E5B887）。
 * - 三只酒杯液面缓慢涨落、细琥珀气泡上浮，悬停时中间杯液面顺滑升高一档。
 * - 严禁伪造实时度数或“已连接”运行状态；首次进入仅播放一次鎏金细扫描线。
 */
export function PukeyMotionCover({
  compact = false,
  playReveal = false,
  hideBottomText = false,
}: PukeyMotionCoverProps) {
  const { ref, isActive } = useViewportActive<HTMLDivElement>(0.08);
  const reduced = useReducedMotionPref();
  const [scanDone, setScanDone] = useState(false);
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  const animate = playReveal && !compact && !reduced;
  const showScan = animate && !scanDone;

  const goldGradId = `pukeyGoldGrad-${uid}`;
  const liqCenterId = `pukeyLiquidCenter-${uid}`;
  const liqSideId = `pukeyLiquidSide-${uid}`;
  const glowId = `pukeyGlow-${uid}`;
  const clipLId = `pukeyClipL-${uid}`;
  const clipCId = `pukeyClipC-${uid}`;
  const clipRId = `pukeyClipR-${uid}`;

  useEffect(() => {
    if (!showScan) return;
    const timer = window.setTimeout(() => setScanDone(true), 760);
    return () => window.clearTimeout(timer);
  }, [showScan]);

  return (
    <div
      ref={ref}
      data-anim-active={isActive ? 'true' : 'false'}
      data-pukey-preview="structure"
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#140d11] text-[#efe7e9] select-none"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 72% 62% at 60% 48%, rgba(168, 52, 72, 0.24) 0%, rgba(45, 18, 28, 0.45) 45%, rgba(16, 9, 12, 0.96) 100%)',
      }}
    >
      {/* 极淡鎏金点阵质感 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(229, 184, 135, 0.35) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      />

      {/* 顶部无边框标题栏 (#221117) */}
      <motion.div
        initial={animate ? { opacity: 0.4, y: -5 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className={`relative z-10 flex shrink-0 items-center justify-between border-b border-[#e5b887]/18 bg-[#221117]/92 ${
          compact ? 'h-7 px-2.5' : 'h-10 px-4'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#e5b887]/85" />
          <span
            className={`truncate font-bold tracking-[0.14em] text-[#f5ebee] ${
              compact ? 'text-[9.5px]' : 'text-[11px]'
            }`}
          >
            DEMON BAR
          </span>
          {!compact && (
            <span className="hidden truncate text-[9.5px] tracking-[0.08em] text-[#e5b887]/80 sm:inline">
              · PUKEY · Windows
            </span>
          )}
        </div>
        <span
          className={`shrink-0 rounded-full border border-[#e5b887]/28 bg-[#2c1920] font-medium text-[#f0caa0] ${
            compact ? 'px-1.5 py-0.5 text-[8px]' : 'px-2.5 py-0.5 text-[9.5px]'
          }`}
        >
          界面结构预览
        </span>
      </motion.div>

      {/* 主体：精简侧栏 + 自适应鎏金三杯透视核心视觉 */}
      <div className="relative z-10 flex min-h-0 flex-1">
        {!compact && (
          <motion.aside
            initial={animate ? { opacity: 0.35, x: -6 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.32, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="hidden w-[98px] shrink-0 flex-col justify-center gap-1.5 border-r border-[#e5b887]/12 bg-[#191115]/80 px-2.5 py-3 sm:flex"
          >
            {MINI_NAV.map((item, idx) => (
              <div
                key={item}
                className={`relative rounded-md px-2 py-1 text-[10px] font-medium ${
                  idx === 0
                    ? 'bg-[#e5b887]/14 text-[#f5d3ac]'
                    : 'text-[#b5a3aa]'
                }`}
              >
                {idx === 0 && (
                  <span className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-[#e5b887]" />
                )}
                {item}
              </div>
            ))}
          </motion.aside>
        )}

        <motion.div
          initial={animate ? { opacity: 0.45, scale: 0.97 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.38, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex min-h-0 flex-1 items-center justify-center p-2"
        >
          <svg
            viewBox="0 0 380 220"
            className="block h-full w-full"
            role="img"
            aria-label="《酒诡 Pukey》黑金吧台鎏金三杯透视视觉示意图"
          >
            <defs>
              <linearGradient id={goldGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f7dcb8" />
                <stop offset="100%" stopColor="#c59259" />
              </linearGradient>
              <linearGradient id={liqCenterId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f0c896" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#8a2234" stopOpacity="0.9" />
              </linearGradient>
              <linearGradient id={liqSideId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d47d88" stopOpacity="0.54" />
                <stop offset="100%" stopColor="#5e1925" stopOpacity="0.86" />
              </linearGradient>
              <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#e5b887" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#e5b887" stopOpacity="0" />
              </radialGradient>
              <clipPath id={clipLId}>
                <path d="M-24,2 L24,2 L18.5,46 C15.5,58 7.5,63 0,63 C-7.5,63 -15.5,58 -18.5,46 Z" />
              </clipPath>
              <clipPath id={clipCId}>
                <path d="M-31,2 L31,2 L23.5,60 C20,74 9.5,80 0,80 C-9.5,80 -20,74 -23.5,60 Z" />
              </clipPath>
              <clipPath id={clipRId}>
                <path d="M-24,2 L24,2 L18.5,46 C15.5,58 7.5,63 0,63 C-7.5,63 -15.5,58 -18.5,46 Z" />
              </clipPath>
            </defs>

            {/* 中心柔和背光晕 */}
            <circle cx="190" cy="106" r="88" fill={`url(#${glowId})`} />

            {/* 极简光学透视水平基准线 */}
            <line
              x1="44"
              x2="336"
              y1="176"
              y2="176"
              stroke="rgba(229,184,135,0.22)"
              strokeWidth="1"
            />
            <line
              x1="60"
              x2="320"
              y1="38"
              y2="38"
              stroke="rgba(229,184,135,0.16)"
              strokeWidth="1"
              strokeDasharray="3 5"
            />

            {/* 左杯 (L) */}
            <g transform="translate(86, 62)" opacity="0.88">
              <path
                d="M-12,-14 h6 M-12,-14 v6 M12,-14 h-6 M12,-14 v6"
                fill="none"
                stroke="#e5b887"
                strokeOpacity="0.42"
                strokeWidth="1"
              />
              <text
                x="0"
                y="-19"
                textAnchor="middle"
                fill="#c8b4bc"
                fontSize="10"
                fontWeight="600"
                fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
              >
                L
              </text>
              <g clipPath={`url(#${clipLId})`}>
                <g className="cover-pukey-liq-l">
                  <rect x="-26" y="14" width="52" height="62" fill={`url(#${liqSideId})`} />
                  <line x1="-26" y1="14" x2="26" y2="14" stroke="#f0c896" strokeOpacity="0.45" strokeWidth="1" />
                </g>
                <circle className="cover-pukey-bubble" cx="-8" cy="48" r="1.4" fill="#f7dcb8" />
                <circle className="cover-pukey-bubble cover-pukey-bubble-d2 cover-pukey-bubble-sec" cx="7" cy="52" r="1.1" fill="#f7dcb8" />
              </g>
              <path
                d="M-26,0 L26,0 L20,46 C17,60 8,66 0,66 C-8,66 -17,60 -20,46 Z"
                fill="none"
                stroke={`url(#${goldGradId})`}
                strokeWidth="1.5"
              />
              <line x1="0" y1="66" x2="0" y2="108" stroke="#d9aa73" strokeWidth="1.5" />
              <line x1="-18" y1="108" x2="18" y2="108" stroke="#e5b887" strokeWidth="1.6" strokeLinecap="round" />
            </g>

            {/* 中央主杯 (C)：悬停时液面升高一档 */}
            <g transform="translate(190, 48)">
              <path
                d="M-20,-16 h8 M-20,-16 v8 M20,-16 h-8 M20,-16 v8"
                fill="none"
                stroke="#f5d3ac"
                strokeOpacity="0.78"
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="-20"
                textAnchor="middle"
                fill="#f5d3ac"
                fontSize="11"
                fontWeight="700"
                fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
              >
                C
              </text>
              <g clipPath={`url(#${clipCId})`}>
                <g className="cover-pukey-center-level">
                  <g className="cover-pukey-liq-c">
                    <rect x="-33" y="20" width="66" height="78" fill={`url(#${liqCenterId})`} />
                    <line
                      x1="-33"
                      y1="20"
                      x2="33"
                      y2="20"
                      stroke="#f7dcb8"
                      strokeOpacity="0.78"
                      strokeWidth="1.2"
                    />
                  </g>
                </g>
                <circle className="cover-pukey-bubble cover-pukey-bubble-d1" cx="-10" cy="60" r="1.7" fill="#fde6c4" />
                <circle className="cover-pukey-bubble cover-pukey-bubble-d2" cx="2" cy="66" r="1.3" fill="#f7dcb8" />
                <circle className="cover-pukey-bubble cover-pukey-bubble-d3 cover-pukey-bubble-sec" cx="12" cy="58" r="1.2" fill="#f7dcb8" />
              </g>
              <path
                d="M-33,0 L33,0 L25,60 C21,76 10,83 0,83 C-10,83 -21,76 -25,60 Z"
                fill="none"
                stroke={`url(#${goldGradId})`}
                strokeWidth="1.8"
              />
              <line x1="0" y1="83" x2="0" y2="124" stroke="#e5b887" strokeWidth="1.8" />
              <line x1="-22" y1="124" x2="22" y2="124" stroke="#f0caa0" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* 右杯 (R) */}
            <g transform="translate(294, 62)" opacity="0.88">
              <path
                d="M-12,-14 h6 M-12,-14 v6 M12,-14 h-6 M12,-14 v6"
                fill="none"
                stroke="#e5b887"
                strokeOpacity="0.42"
                strokeWidth="1"
              />
              <text
                x="0"
                y="-19"
                textAnchor="middle"
                fill="#c8b4bc"
                fontSize="10"
                fontWeight="600"
                fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
              >
                R
              </text>
              <g clipPath={`url(#${clipRId})`}>
                <g className="cover-pukey-liq-r">
                  <rect x="-26" y="18" width="52" height="58" fill={`url(#${liqSideId})`} />
                  <line x1="-26" y1="18" x2="26" y2="18" stroke="#f0c896" strokeOpacity="0.45" strokeWidth="1" />
                </g>
                <circle className="cover-pukey-bubble cover-pukey-bubble-d3" cx="-4" cy="52" r="1.4" fill="#f7dcb8" />
                <circle className="cover-pukey-bubble cover-pukey-bubble-d1 cover-pukey-bubble-sec" cx="8" cy="48" r="1.1" fill="#f7dcb8" />
              </g>
              <path
                d="M-26,0 L26,0 L20,46 C17,60 8,66 0,66 C-8,66 -17,60 -20,46 Z"
                fill="none"
                stroke={`url(#${goldGradId})`}
                strokeWidth="1.5"
              />
              <line x1="0" y1="66" x2="0" y2="108" stroke="#d9aa73" strokeWidth="1.5" />
              <line x1="-18" y1="108" x2="18" y2="108" stroke="#e5b887" strokeWidth="1.6" strokeLinecap="round" />
            </g>

            {/* 底部克制技术标签 */}
            {!hideBottomText && (
              <text
                x="190"
                y="200"
                textAnchor="middle"
                fill="#d5c0c8"
                fontSize="11"
                letterSpacing="1.2"
                fontFamily="HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
              >
                WebView2 · 视觉识别 · UE4SS 状态读取
              </text>
            )}
          </svg>
        </motion.div>
      </div>

      {/* 单次鎏金细扫描线（仅精选舞台首次进入时播放一次，播完自动卸载） */}
      {showScan && (
        <span
          aria-hidden="true"
          className="showcase-pukey-scan pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px]"
        />
      )}
    </div>
  );
}
