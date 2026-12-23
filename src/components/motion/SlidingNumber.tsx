import { motion } from 'motion/react';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

interface SlidingDigitProps {
  digit: number;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function SlidingDigit({ digit }: SlidingDigitProps) {
  return (
    <span className="relative inline-block h-[1.15em] w-[0.64em] overflow-hidden align-bottom tabular-nums leading-[1.15em]">
      <motion.span
        animate={{ y: `${-digit * 10}%` }}
        transition={{
          type: 'spring',
          stiffness: 200,
          damping: 20,
          mass: 0.4,
        }}
        className="absolute inset-x-0 top-0 flex flex-col items-center will-change-transform"
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1.15em] leading-[1.15em]">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

export interface SlidingNumberProps {
  value: number;
  padStart?: number;
  className?: string;
}

/**
 * 全站统一逐位弹簧滚动数字组件（自适应任意字号 + 减少动效静态降级 + 读屏无障碍）。
 */
export function SlidingNumber({
  value,
  padStart = 0,
  className = '',
}: SlidingNumberProps) {
  const reduced = useReducedMotionPref();
  const safeVal = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  const text = padStart > 0 ? String(safeVal).padStart(padStart, '0') : String(safeVal);

  if (reduced) {
    return <span className={`tabular-nums ${className}`}>{text}</span>;
  }

  const chars = text.split('');

  return (
    <span
      className={`inline-flex items-baseline tabular-nums ${className}`}
      aria-label={text}
    >
      <span className="sr-only">{text}</span>
      {chars.map((ch, idx) => (
        <span key={`slot-${chars.length - idx}`} aria-hidden="true" className="inline-flex">
          <SlidingDigit digit={Number(ch)} />
        </span>
      ))}
    </span>
  );
}
