import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Liquid } from 'liquid-gooey';

const THUMB_SIZE = 20;

function clamp(v: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, v));
}

function supportsSvgGooey(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    typeof window.ResizeObserver !== 'undefined' &&
    typeof window.SVGFEColorMatrixElement !== 'undefined'
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class LiquidErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // 液态滤镜异常时静默退回普通滑块，不影响核心操作
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export interface GooeySliderProps {
  id?: string;
  name?: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  disabled?: boolean;
  onValueChange: (value: number) => void;
  formatTooltip?: (value: number) => string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaValueText?: string;
  tone?: 'dark' | 'light';
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

/**
 * Apple 质感 + Libraries.dev `liquid-gooey` effect="move" 液态拖动滑块：
 * - 外层建立独立 stacking context（isolate），避免 SVG z-index:-1 掉到卡片背景层下。
 * - 进度填充条使用 thumb 圆心像素坐标，任何宽度/比例下都像素级精准对齐。
 * - 拖动时轨道平滑微扩（5px -> 7px），并浮现弹簧缩放的当前值气泡。
 * - 底层保留真实原生 `<input type="range">`，完整保留键盘、焦点、读屏、触屏与触控笔行为。
 */
export function GooeySlider({
  id,
  name,
  min,
  max,
  step = 1,
  value,
  disabled = false,
  onValueChange,
  formatTooltip,
  ariaLabel,
  ariaLabelledBy,
  ariaValueText,
  tone = 'light',
  orientation = 'horizontal',
  className = '',
}: GooeySliderProps) {
  const reduced = useReducedMotionPref();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [isRtl, setIsRtl] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [gooeySupported] = useState(() => supportsSvgGooey());

  const isVertical = orientation === 'vertical';
  const isDark = tone === 'dark';

  const safeValue = Number.isFinite(value) ? clamp(value, min, max) : min;
  const ratio = max > min ? clamp((safeValue - min) / (max - min), 0, 1) : 0;

  const measure = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dir = window.getComputedStyle(el).direction === 'rtl';
    setSize((prev) =>
      Math.abs(prev.width - rect.width) < 0.5 && Math.abs(prev.height - rect.height) < 0.5
        ? prev
        : { width: rect.width, height: rect.height }
    );
    setIsRtl((prev) => (prev === dir ? prev : dir));
  }, []);

  useEffect(() => {
    measure();
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    });
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const extent = isVertical ? size.height : size.width;
  const travel = Math.max(0, extent - THUMB_SIZE);

  // thumb 左上角坐标（px）
  const thumbX = isVertical
    ? (size.width - THUMB_SIZE) / 2
    : isRtl
      ? (1 - ratio) * travel
      : ratio * travel;
  const thumbY = isVertical
    ? (1 - ratio) * travel
    : (size.height - THUMB_SIZE) / 2;

  // 像素级对齐 thumb 圆心的进度条长度
  const centerX = thumbX + THUMB_SIZE / 2;
  const centerY = thumbY + THUMB_SIZE / 2;
  const thickness = dragging && !reduced ? 7 : 5;
  const useGooey = gooeySupported && !reduced && !disabled && extent > THUMB_SIZE;

  const liquidFill = isDark ? '#ffffff' : '#0071e3';
  const liquidShadow = isDark
    ? '0 2px 10px rgba(0, 0, 0, 0.48)'
    : '0 2px 10px rgba(0, 113, 227, 0.34)';

  const staticThumb = (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute left-0 top-0 rounded-full ${
        isDark
          ? 'bg-white shadow-[0_1px_6px_rgba(0,0,0,0.45)]'
          : 'bg-[#0071e3] shadow-[0_1px_6px_rgba(0,113,227,0.34)]'
      } ${
        focused
          ? isDark
            ? 'ring-2 ring-[#0071e3] ring-offset-2 ring-offset-[#0d1520]'
            : 'ring-2 ring-[#0071e3]/45 ring-offset-2 ring-offset-white'
          : ''
      }`}
      style={{
        width: THUMB_SIZE,
        height: THUMB_SIZE,
        transform: `translate3d(${thumbX}px, ${thumbY}px, 0) scale(${dragging ? 1.08 : 1})`,
        transition: reduced ? 'none' : 'transform 100ms cubic-bezier(0.22,1,0.36,1)',
      }}
    />
  );

  if (!gooeySupported) {
    return (
      <input
        id={id}
        name={name}
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-valuetext={ariaValueText}
        aria-orientation={orientation}
        onChange={(e) => onValueChange(Number(e.target.value))}
        className={`gooey-fallback-range ${isDark ? 'gooey-fallback-dark' : 'gooey-fallback-light'} ${
          isVertical ? 'gooey-range-vertical' : 'w-full'
        } ${className}`}
      />
    );
  }

  const trackBg = isDark ? 'bg-white/18' : 'bg-black/[0.10]';
  const fillBg = isDark ? 'bg-white' : 'bg-[#0071e3]';

  const trackStyle: CSSProperties = isVertical
    ? { width: thickness, transition: reduced ? 'none' : 'width 160ms cubic-bezier(0.22,1,0.36,1)' }
    : { height: thickness, transition: reduced ? 'none' : 'height 160ms cubic-bezier(0.22,1,0.36,1)' };

  const fillStyle: CSSProperties = isVertical
    ? {
        width: thickness,
        height: extent > 0 ? Math.max(0, size.height - centerY) : 0,
        bottom: 0,
        left: '50%',
        transform: 'translateX(-50%)',
      }
    : isRtl
      ? {
          height: thickness,
          width: extent > 0 ? Math.max(0, size.width - centerX) : 0,
          right: 0,
          top: '50%',
          transform: 'translateY(-50%)',
        }
      : {
          height: thickness,
          width: extent > 0 ? Math.max(0, centerX) : 0,
          left: 0,
          top: '50%',
          transform: 'translateY(-50%)',
        };

  const tooltipText = formatTooltip ? formatTooltip(safeValue) : null;

  return (
    <div
      ref={rootRef}
      data-gooey-slider="true"
      data-gooey-active={useGooey ? 'true' : 'false'}
      data-dragging={dragging ? 'true' : 'false'}
      className={`relative isolate select-none ${
        isVertical ? 'h-full min-h-[120px] w-10' : 'h-9 w-full'
      } ${disabled ? 'opacity-45' : ''} ${className}`}
    >
      {/* 底层轨道与精准对齐圆心的进度填充 */}
      <div
        aria-hidden="true"
        style={trackStyle}
        className={`pointer-events-none absolute z-0 rounded-full ${trackBg} ${
          isVertical
            ? 'inset-y-0 left-1/2 -translate-x-1/2'
            : 'inset-x-0 top-1/2 -translate-y-1/2'
        }`}
      >
        <div className={`absolute rounded-full ${fillBg}`} style={fillStyle} />
      </div>

      {/* 液态 Gooey move 层：置于独立 isolate 上下文内，确保 SVG z-index:-1 不掉到卡片下面 */}
      {useGooey ? (
        <LiquidErrorBoundary fallback={staticThumb}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[2] isolate"
          >
            <Liquid
              blur={6}
              contrast={20}
              fill={liquidFill}
              shadow={liquidShadow}
              filterPadding={30}
              className="h-full w-full"
            >
              <Liquid.Item
                effect="move"
                radius={999}
                move={{
                  springiness: 0.78,
                  wobble: 0.3,
                  stretch: 0.42,
                  trail: 0.5,
                }}
              >
                <div
                  style={{
                    width: THUMB_SIZE,
                    height: THUMB_SIZE,
                    borderRadius: 999,
                    background: 'transparent',
                    transform: `translate3d(${thumbX}px, ${thumbY}px, 0)`,
                    boxShadow: focused
                      ? isDark
                        ? '0 0 0 2px #0071e3'
                        : '0 0 0 2px rgba(0,113,227,0.45)'
                      : undefined,
                  }}
                />
              </Liquid.Item>
            </Liquid>
          </div>
        </LiquidErrorBoundary>
      ) : (
        extent > 0 && staticThumb
      )}

      {/* Apple 风格拖动数值气泡 */}
      <AnimatePresence>
        {dragging && tooltipText && !isVertical && (
          <motion.div
            key="slider-tooltip"
            aria-hidden="true"
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.86, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 2 }}
            transition={
              reduced
                ? { duration: 0 }
                : { type: 'spring', stiffness: 520, damping: 34, mass: 0.5 }
            }
            style={{
              left: clamp(centerX, 26, Math.max(26, size.width - 26)),
            }}
            className={`pointer-events-none absolute -top-8 z-20 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums shadow-md ${
              isDark
                ? 'bg-white text-[#0d1520]'
                : 'bg-[#1d1d1f] text-white'
            }`}
          >
            {tooltipText}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 顶部真实原生 input[type="range"]：完整保留键盘、触屏、触控笔、焦点与 ARIA */}
      <input
        id={id}
        name={name}
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-valuetext={ariaValueText}
        aria-orientation={orientation}
        onChange={(e) => onValueChange(Number(e.target.value))}
        onFocus={(e) => {
          setFocused(e.currentTarget.matches(':focus-visible'));
        }}
        onBlur={() => setFocused(false)}
        onPointerDown={() => setDragging(true)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        className={`absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed ${
          isVertical ? 'gooey-range-vertical touch-pan-x' : 'touch-pan-y'
        }`}
      />
    </div>
  );
}
