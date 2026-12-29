import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  RefreshCw,
  AlertCircle,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
} from 'lucide-react';

interface IframeExperienceShellProps {
  title: string;
  url: string;
  runtimeNote?: string;
  heightClass?: string;
  loadingHint?: string;
}

type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

function getNativeFullscreenEl(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDoc;
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

/**
 * 通用 iframe 站内嵌入壳层：
 * - 支持一键「全屏横屏畅玩」：优先对壳容器触发浏览器原生全屏 + screen.orientation.lock('landscape')；
 *   若手机浏览器（如 iOS Safari / 微信 / 部分国产浏览器）不支持原生全屏或锁横屏，则原地进入沉浸式全屏覆层，
 *   并在竖屏状态下自动旋转 90° 强制横屏游玩，绝不擅自跳新标签页。
 * - 支持与内部游戏（如 NEON RAIN 的 #full 按钮）通过 postMessage 双向同步全屏状态。
 */
export function IframeExperienceShell({
  title,
  url,
  runtimeNote,
  heightClass = 'h-[72dvh] min-h-[520px]',
  loadingHint = '外部页面响应速度取决于网络环境，通常需要 2–6 秒。',
}: IframeExperienceShellProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'timeout'>('loading');
  const [autoHeight, setAutoHeight] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [preferLandscape, setPreferLandscape] = useState(true);
  const [isPortraitVp, setIsPortraitVp] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  const shellRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const nativeFsEnteredRef = useRef(false);
  const isStockSim = url.includes('stock-sim-game');
  const isLocalGame = url.startsWith('/');

  const notifyChildFsState = useCallback((active: boolean) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'nr:fullscreen-state', active },
        window.location.origin
      );
    } catch {
      // Ignore cross-origin iframes
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    nativeFsEnteredRef.current = false;
    setIsFullscreen(false);
    try {
      (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
    } catch {
      // Ignore unsupported unlock
    }
    try {
      const doc = document as FullscreenDoc;
      if (doc.fullscreenElement && doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore exit failure
    }
    notifyChildFsState(false);
  }, [notifyChildFsState]);

  const enterFullscreen = useCallback(async () => {
    // 立即切入原地沉浸全屏，绝不回退 window.open 新开网页
    setPreferLandscape(true);
    setIsFullscreen(true);
    notifyChildFsState(true);

    const shellEl = shellRef.current as FullscreenEl | null;
    if (shellEl) {
      try {
        if (shellEl.requestFullscreen) {
          await shellEl.requestFullscreen();
          nativeFsEnteredRef.current = Boolean(getNativeFullscreenEl());
        } else if (shellEl.webkitRequestFullscreen) {
          await shellEl.webkitRequestFullscreen();
          nativeFsEnteredRef.current = Boolean(getNativeFullscreenEl());
        }
      } catch {
        nativeFsEnteredRef.current = false;
      }
    }

    // 移动端进入全屏后主动申请锁定系统横屏
    try {
      const isTouchDevice =
        window.matchMedia?.('(pointer: coarse)').matches ||
        window.innerWidth <= 1024;
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (isTouchDevice && orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // 若系统不支持或拒绝锁横屏，将自动由 CSS 90° 强制横屏覆层无缝兜底
    }

    setIsPortraitVp(window.innerHeight > window.innerWidth);
    notifyChildFsState(true);
  }, [notifyChildFsState]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void exitFullscreen();
    } else {
      void enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen]);

  // 实时追踪视口横竖屏状态（含手机旋转、地址栏收起、键盘弹出）
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncOrientation = () => {
      const w = window.visualViewport?.width ?? window.innerWidth;
      const h = window.visualViewport?.height ?? window.innerHeight;
      setIsPortraitVp(h > w);
    };
    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    window.visualViewport?.addEventListener('resize', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      window.visualViewport?.removeEventListener('resize', syncOrientation);
    };
  }, []);

  // 监听原生全屏退出（ESC 或手机返回手势）
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => {
      const activeEl = getNativeFullscreenEl();
      if (!activeEl && nativeFsEnteredRef.current) {
        nativeFsEnteredRef.current = false;
        setIsFullscreen(false);
        try {
          (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
        } catch {
          // Ignore
        }
        notifyChildFsState(false);
      }
      setIsPortraitVp(window.innerHeight > window.innerWidth);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, [notifyChildFsState]);

  // 沉浸全屏期间锁定父页滚动并支持 Escape 退出
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !getNativeFullscreenEl()) {
        void exitFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [exitFullscreen, isFullscreen]);

  // 卸载时清理全屏与方向锁定
  useEffect(() => {
    return () => {
      if (nativeFsEnteredRef.current || getNativeFullscreenEl()) {
        try {
          (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  useLayoutEffect(() => {
    setStatus('loading');
    setAutoHeight(null);
    const timer = window.setTimeout(() => {
      setStatus((prev) => (prev === 'loading' ? 'timeout' : prev));
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [reloadKey, url]);

  // 监听同源子游戏 postMessage（ssg:ready / ssg:resize / nr:toggle-fullscreen）
  useEffect(() => {
    if (!isLocalGame || typeof window === 'undefined') return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframeRef.current?.contentWindow) {
        return;
      }
      const data = e.data as { type?: string; height?: number } | null;
      if (!data?.type) return;
      if (data.type === 'ssg:ready') setStatus('loaded');
      if (isStockSim && data.type === 'ssg:resize' && typeof data.height === 'number' && data.height > 300) {
        const clamped = Math.min(3600, Math.ceil(data.height));
        setAutoHeight((prev) =>
          prev !== null && Math.abs(prev - clamped) <= 4 ? prev : clamped
        );
      }
      if (data.type === 'nr:toggle-fullscreen') {
        toggleFullscreen();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isLocalGame, isStockSim, toggleFullscreen]);

  // 向同源本地 stock-sim iframe 同步可视区偏移
  useEffect(() => {
    if (!isStockSim || typeof window === 'undefined') return;
    let raf = 0;
    let lastTop = -1;
    let lastVh = -1;

    const sendViewport = () => {
      raf = 0;
      const iframe = iframeRef.current;
      if (!iframe || !iframe.contentWindow) return;
      const rect = iframe.getBoundingClientRect();
      const header = document.querySelector('header');
      const navH = header ? header.getBoundingClientRect().height : 68;
      const safeTop = Math.ceil(navH + 12);
      const topOffset = Math.max(0, Math.round(safeTop - rect.top));
      const viewportHeight = window.innerHeight;
      if (Math.abs(topOffset - lastTop) <= 1 && Math.abs(viewportHeight - lastVh) <= 1) {
        return;
      }
      lastTop = topOffset;
      lastVh = viewportHeight;
      iframe.contentWindow.postMessage(
        { type: 'ssg:viewport', topOffset, viewportHeight },
        window.location.origin
      );
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(sendViewport);
    };

    sendViewport();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const timer = window.setTimeout(sendViewport, 200);

    return () => {
      window.clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [isStockSim, status, autoHeight, reloadKey]);

  const handleReload = () => {
    setReloadKey((k) => k + 1);
  };

  // 全屏态且屏幕仍为竖屏时启用 CSS 90° 强制横屏旋转，彻底解决 iOS / 竖屏锁定手机无法横屏
  const forceRotatedLandscape = isFullscreen && isPortraitVp && preferLandscape;

  return (
    <section className="space-y-4" data-embed-status={status}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.08] bg-white/92 px-4 py-3 shadow-[var(--shadow-card)] backdrop-blur-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[13px] font-medium text-[#1d1e26]">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                status === 'loaded'
                  ? 'bg-emerald-500'
                  : status === 'timeout'
                    ? 'bg-amber-500'
                    : 'bg-[#0f766e] animate-pulse'
              }`}
            />
            <span className="truncate">{title}</span>
            <span className="hidden text-[#585b68] sm:inline">· {url}</span>
          </div>
          {runtimeNote && (
            <p className="zh-copy mt-1 text-[12px] text-[#585b68]">{runtimeNote}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isLocalGame && (
            <button
              type="button"
              data-shell-fullscreen-btn="true"
              onClick={toggleFullscreen}
              className="btn-interactive inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#0071e3] px-4 text-[13px] font-medium text-white hover:bg-[#0077ed]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>横屏全屏畅玩</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleReload}
            className="btn-interactive inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#f5f5f2] px-3.5 text-[13px] font-medium text-[#1d1e26] hover:bg-black/[0.06]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>重新加载</span>
          </button>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="btn-interactive inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#1d1e26] px-4 text-[13px] font-medium text-white hover:bg-[#323442]"
          >
            <span>新窗口打开</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* 游戏舞台外壳：支持原生 Fullscreen 与原地沉浸覆层（含竖屏自动 90° 强制横屏） */}
      <div
        ref={shellRef}
        data-shell-fullscreen={isFullscreen ? 'true' : 'false'}
        data-shell-rotated={forceRotatedLandscape ? 'true' : 'false'}
        className={
          isFullscreen
            ? 'iframe-shell-immersive fixed inset-0 z-[9999] overflow-hidden bg-[#070d18]'
            : 'relative overflow-hidden rounded-[24px] border border-black/[0.08] bg-[#f7f7f4] shadow-[var(--shadow-spotlight)]'
        }
      >
        <div
          className={
            forceRotatedLandscape
              ? 'iframe-stage-rotated'
              : isFullscreen
                ? 'relative h-full w-full'
                : 'relative w-full'
          }
        >
          {status === 'loading' && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#090e19]/96 px-6 text-center text-white">
              <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
              <p className="text-[14px] font-medium text-white">正在加载站内体验…</p>
              <p className="max-w-sm text-[12px] text-slate-300">{loadingHint}</p>
            </div>
          )}

          {status === 'timeout' && (
            <div className="absolute inset-x-4 top-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-50/95 px-4 py-3 text-[13px] text-amber-900 shadow-sm backdrop-blur">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {isLocalGame
                    ? '游戏加载较慢，请稍候或点击重试。'
                    : '页面加载时间较长，可能被目标站点限制嵌入或当前网络受阻。'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleReload}
                  className="btn-interactive cursor-pointer rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-amber-900 shadow-xs hover:bg-amber-100"
                >
                  重试
                </button>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-interactive inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-amber-700"
                >
                  <span>新窗口打开</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}

          <iframe
            ref={iframeRef}
            key={url + reloadKey}
            src={url}
            title={title}
            onLoad={() => {
              if (!isStockSim) setStatus('loaded');
              notifyChildFsState(isFullscreen);
            }}
            scrolling={isStockSim && autoHeight !== null ? 'no' : undefined}
            style={
              isFullscreen
                ? { width: '100%', height: '100%' }
                : isStockSim && autoHeight !== null
                  ? { height: `${autoHeight}px` }
                  : undefined
            }
            className={`block w-full border-0 bg-[#07111e] ${
              isFullscreen
                ? 'h-full w-full'
                : isStockSim && autoHeight !== null
                  ? 'min-h-[680px]'
                  : heightClass
            }`}
            allow="autoplay; fullscreen"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
            referrerPolicy="strict-origin-when-cross-origin"
          />

          {/* 全屏沉浸态防误触极简控制胶囊（停靠顶部右上工具栏左侧安全空白区，主页/选歌/战斗全态零遮挡） */}
          {isFullscreen && (
            <div className="pointer-events-auto absolute top-2 right-[148px] z-30 flex items-center gap-1.5">
              <button
                type="button"
                data-shell-exit-fs="true"
                onClick={() => void exitFullscreen()}
                aria-label="退出全屏"
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-[#090e19]/75 px-2.5 text-[11px] font-medium text-slate-100 backdrop-blur-md transition hover:bg-[#090e19]/95"
              >
                <Minimize2 className="h-3 w-3" />
                <span>退出全屏</span>
              </button>
              {isPortraitVp && (
                <button
                  type="button"
                  data-shell-toggle-rotate="true"
                  onClick={() => setPreferLandscape((v) => !v)}
                  aria-label={preferLandscape ? '切回竖屏' : '强制横屏'}
                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-sky-300/30 bg-[#090e19]/75 px-2.5 text-[11px] font-medium text-sky-200 backdrop-blur-md transition hover:bg-[#090e19]/95"
                >
                  <RotateCw className="h-3 w-3" />
                  <span>{preferLandscape ? '竖屏' : '横屏'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
