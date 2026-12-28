import { useEffect, useRef, useState } from 'react';
import { useViewportActive } from '../../hooks/useViewportActive';
import { usePerfTier } from '../../hooks/usePerfTier';
import { loadPreviewStock } from './stockApi';
import type { StockData, VideoRatio } from './types';

export interface MiniStockReadout {
  name: string;
  code: string;
  date: string;
  close: number;
  currency: string;
  pct: number;
}

interface MiniStockPreviewProps {
  stockId?: string;
  compact?: boolean;
  /** 'reveal': 动态收益揭晓曲线（首屏焦点） | 'kline': K 线蜡烛图 + 成交量 + 扫描准星（作品卡片） */
  variant?: 'reveal' | 'kline';
  /** 展陈主卡富信息模式：启用双层光晕曲线、右侧 Y 轴刻度、基准徽章、区间极值与底部进度轴 */
  rich?: boolean;
  /** 受控暂停（供首屏播放微卡直接同步控制） */
  paused?: boolean;
  /** 受控画幅比例标签（供首屏比例微卡真实同步） */
  aspectLabel?: VideoRatio;
  /** 索引卡悬停时触发一次播放头加速扫过 */
  boostOnHover?: boolean;
  /** 节流回调（~4Hz）当前帧真实读数，避免每帧触发 React state 重渲染 */
  onReadout?: (info: MiniStockReadout) => void;
}

const UP_COLOR = '#fb617e';
const DOWN_COLOR = '#58d6ae';

/**
 * 视口感知的高性能迷你走势 Canvas：
 * - 直接读取 public/data/stocks/ 里的真实历史日线绘制，绝不使用假曲线。
 * - 实时根据当前帧 `curClose >= base` 计算红/绿涨跌色。
 * - 仅在视口可见、页面位于前台、且未暂停时运行 rAF；离屏或开启减少动效偏好时自动暂停。
 */
