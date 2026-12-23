import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValue, useSpring, type SpringOptions } from 'motion/react';

const DEFAULT_SPRING: SpringOptions = { stiffness: 180, damping: 18, mass: 0.25 };

function clamp(v: number, low: number, high: number) {
  return Math.max(low, Math.min(high, v));
}

export interface MagneticProps {
  children: ReactNode;
  intensity?: number;
  range?: number;
  maxOffset?: number;
  springOptions?: SpringOptions;
  className?: string;
}

/**
 * 参考 ibelick/motion-primitives magnetic.tsx 实现：
 * - 弱吸附，限定最大偏移 ±6px，鼠标离开平滑复位。
 * - 仅在支持精准鼠标悬停的桌面设备启用；触屏设备与 prefers-reduced-motion 下完全禁用。
 */
export function Magnetic({
  children,
  intensity = 0.18,
  range = 72,
  maxOffset = 6,
  springOptions = DEFAULT_SPRING,
  className = '',
}: MagneticProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotionPref();
  const [finePointer, setFinePointer] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, springOptions);
  const springY = useSpring(y, springOptions);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setFinePointer(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  const enabled = finePointer && !reduced;

  useEffect(() => {
    if (!enabled || !isHovered) {
      x.set(0);
      y.set(0);
      return;
    }

    const onMove = (e: MouseEvent) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist <= range) {
        const scale = 1 - dist / range;
        x.set(clamp(dx * intensity * scale, -maxOffset, maxOffset));
        y.set(clamp(dy * intensity * scale, -maxOffset, maxOffset));
      } else {
        x.set(0);
        y.set(0);
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [enabled, isHovered, intensity, range, maxOffset, x, y]);

  if (!enabled) {
    return <div className={`inline-block ${className}`}>{children}</div>;
  }

  return (
    <motion.div
      ref={ref}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        x.set(0);
        y.set(0);
      }}
      style={{ x: springX, y: springY }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}
