import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useId, useRef } from 'react';
import { motion } from 'motion/react';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  tone?: 'light' | 'dark';
  layoutId?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Apple HIG 风格互斥分段控件：
 * - 浅灰凹槽 + 纯白浮起滑动胶囊（告别生硬纯黑长条）。
 * - 完整 radiogroup / radio ARIA 语义与 roving tabindex。
 * - 支持 ArrowLeft / ArrowRight / ArrowUp / ArrowDown 键盘切换并移动焦点。
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  tone = 'light',
  layoutId,
  disabled = false,
  className = '',
}: SegmentedControlProps<T>) {
  const autoId = useId();
  const reduced = useReducedMotionPref();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const isDark = tone === 'dark';
  const resolvedLayoutId = layoutId || `segmented-${autoId}`;

  const moveSelection = (currentIdx: number, delta: number) => {
    const nextIdx = (currentIdx + delta + options.length) % options.length;
    onChange(options[nextIdx].value);
    refs.current[nextIdx]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={`grid w-full gap-0.5 rounded-[12px] p-[3px] ${
        isDark
          ? 'bg-white/[0.08] border border-white/[0.08]'
          : 'bg-black/[0.055]'
      } ${disabled ? 'opacity-45' : ''} ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                moveSelection(idx, 1);
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                moveSelection(idx, -1);
              }
            }}
            className={`relative z-0 inline-flex min-h-[32px] cursor-pointer items-center justify-center rounded-[9px] px-2 text-[12.5px] tabular-nums whitespace-nowrap transition-colors active:scale-[0.97] disabled:cursor-not-allowed ${
              isDark
                ? active
                  ? 'font-semibold text-[#0d1520]'
                  : 'font-medium text-slate-300 hover:text-white'
                : active
                  ? 'font-semibold text-[#1d1d1f]'
                  : 'font-medium text-[#6e6e73] hover:text-[#1d1d1f]'
            }`}
          >
            {active && (
              <motion.span
                aria-hidden="true"
                layoutId={resolvedLayoutId}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 480, damping: 36, mass: 0.7 }
                }
                className={`pointer-events-none absolute inset-0 -z-10 rounded-[9px] ${
                  isDark
                    ? 'bg-white shadow-[0_1px_4px_rgba(0,0,0,0.3)]'
                    : 'bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12),0_1px_1px_rgba(0,0,0,0.05)]'
                }`}
              />
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
