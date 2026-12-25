import { useViewportActive } from '../../hooks/useViewportActive';

interface MonolithStackCoverProps {
  compact?: boolean;
}

/**
 * 静物叠塔（Monolith Stack）零 Three.js 轻量封面：
 * - 纯 SVG + CSS 绘制等轴棚拍方碑叠塔与悬停滑行块，确保首页 0 KB Three.js 开销。
 * - 接入 useViewportActive 实现离屏自动暂停滑行动效。
 */
export function MonolithStackCover({ compact = false }: MonolithStackCoverProps) {
  const { ref, isActive } = useViewportActive<HTMLDivElement>(0.12);

  return (
    <div
      ref={ref}
      data-anim-active={isActive ? 'true' : 'false'}
      data-monolith-cover="true"
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#f6f5f0] via-[#eeece5] to-[#e4e2da]"
    >
      {/* 极简棚拍柔光暗角 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 52% 44%, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0) 72%)',
        }}
      />

      {/* 左上极简标签（非紧凑模式下展示） */}
      {!compact && (
        <div className="pointer-events-none absolute left-4 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-2.5 py-0.5 text-[10px] font-medium tracking-[0.06em] text-[#475569] backdrop-blur-xs">
          <span className="h-1.5 w-1.5 rounded-full bg-[#475569]" />
          WEB 3D
        </div>
      )}

      {/* 纯 SVG 等轴棚拍几何叠塔 */}
      <svg
        viewBox="0 0 360 225"
        className="relative z-10 h-full w-full"
        role="img"
        aria-label="静物叠塔 3D 极简棚拍几何叠塔示意"
      >
        <defs>
          <radialGradient id="ms-shadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1d1e26" stopOpacity="0.18" />
            <stop offset="68%" stopColor="#1d1e26" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#1d1e26" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* 柔光接触阴影 */}
        <ellipse cx="180" cy="186" rx="92" ry="22" fill="url(#ms-shadow)" />

        {/* 底座层（大号暖石膏） */}
        <g>
          <polygon points="180,148 250,169 180,190 110,169" fill="#eceae3" stroke="#1d1e26" strokeOpacity="0.12" strokeWidth="1" />
          <polygon points="110,169 180,190 180,204 110,183" fill="#d7d4cb" stroke="#1d1e26" strokeOpacity="0.12" strokeWidth="1" />
          <polygon points="250,169 180,190 180,204 250,183" fill="#c7c3b8" stroke="#1d1e26" strokeOpacity="0.12" strokeWidth="1" />
        </g>

        {/* 第 1 层（雾灰蓝） */}
        <g>
          <polygon points="180,126 236,143 180,160 124,143" fill="#dfe6ec" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
          <polygon points="124,143 180,160 180,174 124,157" fill="#c8d2dc" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
          <polygon points="236,143 180,160 180,174 236,157" fill="#b4c0cc" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
        </g>

        {/* 第 2 层（鼠尾草灰） */}
        <g>
          <polygon points="180,106 232,121 180,137 128,121" fill="#e1e6df" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
          <polygon points="128,121 180,137 180,150 128,134" fill="#cbd3c8" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
          <polygon points="232,121 180,137 180,150 232,134" fill="#b8c2b5" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
        </g>

        {/* 第 3 层（砂岩米，轻微错位感） */}
        <g transform="translate(3, -1)">
          <polygon points="180,86 226,100 180,114 134,100" fill="#ebe2d7" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
          <polygon points="134,100 180,114 180,127 134,113" fill="#d9ccbc" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
          <polygon points="226,100 180,114 180,127 226,113" fill="#c7b7a5" stroke="#1d1e26" strokeOpacity="0.14" strokeWidth="1" />
        </g>

        {/* 第 4 层（浅石板蓝） */}
        <g transform="translate(2, -1)">
          <polygon points="180,68 222,81 180,94 138,81" fill="#dbe3ec" stroke="#1d1e26" strokeOpacity="0.15" strokeWidth="1" />
          <polygon points="138,81 180,94 180,106 138,93" fill="#c2cedb" stroke="#1d1e26" strokeOpacity="0.15" strokeWidth="1" />
          <polygon points="222,81 180,94 180,106 222,93" fill="#aebcc9" stroke="#1d1e26" strokeOpacity="0.15" strokeWidth="1" />
        </g>

        {/* 精准吸附参考细框 */}
        <polygon
          points="182,67 224,80 182,93 140,80"
          fill="none"
          stroke="#0f766e"
          strokeOpacity="0.32"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* 顶部滑行预览块（纯 CSS transform 轻缓往复） */}
        <g className="cover-monolith-slide">
          <polygon points="180,44 220,56 180,68 140,56" fill="#f3ede6" stroke="#1d1e26" strokeOpacity="0.22" strokeWidth="1" />
          <polygon points="140,56 180,68 180,79 140,67" fill="#dfd5c9" stroke="#1d1e26" strokeOpacity="0.2" strokeWidth="1" />
          <polygon points="220,56 180,68 180,79 220,67" fill="#ccbfb0" stroke="#1d1e26" strokeOpacity="0.2" strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
}

export default MonolithStackCover;
