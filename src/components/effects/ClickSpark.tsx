import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useCallback, useRef, useState, type ReactNode } from 'react';

interface SparkBurst {
  id: number;
  x: number;
  y: number;
}

interface ClickSparkProps {
  children: ReactNode;
  color?: string;
  radius?: number;
  className?: string;
}

const RAY_ANGLES = [0, 60, 120, 180, 240, 300];

/**
 * 极轻点击星火反馈（参考 React Bits ClickSpark 思路，零依赖 SVG/CSS 实现）：
 * - 仅动画 transform / opacity，260ms 后自动清理。
 * - 只建议包裹少数真正关键的主按钮（如 Hero 主 CTA、保存 PNG）。
 * - reduced-motion 下完全静默，不拦截任何点击。
 */
export function ClickSpark({
  children,
  color = '#0071e3',
  radius = 22,
  className = '',
}: ClickSparkProps) {
  const reduced = useReducedMotionPref();
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const seqRef = useRef(0);
  const [bursts, setBursts] = useState<SparkBurst[]>([]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>) => {
      if (reduced || !wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const id = ++seqRef.current;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setBursts((prev) => [...prev.slice(-2), { id, x, y }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((item) => item.id !== id));
      }, 300);
    },
    [reduced]
  );

  return (
    <span
      ref={wrapRef}
      onPointerDown={handlePointerDown}
      className={`relative inline-flex ${className}`}
    >
      {children}
      {bursts.length > 0 && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
          {bursts.map((burst) => (
            <span
              key={burst.id}
              className="absolute"
              style={{ left: burst.x, top: burst.y }}
            >
              {RAY_ANGLES.map((deg) => (
                <span
                  key={deg}
                  className="click-spark-ray absolute left-0 top-0 block rounded-full"
                  style={
                    {
                      width: '7px',
                      height: '2px',
                      marginLeft: '-3.5px',
                      marginTop: '-1px',
                      backgroundColor: color,
                      '--spark-angle': `${deg}deg`,
                      '--spark-dist': `${radius}px`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
