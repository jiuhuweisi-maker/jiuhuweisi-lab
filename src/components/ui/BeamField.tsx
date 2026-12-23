import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useState, type ReactNode } from 'react';

export interface BeamFieldProps {
  children: ReactNode;
  invalid?: boolean;
  radiusClass?: string;
  className?: string;
}

/**
 * 轻量输入框聚焦扫光容器：
 * - 未聚焦时保持安静低对比描边。
 * - 每次从失焦进入聚焦时触发一次 0.78s 的低饱和青蓝细边扫光（播完即淡出），绝不持续发光。
 * - prefers-reduced-motion 下关闭扫光，仅保留清晰静态焦点环。
 */
export function BeamField({
  children,
  invalid = false,
  radiusClass = 'rounded-[12px]',
  className = '',
}: BeamFieldProps) {
  const reduced = useReducedMotionPref();
  const [focused, setFocused] = useState(false);
  const [sweepKey, setSweepKey] = useState(0);

  return (
    <div
      data-beam-field="true"
      data-beam-field-focused={focused ? 'true' : 'false'}
      onFocusCapture={() => {
        if (!focused) {
          setFocused(true);
          if (!reduced) setSweepKey((k) => k + 1);
        }
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
      className={`relative ${radiusClass} ${className}`}
    >
      {children}

      {/* 单次聚焦边缘细扫光层（不拦截点击，仅在聚焦瞬间扫过一次） */}
      {focused && !invalid && !reduced && sweepKey > 0 && (
        <span
          key={sweepKey}
          aria-hidden="true"
          className={`beam-field-sweep pointer-events-none absolute -inset-[1px] z-20 ${radiusClass}`}
        />
      )}
    </div>
  );
}