export function MiniStockPreview({
  stockId = '105.NVDA',
  compact = false,
  variant = 'reveal',
  rich = false,
  paused = false,
  aspectLabel,
  boostOnHover = false,
  onReadout,
}: MiniStockPreviewProps) {
  const { ref: containerRef, isActive, reduced } = useViewportActive<HTMLDivElement>(0.12);
  const perfTier = usePerfTier();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const elapsedRef = useRef(0);
  const lastReadoutRef = useRef(0);
  const boostUntilRef = useRef(0);
  const prevBoostPropRef = useRef(false);
  const onReadoutRef = useRef(onReadout);
  onReadoutRef.current = onReadout;
  const [stock, setStock] = useState<StockData | null>(null);

  useEffect(() => {
    if (boostOnHover && !prevBoostPropRef.current) {
      boostUntilRef.current = performance.now() + 1050;
    }
    prevBoostPropRef.current = boostOnHover;
  }, [boostOnHover]);

  useEffect(() => {
    let active = true;
    loadPreviewStock(stockId)
      .then((data) => {
        if (active) {
          elapsedRef.current = 0;
          lastReadoutRef.current = 0;
          setStock(data);
        }
      })
      .catch(() => {
        // 样本加载失败时保留深色背景
      });
    return () => {
      active = false;
    };
  }, [stockId]);

  const running = isActive && !paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stock || stock.rows.length < 2) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rows = variant === 'kline' ? stock.rows.slice(-90) : stock.rows.slice(-260);
    const closes = rows.map((r) => r[2]);
    const base = closes[0];

    const emitReadout = (idx: number, force = false) => {
      if (!onReadoutRef.current) return;
      const now = performance.now();
      if (!force && now - lastReadoutRef.current < 240) return;
      lastReadoutRef.current = now;
      const close = closes[idx];
      const pct = base > 0 ? ((close - base) / base) * 100 : 0;
      onReadoutRef.current({
        name: stock.name,
        code: stock.code,
        date: rows[idx][0],
        close,
        currency: stock.currency,
        pct,
      });
    };

    const drawReveal = (width: number, height: number, progress: number, forceEmit = false) => {
      const bg = ctx.createRadialGradient(
        width * 0.5,
        height * 0.34,
        16,
        width * 0.5,
        height * 0.5,
        height * 0.92
      );
      bg.addColorStop(0, rich ? '#182638' : '#162230');
      bg.addColorStop(0.56, '#0d1622');
      bg.addColorStop(1, '#070c13');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const min = Math.min(...closes);
      const max = Math.max(...closes);
      const useRich = rich && !compact;
      const isNarrow = width < 380;
      const padLeft = compact ? 18 : useRich ? 24 : 26;
      const padRight = compact ? 18 : useRich && !isNarrow ? 62 : 24;
      const padTop = compact ? 42 : useRich ? 72 : 62;
      const padBottom = compact ? 24 : useRich ? 42 : 34;
      const plotW = Math.max(1, width - padLeft - padRight);
      const plotH = Math.max(1, height - padTop - padBottom);
      const padRange = Math.max((max - min) * 0.16, 0.01);
      const yMin = min - padRange;
      const yMax = max + padRange;

      const xFor = (i: number) => padLeft + (i / (closes.length - 1)) * plotW;
      const yFor = (v: number) => padTop + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

      const maxIdx = Math.max(
        1,
        Math.min(closes.length - 1, Math.floor((closes.length - 1) * progress))
      );
      const curClose = closes[maxIdx];
      const curIsUp = curClose >= base;
      const stroke = curIsUp ? UP_COLOR : DOWN_COLOR;
      const priceDecimals = stock.precision > 2 ? 2 : stock.precision;
      const diff = curClose - base;
      const diffText = `${diff >= 0 ? '+' : ''}${diff.toFixed(priceDecimals)}`;

      // Subtle grid lines
      ctx.strokeStyle = useRich ? 'rgba(148,175,204,0.13)' : 'rgba(140,166,186,0.12)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= (useRich ? 2 : 3); g += 1) {
        const y = padTop + (plotH * g) / (useRich ? 2 : 3);
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        // Rich mode: 右侧 Y 轴真实价格刻度（3 档）
        if (useRich && !isNarrow) {
          const val = yMax - ((yMax - yMin) * g) / 2;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#7d92a8';
          ctx.font = '500 10.5px "SF Pro Text","Segoe UI",sans-serif';
          ctx.fillText(val.toFixed(val >= 100 ? 0 : 1), padLeft + plotW + 10, y);
        }
      }

      // Entry baseline
      const baseY = yFor(base);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(241,201,110,0.48)';
      ctx.beginPath();
      ctx.moveTo(padLeft, baseY);
      ctx.lineTo(padLeft + plotW, baseY);
      ctx.stroke();
      ctx.restore();

      // Rich mode: 买入基准线微徽章
      if (useRich) {
        const baseLabel = `基准 ${base.toFixed(base >= 100 ? 0 : 1)}`;
        ctx.font = '600 10px "SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif';
        const tw = ctx.measureText(baseLabel).width;
        const bx = padLeft + 4;
        const by = Math.max(padTop + 2, Math.min(padTop + plotH - 20, baseY - 19));
        ctx.fillStyle = 'rgba(241,201,110,0.16)';
        ctx.beginPath();
        ctx.roundRect(bx, by, tw + 12, 16, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(241,201,110,0.42)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f5d98a';
        ctx.fillText(baseLabel, bx + 6, by + 8.5);
      }

      // Gradient fill matching current direction
      const grad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
      grad.addColorStop(
        0,
        curIsUp
          ? useRich
            ? 'rgba(251,97,126,0.28)'
            : 'rgba(251,97,126,0.22)'
          : useRich
            ? 'rgba(88,214,174,0.28)'
            : 'rgba(88,214,174,0.22)'
      );
      grad.addColorStop(1, 'rgba(8,13,20,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(xFor(0), padTop + plotH);
      for (let i = 0; i <= maxIdx; i += 1) ctx.lineTo(xFor(i), yFor(closes[i]));
      ctx.lineTo(xFor(maxIdx), padTop + plotH);
      ctx.closePath();
      ctx.fill();

      // Rich mode: 柔和外光晕曲线（增强视觉焦点）
      if (useRich) {
        ctx.save();
        ctx.strokeStyle = curIsUp ? 'rgba(251,97,126,0.18)' : 'rgba(88,214,174,0.18)';
        ctx.lineWidth = 6;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(xFor(0), yFor(closes[0]));
        for (let i = 1; i <= maxIdx; i += 1) ctx.lineTo(xFor(i), yFor(closes[i]));
        ctx.stroke();
        ctx.restore();
      }

      // Main line
      ctx.strokeStyle = stroke;
      ctx.lineWidth = compact ? 1.8 : useRich ? 2.4 : 2.3;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xFor(0), yFor(closes[0]));
      for (let i = 1; i <= maxIdx; i += 1) ctx.lineTo(xFor(i), yFor(closes[i]));
      ctx.stroke();

      // Rich mode: 可视区间极值标注（高/低），防越界与重叠
      if (useRich && progress > 0.18) {
        let hiIdx = 0;
        let loIdx = 0;
        for (let i = 1; i <= maxIdx; i += 1) {
          if (closes[i] > closes[hiIdx]) hiIdx = i;
          if (closes[i] < closes[loIdx]) loIdx = i;
        }
        const hiY = yFor(closes[hiIdx]);
        const loY = yFor(closes[loIdx]);
        if (Math.abs(loY - hiY) > 26) {
          const drawExtreme = (idx: number, prefix: string, isHigh: boolean) => {
            const ex = xFor(idx);
            const ey = yFor(closes[idx]);
            const label = `${prefix} ${closes[idx].toFixed(closes[idx] >= 100 ? 0 : 1)}`;
            ctx.fillStyle = '#edf3fa';
            ctx.beginPath();
            ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = '500 10px "SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif';
            const lw = ctx.measureText(label).width;
            const lx = Math.max(padLeft + 2, Math.min(padLeft + plotW - lw - 10, ex - lw / 2 - 5));
            const ly = isHigh
              ? Math.max(padTop - 16, ey - 22)
              : Math.min(padTop + plotH - 14, ey + 6);
            ctx.fillStyle = 'rgba(13,22,34,0.78)';
            ctx.beginPath();
            ctx.roundRect(lx, ly, lw + 10, 15, 6);
            ctx.fill();
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = isHigh ? '#f8a6b6' : '#8ce3c8';
            ctx.fillText(label, lx + 5, ly + 8);
          };
          drawExtreme(hiIdx, '高', true);
          drawExtreme(loIdx, '低', false);
        }
      }

      // Head dot
      const hx = xFor(maxIdx);
      const hy = yFor(curClose);
      const isBoosting = performance.now() < boostUntilRef.current;
      if (isBoosting) {
        ctx.save();
        ctx.strokeStyle = curIsUp ? 'rgba(251,97,126,0.42)' : 'rgba(88,214,174,0.42)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hx, padTop);
        ctx.lineTo(hx, padTop + plotH);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = curIsUp ? 'rgba(251,97,126,0.28)' : 'rgba(88,214,174,0.28)';
      ctx.beginPath();
      ctx.arc(hx, hy, (compact ? 7 : 10) + (isBoosting ? 3 : 0), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.arc(hx, hy, compact ? 3 : 4, 0, Math.PI * 2);
      ctx.fill();

      // Header readout
      const pct = base > 0 ? ((curClose - base) / base) * 100 : 0;
      const pctText = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;

      ctx.textBaseline = 'middle';
      if (useRich) {
        // 左上：股票名 + 圆角代码徽章
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2f6fb';
        ctx.font = '600 16px "SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(stock.name, padLeft, 26);
        const nameW = ctx.measureText(stock.name).width;

        ctx.font = '600 10.5px "SF Pro Text","Segoe UI",sans-serif';
        const codeW = ctx.measureText(stock.code).width;
        const badgeX = padLeft + nameW + 8;
        ctx.fillStyle = 'rgba(148,175,204,0.16)';
        ctx.beginPath();
        ctx.roundRect(badgeX, 17, codeW + 12, 18, 6);
        ctx.fill();
        ctx.fillStyle = '#b9cadd';
        ctx.fillText(stock.code, badgeX + 6, 26.5);

        // 左下第二行：实时价格 + 日期 + 可选画幅
        ctx.fillStyle = '#8fa4b8';
        ctx.font = '500 11.5px "SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif';
        const aspectTag = aspectLabel ? `  ·  画幅 ${aspectLabel}` : '';
        ctx.fillText(
          `${stock.currency} ${curClose.toFixed(priceDecimals)}  ·  ${rows[maxIdx][0]}${aspectTag}`,
          padLeft,
          47
        );

        // 右上：大号涨跌幅 + 涨跌额
        ctx.textAlign = 'right';
        ctx.fillStyle = stroke;
        ctx.font = '700 22px "SF Pro Display","Segoe UI",sans-serif';
        ctx.fillText(pctText, width - 24, 27);

        ctx.fillStyle = curIsUp ? 'rgba(251,97,126,0.82)' : 'rgba(88,214,174,0.82)';
        ctx.font = '500 11px "SF Pro Text","Segoe UI",sans-serif';
        ctx.fillText(diffText, width - 24, 47);

        // 底部时间轴与进度条
        const dateY = height - 18;
        ctx.font = '500 10.5px "SF Pro Text","Segoe UI",sans-serif';
        ctx.fillStyle = '#7d92a8';
        ctx.textAlign = 'left';
        ctx.fillText(rows[0][0], padLeft, dateY);
        if (!isNarrow) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#a8bdd2';
          ctx.fillText(rows[maxIdx][0], padLeft + plotW * 0.5, dateY);
        }
        ctx.textAlign = 'right';
        ctx.fillStyle = '#7d92a8';
        ctx.fillText(rows[rows.length - 1][0], padLeft + plotW, dateY);

        // 底部 2px 进度细轨
        ctx.fillStyle = 'rgba(148,175,204,0.16)';
        ctx.fillRect(0, height - 2, width, 2);
        ctx.fillStyle = stroke;
        ctx.fillRect(0, height - 2, width * (maxIdx / Math.max(1, closes.length - 1)), 2);
      } else {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#edf3fa';
        ctx.font = `600 ${compact ? 12 : 14}px "SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif`;
        ctx.fillText(`${stock.name} · ${stock.code}`, padLeft, compact ? 20 : 26);

        ctx.textAlign = 'right';
        ctx.fillStyle = stroke;
        ctx.font = `700 ${compact ? 13 : 16}px "SF Pro Display","Segoe UI",sans-serif`;
        ctx.fillText(pctText, width - padRight, compact ? 20 : 26);

        if (!compact) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#8fa4b8';
          ctx.font = '500 11px "SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif';
          const aspectTag = aspectLabel ? `  ·  画幅 ${aspectLabel}` : '';
          ctx.fillText(
            `${stock.currency} ${curClose.toFixed(priceDecimals)}  ·  ${rows[maxIdx][0]}${aspectTag}`,
            padLeft,
            44
          );
        } else {
          ctx.textAlign = 'right';
          ctx.fillStyle = 'rgba(143,164,184,0.72)';
          ctx.font = '500 9.5px "HarmonyOS Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
          ctx.fillText('内置真实样本 · 示意回放', width - padRight, height - 10);
        }
      }

      emitReadout(maxIdx, forceEmit);
    };

    const drawKline = (width: number, height: number, scanRatio: number) => {
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, rich ? '#121d2b' : '#101924');
      bg.addColorStop(1, '#080e16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const useRich = rich && !compact;
      const isNarrow = width < 400;
      const padX = useRich ? 22 : 16;
      const padTop = useRich ? 56 : 36;
      const volHeight = Math.max(22, height * 0.19);
      const padBottom = useRich ? 30 : 10;
      const plotW = Math.max(1, width - padX * 2);
      const plotH = Math.max(1, height - padTop - volHeight - padBottom - 8);
      const volTop = padTop + plotH + 8;

      const highs = rows.map((r) => r[3]);
      const lows = rows.map((r) => r[4]);
      const maxVol = Math.max(1, ...rows.map((r) => r[5]));
      const hi = Math.max(...highs);
      const lo = Math.min(...lows);
      const margin = Math.max((hi - lo) * 0.08, 0.01);
      const yMin = lo - margin;
      const yMax = hi + margin;

      const yFor = (v: number) => padTop + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
      const step = plotW / rows.length;
      const bodyW = Math.max(1.5, Math.min(4.8, step * 0.62));

      ctx.strokeStyle = 'rgba(140,166,186,0.11)';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 2; g += 1) {
        const y = padTop + (plotH * g) / 2;
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(width - padX, y);
        ctx.stroke();
      }

      const activeIdx = Math.max(
        0,
        Math.min(rows.length - 1, Math.floor(scanRatio * (rows.length - 1)))
      );

      for (let i = 0; i < rows.length; i += 1) {
        const [, open, close, high, low, volume] = rows[i];
        const isUp = close >= open;
        const barColor = isUp ? UP_COLOR : DOWN_COLOR;
        const cx = padX + (i + 0.5) * step;

        ctx.globalAlpha = i === activeIdx ? 1 : i < activeIdx ? 0.84 : 0.34;

        ctx.strokeStyle = barColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, yFor(high));
        ctx.lineTo(cx, yFor(low));
        ctx.stroke();

        const yOpen = yFor(open);
        const yClose = yFor(close);
        ctx.fillStyle = barColor;
        ctx.fillRect(
          cx - bodyW / 2,
          Math.min(yOpen, yClose),
          bodyW,
          Math.max(1.5, Math.abs(yClose - yOpen))
        );

        const vH = (volume / maxVol) * volHeight;
        ctx.globalAlpha = i === activeIdx ? 0.78 : i < activeIdx ? 0.38 : 0.14;
        ctx.fillRect(cx - bodyW / 2, volTop + volHeight - vH, bodyW, Math.max(1, vH));
      }
      ctx.globalAlpha = 1;

      const ax = padX + (activeIdx + 0.5) * step;
      const ay = yFor(rows[activeIdx][2]);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(237,243,250,0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ax, padTop);
      ctx.lineTo(ax, volTop + volHeight);
      ctx.stroke();
      ctx.restore();

      const curRow = rows[activeIdx];
      const curUp = curRow[2] >= curRow[1];
      ctx.fillStyle = curUp ? UP_COLOR : DOWN_COLOR;
      ctx.beginPath();
      ctx.arc(ax, ay, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#edf3fa';
      if (useRich) {
        ctx.font = '600 15px "SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(`K 线复盘 · ${stock.name}`, padX, 24);
        ctx.fillStyle = '#8fa4b8';
        ctx.font = '500 11px "SF Pro Text","Segoe UI",sans-serif';
        ctx.fillText(
          isNarrow
            ? `C ${curRow[2].toFixed(1)} · ${curRow[0]}`
            : `O ${curRow[1].toFixed(1)}   H ${curRow[3].toFixed(1)}   L ${curRow[4].toFixed(1)}   C ${curRow[2].toFixed(1)}`,
          padX,
          42
        );

        ctx.textAlign = 'right';
        ctx.fillStyle = curUp ? UP_COLOR : DOWN_COLOR;
        ctx.font = '700 15px "SF Pro Display","Segoe UI",sans-serif';
        ctx.fillText(curRow[0], width - padX, 24);

        // 底部起止日期与进度细轨
        ctx.font = '500 10.5px "SF Pro Text","Segoe UI",sans-serif';
        ctx.fillStyle = '#7d92a8';
        ctx.textAlign = 'left';
        ctx.fillText(rows[0][0], padX, height - 15);
        ctx.textAlign = 'right';
        ctx.fillText(rows[rows.length - 1][0], width - padX, height - 15);
        ctx.fillStyle = 'rgba(148,175,204,0.16)';
        ctx.fillRect(0, height - 2, width, 2);
        ctx.fillStyle = curUp ? UP_COLOR : DOWN_COLOR;
        ctx.fillRect(0, height - 2, width * (activeIdx / Math.max(1, rows.length - 1)), 2);
      } else {
        ctx.font = '600 12px "SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText(`K 线复盘 · ${stock.name}`, padX, 18);

        ctx.textAlign = 'right';
        ctx.fillStyle = curUp ? UP_COLOR : DOWN_COLOR;
        ctx.font = '600 12px "SF Pro Display","Segoe UI",sans-serif';
        ctx.fillText(
          `${curRow[2].toFixed(stock.precision > 2 ? 2 : 0)} · ${curRow[0].slice(5)}`,
          width - padX,
          18
        );
      }
    };

    const maxDpr = perfTier >= 1 ? 1.25 : 2;
    const minFrameGapMs = perfTier >= 2 ? 66 : perfTier === 1 ? 42 : 0;

    const syncSize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return false;
      sizeRef.current = { w: width, h: height };
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const pw = Math.round(width * dpr);
      const ph = Math.round(height * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };

    const drawFrame = (progress: number, forceEmit = false) => {
      let { w: width, h: height } = sizeRef.current;
      if (!width || !height) {
        if (!syncSize()) return;
        width = sizeRef.current.w;
        height = sizeRef.current.h;
      }
      if (variant === 'kline') {
        drawKline(width, height, progress);
      } else {
        drawReveal(width, height, progress, forceEmit);
      }
    };

    const cycleMs = variant === 'kline' ? 6800 : 5800;
    const drawMs = variant === 'kline' ? 6800 : 3800;

    const currentProgress = () => {
      if (reduced) return variant === 'kline' ? 0.78 : 1;
      const cycle = elapsedRef.current % cycleMs;
      if (variant === 'kline') {
        return 0.12 + (cycle / drawMs) * 0.84;
      }
      const raw = Math.min(1, cycle / drawMs);
      const eased = 1 - (1 - raw) ** 2.2;
      return 0.08 + eased * 0.92;
    };

    syncSize();
    drawFrame(currentProgress(), true);

    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        if (syncSize()) drawFrame(currentProgress());
      });
    });
    ro.observe(canvas);

    if (!running) {
      return () => {
        cancelAnimationFrame(resizeRaf);
        ro.disconnect();
      };
    }

    let raf = 0;
    let lastNow = performance.now();
    let lastPaint = lastNow;
    const tick = (now: number) => {
      const dt = Math.min(64, Math.max(0, now - lastNow));
      const speedMult = now < boostUntilRef.current ? 3.4 : 1;
      elapsedRef.current += dt * speedMult;
      lastNow = now;
      if (minFrameGapMs === 0 || now - lastPaint >= minFrameGapMs) {
        lastPaint = now;
        drawFrame(currentProgress());
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [stock, compact, variant, rich, running, reduced, aspectLabel, perfTier]);

  return (
    <div
      ref={containerRef}
      data-anim-active={running ? 'true' : 'false'}
      className="relative h-full w-full overflow-hidden bg-[#0b121c]"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label={
          stock
            ? `${stock.name} ${variant === 'kline' ? 'K 线复盘预览' : '真实历史走势预览'}`
            : '股票走势预览'
        }
      />
    </div>
  );
}
