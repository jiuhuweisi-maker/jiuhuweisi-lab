import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ExternalLink, RefreshCw, AlertCircle, Loader2, Maximize2 } from 'lucide-react';

interface IframeExperienceShellProps {
  title: string;
  url: string;
  runtimeNote?: string;
  heightClass?: string;
  loadingHint?: string;
}

/**
 * 通用 iframe 站内嵌入壳层：
 * - 妥善处理加载中、超时/失败降级提示、重新加载与新窗口打开。
 * - 对于同源本地小游戏（url 以 '/' 开头），接收 `ssg:resize` 消息自动撑开高度，
 *   消除尴尬的双滚动条，实现无缝单滚动条体验。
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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isStockSim = url.includes('stock-sim-game');

  useLayoutEffect(() => {
    setStatus('loading');
    setAutoHeight(null);
    const timer = window.setTimeout(() => {
      setStatus((prev) => (prev === 'loading' ? 'timeout' : prev));
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [reloadKey, url]);

  useLayoutEffect(() => {
    if (!isStockSim || typeof window === 'undefined') return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframeRef.current?.contentWindow) return;
      const data = e.data as { type?: string; height?: number } | null;
      if (data?.type === 'ssg:ready') setStatus('loaded');
      if (data?.type === 'ssg:resize' && typeof data.height === 'number' && data.height > 300) {
        const clamped = Math.min(3600, Math.ceil(data.height));
        setAutoHeight((prev) =>
          prev !== null && Math.abs(prev - clamped) <= 4 ? prev : clamped
        );
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isStockSim]);

  // 向同源本地 iframe 同步父窗口滚动后的可视区顶部偏移，确保内部悬浮新闻卡始终停在屏幕右上角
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

  const handleFullscreen = async () => {
    const el = iframeRef.current as
      | (HTMLIFrameElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    try {
      if (el?.requestFullscreen) {
        await el.requestFullscreen();
        return;
      }
      if (el?.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Fallback below when browser blocks embedded fullscreen
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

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
          {url.startsWith('/') && (
            <button
              type="button"
              onClick={handleFullscreen}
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

      <div className="relative overflow-hidden rounded-[24px] border border-black/[0.08] bg-[#f7f7f4] shadow-[var(--shadow-spotlight)]">
        {status === 'loading' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#f7f7f4]/96 px-6 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#0f766e]" />
            <p className="text-[14px] font-medium text-[#1d1e26]">正在加载站内体验…</p>
            <p className="max-w-sm text-[12px] text-[#585b68]">{loadingHint}</p>
          </div>
        )}

        {status === 'timeout' && (
          <div className="absolute inset-x-4 top-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-50/95 px-4 py-3 text-[13px] text-amber-900 shadow-sm backdrop-blur">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>{url.startsWith('/') ? '游戏尚未启动，请检查网络或重试。' : '页面加载时间较长，可能被目标站点限制嵌入或当前网络受阻。'}</span>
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
          onLoad={isStockSim ? undefined : () => setStatus('loaded')}
          scrolling={isStockSim && autoHeight !== null ? 'no' : undefined}
          style={
            isStockSim && autoHeight !== null
              ? { height: `${autoHeight}px` }
              : undefined
          }
          className={`block w-full border-0 bg-[#07111e] ${
            isStockSim && autoHeight !== null ? 'min-h-[680px]' : heightClass
          }`}
          allow="autoplay; fullscreen"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </section>
  );
}
