import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import type { ReactNode } from 'react';
import { motion, type Transition, type Variants } from 'motion/react';

export interface InViewProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  once?: boolean;
  variants?: Variants;
  transition?: Transition;
}

const DEFAULT_VARIANTS: Variants = {
  hidden: { opacity: 0.35, y: 10 },
  visible: { opacity: 1, y: 0 },
};

/**
 * 参考 ibelick/motion-primitives in-view.tsx 实现：
 * - 首次进入视口时做短促低幅度淡入上移，默认只播一次。
 * - 初始透明度保留 0.35，确保文字始终可读且不改变布局高度。
 * - prefers-reduced-motion 开启时直接静态展示。
 */
export function InView({
  children,
  className = '',
  delay = 0,
  once = true,
  variants = DEFAULT_VARIANTS,
  transition,
}: InViewProps) {
  const reduced = useReducedMotionPref();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once, amount: 'some' }}
      variants={variants}
      transition={
        transition ?? {
          duration: 0.28,
          delay,
          ease: [0.22, 1, 0.36, 1],
        }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}
