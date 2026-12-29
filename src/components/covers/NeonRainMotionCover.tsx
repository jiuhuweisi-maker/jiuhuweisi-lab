import { useViewportActive } from '../../hooks/useViewportActive';

interface NeonRainMotionCoverProps {
  compact?: boolean;
  playReveal?: boolean;
}

/**
 * NEON RAIN · 雨夜一闪动态矢量封面：
 * 暗夜东京雨幕 + 两侧无遮挡青/紫激光柱 + 4K 透视赛道（D/F/J/K 判定环）+ 双押流金音符。
 */
export function NeonRainMotionCover({ compact = false }: NeonRainMotionCoverProps) {
  const { ref, isActive } = useViewportActive<HTMLDivElement>(0.08);

  return (
    <div
      ref={ref}
      data-anim-active={isActive ? 'true' : 'false'}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#070d18] text-white select-none"
    >
      <svg
        viewBox="0 0 640 360"
        className="h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nr-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#050811" />
            <stop offset="55%" stopColor="#0b1526" />
            <stop offset="100%" stopColor="#142338" />
          </linearGradient>
          <linearGradient id="nr-deck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#09111f" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#050912" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="nr-laser-l" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="nr-laser-r" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.74" />
            <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="nr-judge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="18%" stopColor="#bae6fd" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="82%" stopColor="#fecdd3" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Night sky */}
        <rect width="640" height="360" fill="url(#nr-sky)" />

        {/* Distant Tokyo flat-roof skyline silhouettes */}
        <g fill="#0a1220" opacity="0.9">
          <rect x="0" y="102" width="54" height="100" />
          <rect x="60" y="76" width="44" height="126" />
          <rect x="110" y="114" width="38" height="88" />
          <rect x="492" y="108" width="42" height="94" />
          <rect x="540" y="72" width="52" height="130" />
          <rect x="598" y="96" width="42" height="106" />
        </g>

        {/* Unobstructed side laser shafts */}
        <polygon points="154,284 182,284 134,36 112,36" fill="url(#nr-laser-l)" />
        <polygon points="200,192 216,192 184,32 170,32" fill="url(#nr-laser-l)" opacity="0.65" />
        <polygon points="458,284 486,284 528,36 506,36" fill="url(#nr-laser-r)" />
        <polygon points="424,192 440,192 470,32 456,32" fill="url(#nr-laser-r)" opacity="0.65" />

        {/* 4K perspective track deck */}
        <polygon points="244,86 396,86 520,360 120,360" fill="url(#nr-deck)" />

        {/* Lane outer neon edges */}
        <line x1="244" y1="86" x2="120" y2="360" stroke="#38bdf8" strokeWidth="3" opacity="0.85" />
        <line x1="396" y1="86" x2="520" y2="360" stroke="#f43f5e" strokeWidth="3" opacity="0.85" />

        {/* Inner lane dividers */}
        <line x1="282" y1="86" x2="220" y2="360" stroke="#94a3b8" strokeWidth="1" opacity="0.38" />
        <line x1="320" y1="86" x2="320" y2="360" stroke="#cbd5e1" strokeWidth="1.2" opacity="0.46" />
        <line x1="358" y1="86" x2="420" y2="360" stroke="#94a3b8" strokeWidth="1" opacity="0.38" />

        {/* Measure lines */}
        <line x1="228" y1="126" x2="412" y2="126" stroke="#64748b" strokeWidth="1" opacity="0.3" />
        <line x1="204" y1="184" x2="436" y2="184" stroke="#64748b" strokeWidth="1.2" opacity="0.35" />
        <line x1="176" y1="246" x2="464" y2="246" stroke="#94a3b8" strokeWidth="1.3" opacity="0.38" />

        {/* Falling notes */}
        <rect x="242" y="138" width="44" height="9" rx="4.5" fill="#38bdf8" />
        <rect x="348" y="164" width="52" height="10" rx="5" fill="#f43f5e" />
        {/* Hold ribbon on lane 2 */}
        <polygon points="289,112 315,112 311,226 266,226" fill="#818cf8" opacity="0.34" />
        {/* Symmetric chord */}
        <line x1="208" y1="258" x2="432" y2="258" stroke="#fef3c7" strokeWidth="2.5" opacity="0.72" />
        <rect x="172" y="250" width="76" height="15" rx="7.5" fill="#f5b961" />
        <rect x="392" y="250" width="76" height="15" rx="7.5" fill="#f5b961" />
        <rect x="190" y="254" width="40" height="5" rx="2.5" fill="#fffbeb" />
        <rect x="410" y="254" width="40" height="5" rx="2.5" fill="#fffbeb" />

        {/* Judge line */}
        <rect x="116" y="302" width="408" height="4" rx="2" fill="url(#nr-judge)" />

        {/* Four judge rings */}
        <ellipse cx="182" cy="304" rx="36" ry="12" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.9" />
        <ellipse cx="274" cy="304" rx="36" ry="12" fill="none" stroke="#818cf8" strokeWidth="2.5" opacity="0.9" />
        <ellipse cx="366" cy="304" rx="36" ry="12" fill="none" stroke="#f5b961" strokeWidth="2.5" opacity="0.9" />
        <ellipse cx="458" cy="304" rx="36" ry="12" fill="none" stroke="#f43f5e" strokeWidth="2.5" opacity="0.9" />

        {/* Key labels */}
        <g fontFamily="Anton, system-ui, sans-serif" fontSize="16" fontWeight="700" textAnchor="middle" fill="#f8fafc" opacity="0.9">
          <text x="182" y="309">D</text>
          <text x="274" y="309">F</text>
          <text x="366" y="309">J</text>
          <text x="458" y="309">K</text>
        </g>

        {/* Rain streaks */}
        <g stroke="#bae6fd" strokeWidth="1.2" opacity="0.32" strokeLinecap="round">
          <line x1="78" y1="22" x2="68" y2="62" />
          <line x1="158" y1="88" x2="148" y2="128" />
          <line x1="256" y1="30" x2="248" y2="64" />
          <line x1="418" y1="42" x2="408" y2="82" />
          <line x1="518" y1="102" x2="508" y2="142" />
          <line x1="572" y1="168" x2="562" y2="208" />
          <line x1="94" y1="186" x2="84" y2="226" />
        </g>
      </svg>

      {/* Top-left title chip */}
      <div className={`pointer-events-none absolute ${compact ? 'top-3 left-3' : 'top-5 left-5'} flex flex-col gap-1`}>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-sky-300/30 bg-[#070d18]/75 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.16em] text-sky-200 backdrop-blur-xs">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
          4K RHYTHM · THREE.JS
        </span>
        <div className={`${compact ? 'text-[18px]' : 'text-[26px]'} font-black italic leading-none tracking-tight text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]`}>
          NEON <span className="text-[#f43f5e]">RAIN</span>
        </div>
      </div>

      {/* Bottom-right BPM badge */}
      {!compact && (
        <div className="pointer-events-none absolute right-5 bottom-4 rounded-full border border-white/15 bg-[#070d18]/72 px-3 py-1 text-[11px] font-medium tracking-wider text-slate-200 backdrop-blur-xs">
          11 首曲库 · 5 角色 · 60/120Hz
        </div>
      )}
    </div>
  );
}
