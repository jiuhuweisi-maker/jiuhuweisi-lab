import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';

export interface AppSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface AppSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: AppSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  tone?: 'light' | 'dark';
  surface?: 'subtle' | 'elevated';
  size?: 'sm' | 'md';
  className?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

/**
 * 苹果式弹簧下拉选择器（零依赖、不锁死 body 滚动条、页面零横跳）：
 * - 基于 createPortal + motion AnimatePresence 实现丝滑弹簧进出场。
 * - 选项悬停/键盘移动时使用 layoutId 滑动高亮底色。
 * - 自动检测上下空间选择展开方向，绝不被容器裁切。
 * - 完整 WAI-ARIA combobox/listbox/option 键盘支持（Arrow/Home/End/Enter/Space/Escape/Tab）。
 */
export function AppSelect({
  id,
  ariaLabel,
  value,
  onValueChange,
  options,
  placeholder = '请选择',
  disabled = false,
  tone = 'light',
  surface = 'subtle',
  size = 'md',
  className = '',
}: AppSelectProps) {
  const reduced = useReducedMotionPref();
  const autoId = useId();
  const listboxId = `${autoId}-listbox`;
  const highlightLayoutId = `${autoId}-highlight`;

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [activeIdx, setActiveIdx] = useState<number>(() =>
    Math.max(0, options.findIndex((o) => o.value === value))
  );

  const isDark = tone === 'dark';
  const isSm = size === 'sm';
  const selected = options.find((o) => o.value === value);

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const margin = 12;
    const spaceBelow = window.innerHeight - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const estimatedHeight = Math.min(300, options.length * 38 + 12);

    const openUp = spaceBelow < Math.min(180, estimatedHeight) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(300, openUp ? spaceAbove : spaceBelow));
    const width = Math.max(rect.width, isSm ? 104 : 160);
    const maxLeft = Math.max(margin, window.innerWidth - width - margin);
    const left = Math.min(Math.max(margin, rect.left), maxLeft);

    setCoords({
      top: openUp ? rect.top - gap : rect.bottom + gap,
      left,
      width,
      maxHeight,
      placement: openUp ? 'top' : 'bottom',
    });
  }, [options.length, isSm]);

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, updateCoords]);

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    if (idx >= 0) setActiveIdx(idx);

    const onOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'Tab') {
        setOpen(false);
      }
    };

    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);

    return () => {
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [open, options, value, updateCoords]);

  const selectIndex = (idx: number) => {
    const opt = options[idx];
    if (!opt || opt.disabled) return;
    onValueChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveActive = (delta: number) => {
    if (options.length === 0) return;
    let next = activeIdx;
    for (let i = 0; i < options.length; i += 1) {
      next = (next + delta + options.length) % options.length;
      if (!options[next].disabled) {
        setActiveIdx(next);
        break;
      }
    }
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const cur = options.findIndex((o) => o.value === value && !o.disabled);
        setActiveIdx(cur >= 0 ? cur : 0);
        setOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      const first = options.findIndex((o) => !o.disabled);
      if (first >= 0) setActiveIdx(first);
    } else if (e.key === 'End') {
      e.preventDefault();
      for (let i = options.length - 1; i >= 0; i -= 1) {
        if (!options[i].disabled) {
          setActiveIdx(i);
          break;
        }
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectIndex(activeIdx);
    }
  };

  const menuNode = (
    <AnimatePresence>
      {open && coords && (
        <motion.div
          ref={menuRef}
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          initial={
            reduced
              ? { opacity: 1 }
              : {
                  opacity: 0,
                  scale: 0.96,
                  y: coords.placement === 'bottom' ? -6 : 6,
                }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={
            reduced
              ? { opacity: 0 }
              : {
                  opacity: 0,
                  scale: 0.97,
                  y: coords.placement === 'bottom' ? -4 : 4,
                }
          }
          transition={
            reduced
              ? { duration: 0 }
              : { type: 'spring', stiffness: 520, damping: 36, mass: 0.6 }
          }
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            width: coords.width,
            maxHeight: coords.maxHeight,
            transformOrigin: coords.placement === 'bottom' ? 'top center' : 'bottom center',
            transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
          }}
          className={`z-50 overflow-y-auto rounded-[16px] border p-1.5 backdrop-blur-2xl ${
            isDark
              ? 'border-white/15 bg-[#121c2a]/94 text-slate-100 shadow-[0_18px_46px_rgba(0,0,0,0.45)]'
              : 'border-black/[0.08] bg-white/94 text-[#1d1d1f] shadow-[0_18px_46px_rgba(0,0,0,0.14),0_2px_8px_rgba(0,0,0,0.06)]'
          }`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === activeIdx;
            return (
              <motion.div
                key={opt.value}
                role="option"
                aria-selected={isSelected}
                aria-disabled={opt.disabled || undefined}
                initial={reduced ? false : { opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { duration: 0.14, delay: Math.min(idx * 0.015, 0.1) }
                }
                onMouseEnter={() => {
                  if (!opt.disabled) setActiveIdx(idx);
                }}
                onPointerDown={(e) => {
                  // 保持聚焦流畅，避免触发外层 blur 闪烁
                  e.preventDefault();
                }}
                onClick={() => selectIndex(idx)}
                className={`relative z-0 flex min-h-[36px] cursor-pointer select-none items-center justify-between gap-2.5 rounded-[10px] px-3 py-1.5 text-[13px] transition-colors ${
                  opt.disabled ? 'pointer-events-none opacity-40' : ''
                } ${
                  isDark
                    ? isSelected
                      ? 'font-semibold text-white'
                      : 'text-slate-200'
                    : isSelected
                      ? 'font-semibold text-[#0066cc]'
                      : 'text-[#1d1d1f]'
                }`}
              >
                {isHighlighted && !opt.disabled && (
                  <motion.span
                    aria-hidden="true"
                    layoutId={highlightLayoutId}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 520, damping: 38, mass: 0.55 }
                    }
                    className={`pointer-events-none absolute inset-0 -z-10 rounded-[10px] ${
                      isDark ? 'bg-white/[0.12]' : 'bg-black/[0.055]'
                    }`}
                  />
                )}
                <span className="truncate">{opt.label}</span>
                {isSelected && (
                  <motion.span
                    initial={reduced ? false : { scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                  >
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isDark ? 'text-[#58d6ae]' : 'text-[#0071e3]'
                      }`}
                    />
                  </motion.span>
                )}
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        disabled={disabled}
        data-state={open ? 'open' : 'closed'}
        onClick={() => {
          if (disabled) return;
          if (!open) {
            const cur = options.findIndex((o) => o.value === value && !o.disabled);
            setActiveIdx(cur >= 0 ? cur : 0);
          }
          setOpen((v) => !v);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`btn-interactive group inline-flex cursor-pointer items-center justify-between gap-2 whitespace-nowrap border outline-none disabled:cursor-not-allowed disabled:opacity-45 ${
          isSm
            ? 'min-h-[34px] rounded-[11px] px-2.5 text-[12px]'
            : 'min-h-[40px] w-full rounded-[12px] px-3 text-[13px]'
        } ${
          isDark
            ? 'border-white/14 bg-white/[0.08] text-slate-100 hover:border-white/25 hover:bg-white/[0.12] focus-visible:border-[#0071e3] focus-visible:ring-2 focus-visible:ring-[#0071e3]/45 data-[state=open]:border-[#0071e3] data-[state=open]:bg-white/[0.13]'
            : surface === 'elevated'
              ? 'border-black/[0.11] bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-black/[0.18] focus-visible:border-[#0071e3] focus-visible:ring-2 focus-visible:ring-[#0071e3]/25 data-[state=open]:border-[#0071e3]'
              : 'border-black/[0.09] bg-[#f5f5f7] text-[#1d1d1f] hover:border-black/[0.16] hover:bg-[#ededf0] focus-visible:border-[#0071e3] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#0071e3]/28 data-[state=open]:border-[#0071e3] data-[state=open]:bg-white'
        } ${className}`}
      >
        <span className="truncate">{selected?.label || placeholder}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          } ${isDark ? 'text-slate-300' : 'text-[#6e6e73]'}`}
        />
      </button>

      {typeof document !== 'undefined' && createPortal(menuNode, document.body)}
    </>
  );
}
