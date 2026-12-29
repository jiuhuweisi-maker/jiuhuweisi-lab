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
  webkitCurrentFullScreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

function getNativeFullscreenEl(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDoc;
  return (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.webkitCurrentFullScreenElement ||
    null
  );
}

function readViewportSize() {
  if (typeof window === 'undefined') return { w: 1280, h: 720, top: 0, left: 0 };
  const vv = window.visualViewport;
  const w = Math.round(vv?.width ?? window.innerWidth);
  const h = Math.round(vv?.height ?? window.innerHeight);
  const top = Math.round(vv?.offsetTop ?? 0);
  const left = Math.round(vv?.offsetLeft ?? 0);
  return { w: Math.max(1, w), h: Math.max(1, h), top, left };
}

/**
 * 通用 iframe 站内嵌入壳层（完整兼容 Android Chrome / macOS & iPadOS Safari / iPhone Safari）：
 * - 点击「全屏畅玩」时，在同步用户手势栈内优先直接触发原生 Fullscreen API（兼容标准与 webkitRequestFullscreen），
 *   绝不在调用前提前改 DOM 或走异步 postMessage 破坏 Safari 手势链。
 * - 原生全屏生效后自动尝试 screen.orientation.lock('landscape')。
 * - 在不支持 Element Fullscreen API 的环境（典型如 iPhone Safari / 微信内置浏览器），
 *   自动降级为当前页沉浸式全屏覆层（使用 visualViewport 精确像素尺寸 + 隐藏导航栏，绝不跳新页），
 *   并在竖屏时提供一键「横屏旋转 / 竖屏」切换，避免 iOS Safari 强旋 iframe 导致触控或渲染异常。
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
  const [nativeFsActive, setNativeFsActive] = useState(false);
  const [immersiveActive, setImmersiveActive] = useState(false);
  const [rotateLandscape, setRotateLandscape] = useState(false);
  const [vp, setVp] = useState(readViewportSize);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isStockSim = url.includes('stock-sim-game');
  const isLocalGame = url.startsWith('/');
  const isFullscreen = nativeFsActive || immersiveActive;
  const isPortraitVp = vp.h > vp.w;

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

  const tryLockLandscape = useCallback(async () => {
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
      // iOS / 桌面等不支持锁横屏时静默忽略
    }
  }, []);

  const unlockLandscape = useCallback(() => {
    try {
      (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
    } catch {
      // Ignore
    }
  }, []);

  const activateImmersiveFallback = useCallback(() => {
    setImmersiveActive(true);
    setRotateLandscape(false);
    setVp(readViewportSize());
    try {
      window.scrollTo(0, 1);
    } catch {
      // Ignore
    }
    notifyChildFsState(true);
  }, [notifyChildFsState]);

  const exitFullscreen = useCallback(async () => {
    setImmersiveActive(false);
    setRotateLandscape(false);
    unlockLandscape();
    try {
      const doc = document as FullscreenDoc;
      if (doc.fullscreenElement && doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (
        (doc.webkitFullscreenElement || doc.webkitCurrentFullScreenElement) &&
        doc.webkitExitFullscreen
      ) {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore exit failure
    }
    setNativeFsActive(Boolean(getNativeFullscreenEl()));
    notifyChildFsState(false);
  }, [notifyChildFsState, unlockLandscape]);

  const enterFullscreen = useCallback(() => {
    const shellEl = shellRef.current as FullscreenEl | null;
    const iframeEl = iframeRef.current as FullscreenEl | null;

    // 1. 严格在同步用户点击手势栈内优先尝试原生 Fullscreen API（兼容 Safari / Chrome / Firefox）
    // 优先对壳容器全屏，其次对 iframe 全屏；绝不在调用前先做重排/状态切换干扰 WebKit 手势判定
    const tryNative = (el: FullscreenEl | null): 'promise' | 'webkit' | 'none' => {
      if (!el) return 'none';
      if (typeof el.requestFullscreen === 'function') {
        try {
          const ret = el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
          if (ret && typeof ret.then === 'function') {
            ret
              .then(() => {
                setNativeFsActive(true);
                setImmersiveActive(false);
                void tryLockLandscape();
                notifyChildFsState(true);
              })
              .catch(() => {
                // 部分浏览器不接受 navigationUI 参数，重试无参版本，再失败则平滑切入原地沉浸全屏
                try {
                  const retry = el.requestFullscreen();
                  if (retry && typeof retry.then === 'function') {
                    retry
                      .then(() => {
                        setNativeFsActive(true);
                        setImmersiveActive(false);
                        void tryLockLandscape();
                        notifyChildFsState(true);
                      })
                      .catch(() => activateImmersiveFallback());
                  } else {
                    activateImmersiveFallback();
                  }
                } catch {
                  activateImmersiveFallback();
                }
              });
            return 'promise';
          }
          return 'webkit';
        } catch {
          try {
            const retry = el.requestFullscreen();
            if (retry && typeof retry.then === 'function') {
              retry
                .then(() => {
                  setNativeFsActive(true);
                  setImmersiveActive(false);
                  void tryLockLandscape();
                  notifyChildFsState(true);
                })
                .catch(() => activateImmersiveFallback());
              return 'promise';
            }
          } catch {
            // Fall through to webkitRequestFullscreen
          }
        }
      }
      if (typeof el.webkitRequestFullscreen === 'function') {
        try {
          el.webkitRequestFullscreen();
          return 'webkit';
        } catch {
          return 'none';
        }
      }
      return 'none';
    };

    const shellRes = tryNative(shellEl);
    if (shellRes === 'promise') return;
    if (shellRes === 'webkit') {
      // Safari 的 webkitRequestFullscreen 为 void 异步生效，短暂检查若未进入原生全屏则平滑降级沉浸全屏
      window.setTimeout(() => {
        if (getNativeFullscreenEl()) {
          setNativeFsActive(true);
          void tryLockLandscape();
          notifyChildFsState(true);
        } else {
          activateImmersiveFallback();
        }
      }, 220);
      return;
    }

    const iframeRes = tryNative(iframeEl);
    if (iframeRes === 'promise') return;
    if (iframeRes === 'webkit') {
      window.setTimeout(() => {
        if (getNativeFullscreenEl()) {
          setNativeFsActive(true);
          void tryLockLandscape();
          notifyChildFsState(true);
        } else {
          activateImmersiveFallback();
        }
      }, 220);
      return;
    }

    // 2. iPhone Safari / 微信等确实不支持原生 Element Fullscreen API 时，原地沉浸全屏（绝不跳新标签页）
    activateImmersiveFallback();
  }, [activateImmersiveFallback, notifyChildFsState, tryLockLandscape]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen]);

  // 为 iframe 补齐 webkitallowfullscreen 属性，兼容各代苹果 WebKit
  useEffect(() => {
    const el = iframeRef.current;
    if (!el) return;
    el.setAttribute('webkitallowfullscreen', 'true');
    el.setAttribute('mozallowfullscreen', 'true');
  }, [reloadKey, url]);

  // 实时追踪 visualViewport 精确像素尺寸（iOS Safari 地址栏伸缩/转屏时零错位）
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncVp = () => {
      const next = readViewportSize();
      setVp(next);
      // 一旦用户真实横持手机，自动取消手动 90° 旋转，改用 100% 原生横屏铺满
      if (next.w >= next.h) setRotateLandscape(false);
    };
    syncVp();
    window.addEventListener('resize', syncVp);
    window.addEventListener('orientationchange', syncVp);
    window.visualViewport?.addEventListener('resize', syncVp);
    window.visualViewport?.addEventListener('scroll', syncVp);
    return () => {
      window.removeEventListener('resize', syncVp);
      window.removeEventListener('orientationchange', syncVp);
      window.visualViewport?.removeEventListener('resize', syncVp);
      window.visualViewport?.removeEventListener('scroll', syncVp);
    };
  }, []);

  // 监听原生全屏进出事件（兼容标准与 Safari webkitfullscreenchange）
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => {
      const active = Boolean(getNativeFullscreenEl());
      setNativeFsActive(active);
      if (active) {
        setImmersiveActive(false);
        setRotateLandscape(false);
        void tryLockLandscape();
      } else {
        unlockLandscape();
      }
      setVp(readViewportSize());
      notifyChildFsState(active || immersiveActive);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, [immersiveActive, notifyChildFsState, tryLockLandscape, unlockLandscape]);

  // 沉浸全屏期间给 html 挂标记（隐藏外层导航栏避免 iOS z-index 抢层）并锁定滚动
  useEffect(() => {
    if (!immersiveActive) return;
    const root = document.documentElement;
    const prevOverflow = document.body.style.overflow;
    root.classList.add('nr-immersive-open');
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void exitFullscreen();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      root.classList.remove('nr-immersive-open');
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [exitFullscreen, immersiveActive]);

  // 卸载时清理方向锁定与 html 类
  useEffect(() => {
    return () => {
      document.documentElement.classList.remove('nr-immersive-open');
      if (getNativeFullscreenEl()) unlockLandscape();
    };
  }, [unlockLandscape]);

  useLayoutEffect(() => {
    setStatus('loading');
    setAutoHeight(null);
    const timer = window.setTimeout(() => {
      setStatus((prev) => (prev === 'loading' ? 'timeout' : prev));
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [reloadKey, url]);

  // 监听同源子游戏 postMessage（ssg:ready / ssg:resize / nr:enter-immersive / nr:exit-immersive / nr:toggle-fullscreen）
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
      if (data.type === 'nr:enter-immersive') {
        activateImmersiveFallback();
      } else if (data.type === 'nr:exit-immersive') {
        void exitFullscreen();
      } else if (data.type === 'nr:toggle-fullscreen') {
        toggleFullscreen();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activateImmersiveFallback, exitFullscreen, isLocalGame, isStockSim, toggleFullscreen]);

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

  // 仅当在沉浸覆层且竖屏状态下，用户手动开启「旋转横屏」时启用精确像素 90° 旋转
  const forceRotatedLandscape = immersiveActive && isPortraitVp && rotateLandscape;

  // 精确像素样式：解决 iOS Safari 100dvh 跳变与滚动后 visualViewport 偏移
  const shellStyle: React.CSSProperties | undefined = immersiveActive
    ? {
        position: 'fixed',
        top: `${vp.top}px`,
        left: `${vp.left}px`,
        width: `${vp.w}px`,
        height: `${vp.h}px`,
        zIndex: 9999,
      }
    : undefined;

  const stageStyle: React.CSSProperties | undefined = forceRotatedLandscape
    ? {
        position: 'absolute',
        top: 0,
        left: 0,
        width: `${vp.h}px`,
        height: `${vp.w}px`,
        transformOrigin: 'top left',
        transform: `translate3d(${vp.w}px, 0, 0) rotate(90deg)`,
      }
    : isFullscreen
      ? { width: '100%', height: '100%' }
      : undefined;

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
              <span>全屏畅玩</span>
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

      {/* 游戏舞台外壳：原生全屏直接全屏此元素；iPhone Safari 自动降级为精确像素沉浸覆层 */}
      <div
        ref={shellRef}
        data-shell-fullscreen={isFullscreen ? 'true' : 'false'}
        data-shell-mode={nativeFsActive ? 'native' : immersiveActive ? 'immersive' : 'inline'}
        data-shell-rotated={forceRotatedLandscape ? 'true' : 'false'}
        style={shellStyle}
        className={
          isFullscreen
            ? 'iframe-shell-immersive overflow-hidden bg-[#070d18]'
            : 'relative overflow-hidden rounded-[24px] border border-black/[0.08] bg-[#f7f7f4] shadow-[var(--shadow-spotlight)]'
        }
      >
        <div
          style={stageStyle}
          className={isFullscreen ? 'relative h-full w-full' : 'relative w-full'}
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
            allow="autoplay; fullscreen; screen-wake-lock"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
            referrerPolicy="strict-origin-when-cross-origin"
          />

          {/* 沉浸全屏覆层下的极简控制胶囊：竖屏停靠游戏顶栏下方右侧空白区（top-[54px] right-3），横屏停靠顶部工具栏左侧空白区 */}
          {immersiveActive && (
            <div
              className={`pointer-events-auto absolute z-30 flex items-center gap-1.5 ${
                isPortraitVp && !forceRotatedLandscape
                  ? 'top-[54px] right-3'
                  : 'top-2 right-[156px]'
              }`}
            >
              <button
                type="button"
                data-shell-exit-fs="true"
                onClick={() => void exitFullscreen()}
                aria-label="退出全屏"
                className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-[#090e19]/78 px-2.5 text-[11px] font-medium text-slate-100 backdrop-blur-md transition hover:bg-[#090e19]/95"
              >
                <Minimize2 className="h-3 w-3" />
                <span>退出全屏</span>
              </button>
              {isPortraitVp && (
                <button
                  type="button"
                  data-shell-toggle-rotate="true"
                  onClick={() => setRotateLandscape((v) => !v)}
                  aria-label={rotateLandscape ? '切回竖屏' : '旋转横屏'}
                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-sky-300/30 bg-[#090e19]/78 px-2.5 text-[11px] font-medium text-sky-200 backdrop-blur-md transition hover:bg-[#090e19]/95"
                >
                  <RotateCw className="h-3 w-3" />
                  <span>{rotateLandscape ? '竖屏' : '横屏'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
