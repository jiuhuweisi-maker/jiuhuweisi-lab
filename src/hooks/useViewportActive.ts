import { useReducedMotionPref } from './useReducedMotionPref';
import { useEffect, useRef, useState } from 'react';

/**
 * 视口与标签页可见性感知 Hook：
 * - 仅当元素在视口内（IntersectionObserver）、页面处于前台（visibilitychange）
 *   且用户未开启 prefers-reduced-motion 时返回 isActive = true。
 * - 用于离屏自动暂停轻量动态预览，兼顾手机端流畅度与低能耗。
 */
export function useViewportActive<T extends HTMLElement = HTMLDivElement>(threshold = 0.12) {
  const ref = useRef<T | null>(null);
  const reduced = useReducedMotionPref();
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => {
      setPageVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  return {
    ref,
    isActive: inView && pageVisible && !reduced,
    reduced: Boolean(reduced),
  };
}
