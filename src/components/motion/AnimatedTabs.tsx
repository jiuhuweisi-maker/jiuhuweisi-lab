import { AnimatedBackground } from '../motion-primitives/AnimatedBackground';

export interface AnimatedTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

interface AnimatedTabsProps<T extends string> {
  items: AnimatedTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  ariaLabel: string;
  tone?: 'light' | 'dark';
  className?: string;
}

/**
 * 基于 Motion Primitives AnimatedBackground 的滑动胶囊 Tab 组件：
 * 使用原生 button 保持完整键盘操作与语义，切换时平滑滑动底色。
 */
export function AnimatedTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  ariaLabel,
  tone = 'light',
  className = '',
}: AnimatedTabsProps<T>) {
  const isDark = tone === 'dark';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 rounded-full border p-1 ${className}`}
      style={
        isDark
          ? {
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'rgba(255, 255, 255, 0.12)',
            }
          : {
              backgroundColor: 'var(--page-pill-bg)',
              borderColor: 'var(--page-border)',
            }
      }
    >
      <AnimatedBackground
        layoutId={layoutId}
        value={value}
        onValueChange={(id) => onChange(id as T)}
        className={`rounded-full ${
          isDark
            ? 'bg-white shadow-sm'
            : 'shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
        }`}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              data-id={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-opacity active:scale-[0.97] whitespace-nowrap ${
                isDark
                  ? active
                    ? 'text-[#0d1520]'
                    : 'text-slate-300 hover:text-white'
                  : 'hover:opacity-85'
              }`}
              style={
                isDark
                  ? undefined
                  : {
                      color: active ? 'var(--page-fg)' : 'var(--page-muted)',
                      backgroundColor: active ? 'var(--page-pill-active-bg)' : undefined,
                    }
              }
            >
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={`tabular-nums text-[11px] ${
                    isDark
                      ? active
                        ? 'text-slate-500'
                        : 'text-slate-400'
                      : 'opacity-80'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </AnimatedBackground>
    </div>
  );
}
