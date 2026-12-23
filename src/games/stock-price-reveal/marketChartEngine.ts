import { formatPrice, priceBasis, type MarketChartMode, type StockData, type StockRow } from './types';

export interface PlotBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
  volumeTop: number;
  volumeBottom: number;
}

interface BucketGroup {
  index: number;
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number;
}

export function getPlotBox(width: number, height: number): PlotBox {
  const left = width < 480 ? 62 : 82;
  const right = Math.max(left + 1, width - 18);
  const top = 22;
  const bottom = Math.max(top + 1, height * 0.72);
  return { left, right, top, bottom, volumeTop: bottom + 14, volumeBottom: height - 28 };
}

function bucketRows(rows: StockRow[], size: number): BucketGroup[] {
  const groups: BucketGroup[] = [];
  for (let start = 0; start < rows.length; start += size) {
    const group = rows.slice(start, start + size);
    groups.push({
      index: start + group.length - 1,
      open: group[0][1],
      close: group[group.length - 1][2],
      high: Math.max(...group.map((r) => r[3])),
      low: Math.min(...group.map((r) => r[4])),
      volume: group.reduce((sum, r) => sum + r[5], 0),
    });
  }
  return groups;
}

export function drawMarketPlot(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: {
    rows: StockRow[];
    stock: StockData;
    cursor: number;
    hover: number | null;
    mode: MarketChartMode;
  }
) {
  const { rows, stock, cursor, hover, mode } = params;
  ctx.fillStyle = '#0d171f';
  ctx.fillRect(0, 0, width, height);
  if (!rows.length) return;

  const { left, right, top, bottom, volumeTop, volumeBottom } = getPlotBox(width, height);
  const span = right - left;
  const size = Math.max(1, Math.ceil(rows.length / (span / (mode === 'candles' ? 4 : 2))));
  const groups = bucketRows(rows, size);
  const maxVolume = Math.max(1, ...groups.map((g) => g.volume));
  const high = Math.max(...rows.map((r) => r[mode === 'candles' ? 3 : 2]));
  const low = Math.min(...rows.map((r) => r[mode === 'candles' ? 4 : 2]));
  const margin = (high - low) * 0.07 || Math.max(Math.abs(high) * 0.02, 0.01);
  const min = low - margin;
  const max = high + margin;
  const x = (index: number) => left + ((index + 0.5) / rows.length) * span;
  const y = (value: number) => bottom - ((value - min) / (max - min || 1)) * (bottom - top);
  const barWidth = Math.min(10, Math.max(1, (span / groups.length) * 0.65));
  const color = (a: number, b: number) => (a >= b ? '#fb617e' : '#58d6ae');

  const segment = (x1: number, y1: number, x2: number, y2: number, stroke: string, weight = 1) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  ctx.font = '11px "SF Pro Text","Segoe UI","Microsoft YaHei",sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9aafb9';
  for (let i = 0; i <= 4; i += 1) {
    const value = max - ((max - min) * i) / 4;
    segment(left, y(value), right, y(value), '#21323d');
    ctx.fillText(formatPrice(value, stock.precision), left - 7, y(value), left - 10);
  }
  segment(left, volumeBottom, right, volumeBottom, '#21323d');
  ctx.fillText('成交量', left - 7, volumeTop + 9);
  if (size > 1) ctx.fillText(`每柱≤${size}日`, left - 7, volumeTop + 25, left - 10);

  const visible = groups.filter((g) => g.index <= cursor);
  let previous: BucketGroup | undefined;
  for (const group of visible) {
    const at = x(group.index);
    const barColor = color(group.close, group.open);
    ctx.fillStyle = barColor;
    if (mode === 'candles') {
      segment(at, y(group.high), at, y(group.low), barColor);
      ctx.fillRect(
        at - barWidth / 2,
        Math.min(y(group.close), y(group.open)),
        barWidth,
        Math.max(1, Math.abs(y(group.close) - y(group.open)))
      );
    } else if (previous) {
      segment(
        x(previous.index),
        y(previous.close),
        at,
        y(group.close),
        color(group.close, previous.close),
        1.8
      );
    }
    const bar = (group.volume / maxVolume) * Math.max(0, volumeBottom - volumeTop);
    ctx.globalAlpha = 0.45;
    ctx.fillRect(at - barWidth / 2, volumeBottom - bar, barWidth, bar);
    ctx.globalAlpha = 1;
    previous = group;
  }

  const lastIndex = Math.min(rows.length - 1, Math.floor(cursor));
  if (mode === 'line') {
    const end = rows[lastIndex][2];
    const head = color(end, rows[Math.max(0, lastIndex - 1)][2]);
    if (previous && lastIndex > previous.index) {
      segment(x(previous.index), y(previous.close), x(lastIndex), y(end), head, 1.8);
    }
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(x(lastIndex), y(end), 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (hover !== null) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    segment(x(hover), top, x(hover), volumeBottom, '#9aafb9');
    ctx.restore();
  }

  ctx.fillStyle = '#9aafb9';
  const ticks = Math.min(Math.max(2, Math.floor(span / 105)), rows.length);
  for (let i = 0; i < ticks; i += 1) {
    const fraction = i / (ticks - 1 || 1);
    const index = Math.round(fraction * (rows.length - 1));
    ctx.textAlign = i === 0 ? 'left' : i === ticks - 1 ? 'right' : 'center';
    ctx.fillText(rows[index][0], left + fraction * span, height - 13);
  }
}

export function drawMarketExportPng(
  canvas: HTMLCanvasElement,
  params: {
    rows: StockRow[];
    stock: StockData;
    cursor: number;
    mode: MarketChartMode;
  }
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  const { stock, rows, cursor } = params;
  const [date, , close] = rows[Math.min(rows.length - 1, Math.floor(cursor))];
  const scale = width / 900;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const w = width / scale;
  const h = height / scale;
  ctx.fillStyle = '#111b24';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "SF Pro Display","Microsoft YaHei",sans-serif';
  ctx.fillStyle = '#edf4f6';
  ctx.fillText(stock.name, 45, 49, 570);
  ctx.font = '17px "SF Pro Text","Microsoft YaHei",sans-serif';
  ctx.fillStyle = '#9aafb9';
  ctx.fillText(`${stock.exchange} · ${stock.code}   ${date}   ${priceBasis(stock)}`, 45, 86);
  ctx.textAlign = 'right';
  ctx.font = 'bold 28px "SF Pro Display","Segoe UI",sans-serif';
  ctx.fillStyle = '#58d6ae';
  ctx.fillText(`${formatPrice(close, stock.precision)} ${stock.currency}`, w - 45, 49);
  ctx.save();
  ctx.translate(29, 110);
  drawMarketPlot(ctx, w - 58, h - 161, { ...params, hover: null });
  ctx.restore();
  ctx.font = '14px "SF Pro Text","Microsoft YaHei",sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9aafb9';
  ctx.fillText(`行情来源 · ${stock.source || '腾讯财经'}`, 45, h - 25);
}
