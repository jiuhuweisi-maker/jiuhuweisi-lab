import { useId } from 'react';
import { motion } from 'motion/react';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useViewportActive } from '../../hooks/useViewportActive';

interface NeonRainMotionCoverProps {
  compact?: boolean;
  playReveal?: boolean;
  hideFooter?: boolean;
  inHero?: boolean;
}

/**
 * NEON RAIN · 雨夜一闪精修动态矢量封面（对标 AkinaDriftMotionCover）：
 * - 4K 透视音符沿轨真实飞落（单点 + 长条 + 对称流金双押）+ 判定环踩拍脉冲波纹 + 两侧激光灯舞台扫射 + 斜落雨丝 + 动态音频 EQ 条。
 * - 悬停/聚焦触发 Fever 提速与「PERFECT · 128 COMBO」彩蛋徽标弹出。
 * - 仅使用 GPU 合成属性（transform/opacity），接入 useViewportActive 实现离屏自动暂停。
 */
export function NeonRainMotionCover({
  compact = false,
  playReveal = false,
  hideFooter = false,
  inHero = false,
}: NeonRainMotionCoverProps) {
  const { ref, isActive } = useViewportActive<HTMLDivElement>(0.08);
  const reduced = useReducedMotionPref();
  const animate = playReveal && !compact && !reduced;
  const uid = useId().replace(/:/g, '');
  const skyId = `nr-sky-${uid}`;
  const deckId = `nr-deck-${uid}`;
  const laserLId = `nr-laser-l-${uid}`;
  const laserRId = `nr-laser-r-${uid}`;
  const judgeId = `nr-judge-${uid}`;
  const holdId = `nr-hold-${uid}`;

  return (
    <div
      ref={ref}
      data-anim-active={isActive ? 'true' : 'false'}
      data-neon-cover="ready"
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#070d18] text-white select-none"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 72% 56% at 22% 24%, rgba(56, 189, 248, 0.22) 0%, transparent 66%), radial-gradient(ellipse 68% 56% at 80% 74%, rgba(244, 63, 94, 0.24) 0%, transparent 68%)',
      }}
    >
      {/* 极细雨夜遥测网格底纹（与 AKINA / StockSim 同视觉语言） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-18"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,175,204,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,175,204,0.16) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
        }}
      />

      <motion.svg
        viewBox="0 0 640 360"
        initial={animate ? { opacity: 0.6, scale: 1.035 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="NEON RAIN 雨夜一闪动态封面：四轨下落音符、两侧激光柱扫射、D/F/J/K 判定环踩拍波纹"
      >
        <defs>
          <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#050811" />
            <stop offset="55%" stopColor="#0b1526" />
            <stop offset="100%" stopColor="#142338" />
          </linearGradient>
          <linearGradient id={deckId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#09111f" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#050912" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id={laserLId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={laserRId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={judgeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="18%" stopColor="#bae6fd" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="82%" stopColor="#fecdd3" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={holdId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#818cf8" stopOpacity="0.16" />
            <stop offset="70%" stopColor="#818cf8" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#c4b5fd" stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* Night sky */}
        <rect width="640" height="360" fill={`url(#${skyId})`} />

        {/* Distant Tokyo skyline silhouettes */}
        <g fill="#0a1220" opacity="0.92">
          <rect x="0" y="102" width="54" height="100" />
          <rect x="60" y="76" width="44" height="126" />
          <rect x="110" y="114" width="38" height="88" />
          <rect x="492" y="108" width="42" height="94" />
          <rect x="540" y="72" width="52" height="130" />
          <rect x="598" y="96" width="42" height="106" />
        </g>

        {/* Unobstructed side laser shafts with live stage sway */}
        <g className="cover-neon-laser-l">
          <polygon points="154,288 184,288 134,26 110,26" fill={`url(#${laserLId})`} />
          <polygon points="198,196 216,196 184,26 168,26" fill={`url(#${laserLId})`} opacity="0.7" />
        </g>
        <g className="cover-neon-laser-r">
          <polygon points="456,288 486,288 530,26 506,26" fill={`url(#${laserRId})`} />
          <polygon points="424,196 442,196 472,26 456,26" fill={`url(#${laserRId})`} opacity="0.7" />
        </g>

        {/* 4K perspective track deck */}
        <g transform={inHero ? 'translate(16, -34) scale(0.95)' : undefined}>
          <polygon points="244,86 396,86 520,360 120,360" fill={`url(#${deckId})`} />

          {/* Lane outer neon edges */}
          <line x1="244" y1="86" x2="120" y2="360" stroke="#38bdf8" strokeWidth="3" opacity="0.9" />
          <line x1="396" y1="86" x2="520" y2="360" stroke="#f43f5e" strokeWidth="3" opacity="0.9" />

          {/* Inner lane dividers */}
          <line x1="282" y1="86" x2="220" y2="360" stroke="#94a3b8" strokeWidth="1" opacity="0.38" />
          <line x1="320" y1="86" x2="320" y2="360" stroke="#cbd5e1" strokeWidth="1.2" opacity="0.46" />
          <line x1="358" y1="86" x2="420" y2="360" stroke="#94a3b8" strokeWidth="1" opacity="0.38" />

          {/* Scrolling measure lines */}
          <line x1="228" y1="126" x2="412" y2="126" stroke="#64748b" strokeWidth="1" opacity="0.32" className="cover-neon-bar cover-neon-bar-1" />
          <line x1="204" y1="184" x2="436" y2="184" stroke="#64748b" strokeWidth="1.2" opacity="0.36" className="cover-neon-bar cover-neon-bar-2" />
          <line x1="176" y1="246" x2="464" y2="246" stroke="#94a3b8" strokeWidth="1.3" opacity="0.4" className="cover-neon-bar cover-neon-bar-3" />

          {/* Animated Hold ribbon on lane F */}
          <g className="cover-neon-drop cover-neon-drop-f">
            <rect x="-24" y="-58" width="48" height="58" rx="6" fill={`url(#${holdId})`} />
            <rect x="-32" y="-7" width="64" height="13" rx="6.5" fill="#818cf8" />
            <rect x="-18" y="-3" width="36" height="4.5" rx="2.25" fill="#eef2ff" />
          </g>

          {/* Animated falling notes along perspective tracks (D / J / K + symmetric gold chord) */}
          <g className="cover-neon-drop cover-neon-drop-d">
            <rect x="-34" y="-7" width="68" height="13" rx="6.5" fill="#38bdf8" />
            <rect x="-18" y="-3" width="36" height="4.5" rx="2.25" fill="#e0f2fe" />
          </g>

          <g className="cover-neon-drop cover-neon-drop-j">
            <rect x="-34" y="-7" width="68" height="13" rx="6.5" fill="#f5b961" />
            <rect x="-18" y="-3" width="36" height="4.5" rx="2.25" fill="#fffbeb" />
          </g>

          <g className="cover-neon-drop cover-neon-drop-k">
            <rect x="-34" y="-7" width="68" height="13" rx="6.5" fill="#f43f5e" />
            <rect x="-18" y="-3" width="36" height="4.5" rx="2.25" fill="#ffe4e6" />
          </g>

          {/* Animated symmetric gold chord (D + K) */}
          <g className="cover-neon-chord-drop">
            <line x1="-112" y1="0" x2="112" y2="0" stroke="#fef3c7" strokeWidth="2.4" opacity="0.82" />
            <rect x="-148" y="-7.5" width="74" height="15" rx="7.5" fill="#f5b961" />
            <rect x="74" y="-7.5" width="74" height="15" rx="7.5" fill="#f5b961" />
            <rect x="-130" y="-3" width="38" height="5" rx="2.5" fill="#fffbeb" />
            <rect x="92" y="-3" width="38" height="5" rx="2.5" fill="#fffbeb" />
          </g>

          {/* Judge line */}
          <rect x="116" y="302" width="408" height="4" rx="2" fill={`url(#${judgeId})`} className="cover-neon-judgeline" />

          {/* Beat-synced expanding hit waves on judge rings */}
          <ellipse cx="182" cy="304" rx="36" ry="12" fill="none" stroke="#38bdf8" strokeWidth="2.4" className="cover-neon-wave cover-neon-wave-1" />
          <ellipse cx="274" cy="304" rx="36" ry="12" fill="none" stroke="#818cf8" strokeWidth="2.4" className="cover-neon-wave cover-neon-wave-2 cover-neon-sec" />
          <ellipse cx="366" cy="304" rx="36" ry="12" fill="none" stroke="#f5b961" strokeWidth="2.4" className="cover-neon-wave cover-neon-wave-3 cover-neon-sec" />
          <ellipse cx="458" cy="304" rx="36" ry="12" fill="none" stroke="#f43f5e" strokeWidth="2.4" className="cover-neon-wave cover-neon-wave-4" />

          {/* Four judge rings */}
          <g className="cover-neon-ring">
            <ellipse cx="182" cy="304" rx="36" ry="12" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.92" />
            <ellipse cx="274" cy="304" rx="36" ry="12" fill="none" stroke="#818cf8" strokeWidth="2.5" opacity="0.92" />
            <ellipse cx="366" cy="304" rx="36" ry="12" fill="none" stroke="#f5b961" strokeWidth="2.5" opacity="0.92" />
            <ellipse cx="458" cy="304" rx="36" ry="12" fill="none" stroke="#f43f5e" strokeWidth="2.5" opacity="0.92" />
          </g>

          {/* Key labels */}
          <g fontFamily="Anton, system-ui, sans-serif" fontSize="16" fontWeight="700" textAnchor="middle" fill="#f8fafc" opacity="0.94">
            <text x="182" y="309">D</text>
            <text x="274" y="309">F</text>
            <text x="366" y="309">J</text>
            <text x="458" y="309">K</text>
          </g>

          {/* Hover / focus exclusive Fever Combo pill (mirrors Akina EXIT TURBO badge) */}
          <g transform="translate(228, 178)" className="cover-neon-hover-combo">
            <rect
              width="184"
              height="34"
              rx="17"
              fill="rgba(14, 165, 233, 0.92)"
              stroke="rgba(224, 242, 254, 0.85)"
              strokeWidth="1.2"
            />
            <text
              x="92"
              y="21.5"
              textAnchor="middle"
              fill="#f8fafc"
              fontSize="12"
              fontWeight="700"
              letterSpacing="0.06em"
              fontFamily="HarmonyOS Sans SC, Segoe UI, sans-serif"
            >
              PERFECT · 128 COMBO
            </text>
          </g>
        </g>

        {/* Falling rain streaks */}
        <g stroke="#bae6fd" strokeWidth="1.25" opacity="0.38" strokeLinecap="round">
          <line x1="78" y1="22" x2="68" y2="62" className="cover-neon-rain cover-neon-rain-1" />
          <line x1="158" y1="88" x2="148" y2="128" className="cover-neon-rain cover-neon-rain-2" />
          <line x1="256" y1="30" x2="248" y2="64" className="cover-neon-rain cover-neon-rain-3" />
          <line x1="418" y1="42" x2="408" y2="82" className="cover-neon-rain cover-neon-rain-4" />
          <line x1="518" y1="102" x2="508" y2="142" className="cover-neon-rain cover-neon-rain-1 cover-neon-sec" />
          <line x1="572" y1="168" x2="562" y2="208" className="cover-neon-rain cover-neon-rain-3 cover-neon-sec" />
          <line x1="94" y1="186" x2="84" y2="226" className="cover-neon-rain cover-neon-rain-2 cover-neon-sec" />
        </g>
      </motion.svg>

      {/* Top-left title chip (hidden in Hero to avoid overlapping outer FEATURED badge) */}
      {!inHero && (
        <div className={`pointer-events-none absolute z-20 ${compact ? 'top-3 left-3' : 'top-5 left-5'} flex flex-col gap-1`}>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-sky-300/30 bg-[#070d18]/78 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.16em] text-sky-200 backdrop-blur-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400 preview-anim-dot" />
            4K RHYTHM · THREE.JS
          </span>
          <div className={`${compact ? 'text-[18px]' : 'text-[26px]'} font-black italic leading-none tracking-tight text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]`}>
            NEON <span className="text-[#f43f5e]">RAIN</span>
          </div>
        </div>
      )}

      {/* Top-right live telemetry chip with animated EQ bars */}
      {!compact && (
        <div
          className={`pointer-events-none absolute z-20 right-5 ${inHero ? 'top-14' : 'top-5'} flex items-center gap-2.5 rounded-xl border border-sky-300/28 bg-[#070d18]/84 px-3 py-2 backdrop-blur-xs`}
        >
          <div className="flex h-5 items-end gap-[3px]" aria-hidden="true">
            <span className="cover-neon-eq cover-neon-eq-1 h-full w-[3px] origin-bottom rounded-full bg-sky-400" />
            <span className="cover-neon-eq cover-neon-eq-2 h-full w-[3px] origin-bottom rounded-full bg-indigo-400" />
            <span className="cover-neon-eq cover-neon-eq-3 h-full w-[3px] origin-bottom rounded-full bg-amber-300" />
            <span className="cover-neon-eq cover-neon-eq-4 h-full w-[3px] origin-bottom rounded-full bg-rose-400" />
          </div>
          <div className="text-right">
            <div className="text-[10px] font-semibold tracking-[0.14em] text-sky-300">
              PERFECT · 60 / 120Hz
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-200">
              11 首曲库 · 5 位角色
            </div>
          </div>
        </div>
      )}

      {/* Bottom-right feature badge */}
      {!compact && !hideFooter && (
        <div className="pointer-events-none absolute z-20 right-5 bottom-4 rounded-full border border-white/15 bg-[#070d18]/76 px-3 py-1 text-[11px] font-medium tracking-wider text-slate-200 backdrop-blur-xs">
          D / F / J / K + 上滑重斩 · 在线试玩
        </div>
      )}
    </div>
  );
}
