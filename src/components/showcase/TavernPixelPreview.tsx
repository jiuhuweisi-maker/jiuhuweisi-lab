import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useEffect, useState } from 'react';

interface TavernPixelPreviewProps {
  playReveal: boolean;
  staticMode?: boolean;
}

const COLS = 8;
const ROWS = 5;
const PIXEL_CELLS = Array.from({ length: COLS * ROWS }, (_, idx) => {
  const row = Math.floor(idx / COLS);
  const col = idx % COLS;
  // 确定性对角错开延迟（0..320ms），保留像素酒馆氛围的暖暗过渡色
  const delayMs = Math.round(((col + row) / (COLS + ROWS - 2)) * 280 + ((idx * 19) % 45));
  const tone =
    (row + col) % 3 === 0 ? '#1b1826' : (row + col) % 3 === 1 ? '#241c24' : '#171a24';
  return { id: idx, delayMs, tone };
});

/**
 * Bistro's Tavern 真实像素风主页预览：
 * - 使用本地真实像素大图 `/images/covers/bistros-tavern-hero.webp`。
 * - 首次进入章节时播放一次 8×5 像素格点揭幕遮罩，播完即卸载覆盖层。
 */
export function TavernPixelPreview({
  playReveal,
  staticMode = false,
}: TavernPixelPreviewProps) {
  const reduced = useReducedMotionPref();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [maskDone, setMaskDone] = useState(false);

  const showMask = playReveal && !staticMode && !reduced && !maskDone;

  useEffect(() => {
    if (!showMask) return;
    const timer = window.setTimeout(() => setMaskDone(true), 760);
    return () => window.clearTimeout(timer);
  }, [showMask]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#191622]">
      <img
        src="/images/covers/bistros-tavern-hero.webp"
        srcSet="/images/covers/bistros-tavern-800.webp 800w, /images/covers/bistros-tavern-hero.webp 1600w"
        sizes="(max-width: 640px) 100vw, 960px"
        alt="Bistro's Tavern 像素风个人小酒馆主页"
        loading="eager"
        decoding="async"
        onLoad={() => setImgLoaded(true)}
        className={`h-full w-full object-cover object-center transition-opacity duration-300 ${
          imgLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {showMask && (
        <div
          aria-hidden="true"
          data-tavern-pixel-mask="active"
          className="pointer-events-none absolute inset-0 grid grid-cols-8 grid-rows-5"
        >
          {PIXEL_CELLS.map((cell) => (
            <span
              key={cell.id}
              className="showcase-pixel-cell block h-full w-full"
              style={{
                backgroundColor: cell.tone,
                animationDelay: `${cell.delayMs}ms`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
