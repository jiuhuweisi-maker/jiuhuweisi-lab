import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';

export type ToastKind = 'loading' | 'success' | 'error';

export interface ToastState {
  open: boolean;
  kind: ToastKind;
  message: string;
}

interface ToastProps {
  toast: ToastState;
  onClose: () => void;
}

/**
 * 极轻 Apple 风格状态通知 Toast：
 * - 仅动画 transform 与 opacity，支持 loading / success / error 三态。
 * - 使用 role="status" / aria-live="polite" 便于读屏播报。
 */
export function Toast({ toast, onClose }: ToastProps) {
  const reduced = useReducedMotionPref();

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 sm:justify-end sm:px-6"
    >
      <AnimatePresence>
        {toast.open && toast.message && (
          <motion.div
            key={`${toast.kind}-${toast.message}`}
            role="status"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            transition={
              reduced
                ? { duration: 0 }
                : { type: 'spring', stiffness: 460, damping: 34, mass: 0.65 }
            }
            className="pointer-events-auto flex max-w-[360px] items-center gap-2.5 rounded-full border border-black/[0.08] bg-[#1d1d1f]/95 px-4 py-2.5 text-[13px] font-medium text-white shadow-[0_14px_36px_rgba(0,0,0,0.24)] backdrop-blur-xl"
          >
            {toast.kind === 'loading' && (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-400" />
            )}
            {toast.kind === 'success' && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#58d6ae]" />
            )}
            {toast.kind === 'error' && (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span className="min-w-0 truncate">{toast.message}</span>
            {toast.kind !== 'loading' && (
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭通知"
                className="ml-1 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-300 transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
