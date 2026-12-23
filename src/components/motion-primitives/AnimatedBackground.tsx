import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import {
  Children,
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, type Transition } from 'motion/react';

export interface AnimatedBackgroundProps {
  children: ReactNode;
  value?: string;
  onValueChange?: (id: string) => void;
  className?: string;
  transition?: Transition;
  layoutId?: string;
}

/**
 * 参考 ibelick/motion-primitives animated-background.tsx 实现：
 * 用于分类筛选胶囊、分段控制等互斥项的滑动选中底色。
 */
export function AnimatedBackground({
  children,
  value,
  onValueChange,
  className = '',
  transition = { type: 'spring', stiffness: 300, damping: 30 },
  layoutId,
}: AnimatedBackgroundProps) {
  const autoId = useId();
  const reduced = useReducedMotionPref();
  const resolvedLayoutId = layoutId || `animated-bg-${autoId}`;

  return (
    <>
      {Children.map(children, (child) => {
        if (!isValidElement<{ 'data-id'?: string; className?: string; children?: ReactNode; onClick?: (e: unknown) => void }>(child)) {
          return child;
        }
        const id = child.props['data-id'];
        const isActive = id !== undefined && id === value;

        return cloneElement(
          child as ReactElement<Record<string, unknown>>,
          {
            className: `relative z-0 ${child.props.className || ''}`,
            'data-checked': isActive ? 'true' : 'false',
            onClick: (e: unknown) => {
              child.props.onClick?.(e);
              if (id !== undefined) onValueChange?.(id);
            },
          },
          <>
            <AnimatePresence initial={false}>
              {isActive && (
                <motion.span
                  aria-hidden="true"
                  layoutId={resolvedLayoutId}
                  transition={reduced ? { duration: 0 } : transition}
                  initial={reduced ? { opacity: 1 } : { opacity: 0.9 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className={`pointer-events-none absolute inset-0 -z-10 ${className}`}
                />
              )}
            </AnimatePresence>
            {child.props.children}
          </>
        );
      })}
    </>
  );
}
