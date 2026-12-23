import type {
  PreparedStory,
  RevealDomain,
  RevealMotion,
  RevealSettings,
  StockData,
  StockRow,
} from './types';

const UP = '#fb617e';
const DOWN = '#58d6ae';
const GOLD = '#f1c96e';
const PALE = '#edf3fa';
const GRAY = '#9aafbe';
const MUTED = '#71869b';

const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

function compact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e8) return `${formatter.format(value / 1e8)}亿`;
  if (abs >= 1e4) return `${formatter.format(value / 1e4)}万`;
  return formatter.format(value);
}

function axisTick(value: number, step: number): string {
  if (Math.abs(value) >= 1e4) return compact(value);
  const digits = step >= 100 ? 0 : step >= 10 ? 1 : step >= 1 ? 2 : step >= 0.1 ? 3 : 4;
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function signed(value: number, fmt: (n: number) => string = compact): string {
  return (value > 0 ? '+' : '') + fmt(value);
}

interface TextOptions {
  size?: number;
  color?: string;
  align?: CanvasTextAlign;
  bold?: boolean;
  weight?: string;
  max?: number;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  options: TextOptions = {}
) {
  const { size = 19, color = PALE, align = 'left', bold = false, weight, max } = options;
  const fontWeight = weight || (bold ? '700' : '400');
  ctx.font = `${fontWeight} ${size}px "SF Pro Display","PingFang SC","Microsoft YaHei","Segoe UI",sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (max) ctx.fillText(value, x, y, max);
  else ctx.fillText(value, x, y);
}

export function revealMovement(time: number, duration: number, last: number): RevealMotion {
  const intro = 0.8;
  const ending = Math.max(intro + 0.5, duration - 4);
  return {
    cursor: clamp((time - intro) / (ending - intro), 0, 1) * last,
    intro: smooth(clamp(time / intro, 0, 1)),
    final: smooth(clamp((time - ending) / 0.65, 0, 1)),
  };
}

export function prepareStory(
  rows: StockRow[],
  stock: StockData,
  settings: RevealSettings
): PreparedStory {
  const closes = rows.map((row) => row[2]);
  const last = Math.max(0, closes.length - 1);
  const requestedDays = settings.windowDays;
  const span =
    requestedDays === 'all'
      ? Math.max(1, last)
      : Math.min(
          Math.max(1, last),
          requestedDays ? Math.max(1, requestedDays - 1) : Math.max(32, Math.round(last * 0.27))
        );
  const stride = Math.max(1, Math.floor(span / 110));
  const domains: RevealDomain[] = [];

  for (let end = 0; ; end = Math.min(last, end + stride)) {
    const left = Math.max(0, Math.min(end - span * 0.81, last - span));
    const right = Math.min(last, Math.ceil(end + span * 0.06));
    let low = Infinity;
    let high = -Infinity;
    for (let i = Math.floor(left); i <= right; i += 1) {
      low = Math.min(low, closes[i]);
      high = Math.max(high, closes[i]);
    }
    const padding = Math.max((high - low) * 0.13, Math.abs(high) * 0.035, 0.005);
    const floor = low >= 0 ? Math.max(0, low - padding) : low - padding;
    domains.push({ end, low: floor, high: high + padding });
    if (end === last) break;
  }

  return { rows, closes, stock, settings, last, span, stride, domains };
}

/**
 * 忠实移植自 jiuhuweisi-maker/stock-price-reveal 原仓库 static/stocks-reveal.js
 */
export function drawRevealFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  story: PreparedStory,
  motion: RevealMotion
) {
  const { rows, stock, settings, last, span, stride, domains, closes } = story;
  if (rows.length === 0) return;

  const portrait = height > width;
  const widthUnits = portrait ? 720 : 1100;
  const scale = width / widthUnits;
  const w = widthUnits;
  const h = height / scale;
  const shares = Math.max(1, settings.shares || 1);

  const index = Math.min(last, Math.max(0, Math.floor(motion.cursor)));
  const prior = Math.max(0, index - 1);
  const fraction = clamp(motion.cursor - index, 0, 1);
  const value = closes[index];
  const lineValue = value + ((closes[index + 1] ?? value) - value) * fraction;
  const base = closes[0];
  const percent = base > 0 ? (value / base - 1) * 100 : null;
  const direction = value >= base ? UP : DOWN;
  const latest = rows[index][0];
  const initial = rows[0][0];
  const mid = w / 2;

  const start = Math.max(0, Math.min(motion.cursor - span * 0.81, last - span));
  const rightIndex = start + span;
  const domainIndex = Math.min(domains.length - 1, Math.floor(motion.cursor / stride));
  const domain = domains[domainIndex];
  const next = domains[domainIndex + 1] || domain;
  const mix = smooth(clamp((motion.cursor - domain.end) / (next.end - domain.end || 1), 0, 1));
  const min = domain.low + (next.low - domain.low) * mix;
  const max = domain.high + (next.high - domain.high) * mix;

  const plot = {
    left: portrait ? 86 : 98,
    right: w - (portrait ? 54 : 74),
    top: h * (portrait ? 0.248 : 0.305),
    bottom: h * 0.848,
  };
  const xFor = (position: number) =>
    plot.left + ((position - start) / (span || 1)) * (plot.right - plot.left);
  const yFor = (close: number) =>
    plot.bottom - ((close - min) / (max - min || 1)) * (plot.bottom - plot.top);

  ctx.save();
  ctx.scale(scale, scale);

  const background = ctx.createRadialGradient(mid, h * 0.34, 24, mid, h * 0.42, h * 0.82);
  background.addColorStop(0, '#162230');
  background.addColorStop(0.52, '#0e1621');
  background.addColorStop(1, '#080d14');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, w, h);

  const topGlow = ctx.createLinearGradient(0, 0, 0, h * 0.28);
  topGlow.addColorStop(0, value >= base ? 'rgba(251,97,126,0.06)' : 'rgba(88,214,174,0.06)');
  topGlow.addColorStop(1, 'rgba(8,13,20,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, w, h * 0.28);

  ctx.globalAlpha = motion.intro;
  const title = settings.title || `如果在 ${initial.slice(0, 4)} 年买入${stock.name}`;
  drawText(ctx, title, mid, h * 0.078, {
    size: portrait ? 32 : 36,
    align: 'center',
    bold: true,
    max: w - 76,
  });

  const basisLabel = `${stock.exchange ? `${stock.exchange} · ` : ''}${stock.code}  ·  ${
    stock.price_basis || (stock.adjusted ? '前复权' : '不复权')
  }日线  ·  ${stock.currency}`;
  ctx.font = '600 14px "SF Pro Display","PingFang SC","Microsoft YaHei","Segoe UI",sans-serif';
  const badgeW = Math.min(w - 80, ctx.measureText(basisLabel).width + 28);
  ctx.fillStyle = '#152230';
  ctx.strokeStyle = '#334a5e88';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(mid - badgeW / 2, h * 0.109, badgeW, 26, 13);
  ctx.fill();
  ctx.stroke();
  drawText(ctx, basisLabel, mid, h * 0.109 + 13, {
    size: 14,
    align: 'center',
    color: DOWN,
    weight: '600',
    max: badgeW - 18,
  });

  const metricX = plot.right;
  const metricY = h * (portrait ? 0.166 : 0.168);
  drawText(
    ctx,
    percent === null
      ? `${compact(value)} ${stock.currency}`
      : signed(percent, (n) => `${n.toFixed(2)}%`),
    metricX,
    metricY,
    { align: 'right', size: portrait ? 39 : 40, bold: true, color: direction }
  );
  if (percent !== null) {
    drawText(ctx, `${signed((value - base) * shares)} ${stock.currency}`, metricX, metricY + 33, {
      align: 'right',
      size: 18,
      color: direction,
      weight: '600',
    });
  }
  drawText(ctx, latest, metricX, metricY + (percent === null ? 32 : 57), {
    align: 'right',
    size: 15,
    color: GRAY,
  });

  const subCaption =
    shares > 1
      ? `每股收盘价 (${stock.currency}) · ${formatter.format(shares)} 股`
      : `每股收盘价 (${stock.currency})`;
  drawText(ctx, subCaption, plot.left, plot.top - 22, { size: 14, color: GRAY, max: w * 0.45 });

  const tickStep = (max - min) / 5;
  for (let tick = 0; tick < 6; tick += 1) {
    const ratio = tick / 5;
    const y = plot.top + ratio * (plot.bottom - plot.top);
    ctx.fillStyle = tick === 5 ? '#8ca6ba38' : '#8ca6ba1c';
    ctx.fillRect(plot.left, y, plot.right - plot.left, 1);
    drawText(ctx, axisTick(max + (min - max) * ratio, tickStep), plot.left - 10, y, {
      align: 'right',
      size: 14,
      color: MUTED,
      max: plot.left - 16,
    });
  }

  if (base >= min && base <= max) {
    const baseY = yFor(base);
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(241,201,110,0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(plot.left, baseY);
    ctx.lineTo(plot.right, baseY);
    ctx.stroke();
    ctx.restore();
    const baseTag = `起点 ${axisTick(base, tickStep)}`;
    ctx.font = '600 12px "SF Pro Display","PingFang SC","Microsoft YaHei","Segoe UI",sans-serif';
    const tagW = Math.min(124, ctx.measureText(baseTag).width + 14);
    const tagY = clamp(baseY - 12, plot.top + 10, plot.bottom - 12);
    ctx.fillStyle = 'rgba(14,22,33,0.86)';
    ctx.beginPath();
    ctx.roundRect(plot.left + 6, tagY - 10, tagW, 20, 4);
    ctx.fill();
    drawText(ctx, baseTag, plot.left + 13, tagY, {
      size: 12,
      color: '#f1c96ed0',
      weight: '600',
      max: tagW - 10,
    });
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(plot.left - 1, plot.top - 1, plot.right - plot.left + 2, plot.bottom - plot.top + 2);
  ctx.clip();
  const first = Math.floor(start);
  const headColor = lineValue >= closes[fraction ? index : prior] ? UP : DOWN;
  const headX = xFor(motion.cursor);
  const headY = yFor(lineValue);

  if (motion.cursor > first) {
    const areaGrad = ctx.createLinearGradient(0, plot.top, 0, plot.bottom);
    areaGrad.addColorStop(0, value >= base ? 'rgba(251,97,126,0.20)' : 'rgba(88,214,174,0.20)');
    areaGrad.addColorStop(0.78, value >= base ? 'rgba(251,97,126,0.03)' : 'rgba(88,214,174,0.03)');
    areaGrad.addColorStop(1, 'rgba(8,13,20,0)');
    ctx.fillStyle = areaGrad;
    ctx.beginPath();
    ctx.moveTo(xFor(first), plot.bottom);
    for (let i = first; i <= index; i += 1) ctx.lineTo(xFor(i), yFor(closes[i]));
    if (fraction > 0) ctx.lineTo(headX, headY);
    ctx.lineTo(headX, plot.bottom);
    ctx.closePath();
    ctx.fill();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.7;
  for (const rising of [true, false]) {
    ctx.strokeStyle = rising ? UP : DOWN;
    ctx.beginPath();
    let previousEnd: number | null = null;
    for (let i = first + 1; i <= index; i += 1) {
      if (closes[i] >= closes[i - 1] !== rising) continue;
      if (previousEnd !== i - 1) ctx.moveTo(xFor(i - 1), yFor(closes[i - 1]));
      ctx.lineTo(xFor(i), yFor(closes[i]));
      previousEnd = i;
    }
    ctx.stroke();
  }
  if (fraction > 0) {
    ctx.strokeStyle = headColor;
    ctx.beginPath();
    ctx.moveTo(xFor(index), yFor(closes[index]));
    ctx.lineTo(headX, headY);
    ctx.stroke();
  }
  ctx.restore();

  ctx.globalAlpha = motion.intro * (1 - motion.final) * 0.25;
  ctx.fillStyle = headColor;
  ctx.beginPath();
  ctx.arc(headX, headY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = motion.intro * (1 - motion.final);
  ctx.shadowColor = headColor;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(headX, headY, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  const flag = `${compact(value)} ${stock.currency}`;
  ctx.font = '700 19px "SF Pro Display","PingFang SC","Microsoft YaHei","Segoe UI",sans-serif';
  const flagW = Math.min(180, Math.max(92, ctx.measureText(flag).width + 22));
  const labelX = clamp(headX + 14, plot.left + 6, w - flagW - 14);
  const labelY = clamp(headY - 18, plot.top + 18, plot.bottom - 18);
  ctx.fillStyle = '#0e1724ee';
  ctx.strokeStyle = `${headColor}70`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(labelX - 8, labelY - 16, flagW, 32, 7);
  ctx.fill();
  ctx.stroke();
  drawText(ctx, flag, labelX + 3, labelY, { size: 19, color: headColor, bold: true, max: flagW - 16 });

  ctx.globalAlpha = motion.intro;
  const tickCount = Math.min(5, span + 1);
  for (let i = 0; i < tickCount; i += 1) {
    const at = start + ((rightIndex - start) * i) / (tickCount - 1 || 1);
    const date = rows[Math.min(last, Math.round(at))][0];
    drawText(ctx, rightIndex - start > 180 ? date.slice(0, 7) : date, xFor(at), plot.bottom + 25, {
      align: 'center',
      size: 14,
      color: MUTED,
      max: 96,
    });
  }

  const barY = h * 0.934;
  const barW = plot.right - plot.left;
  ctx.fillStyle = '#1b2938';
  ctx.beginPath();
  ctx.roundRect(plot.left, barY, barW, 3, 1.5);
  ctx.fill();
  ctx.fillStyle = direction;
  ctx.beginPath();
  ctx.roundRect(plot.left, barY, Math.max(4, barW * (motion.cursor / (last || 1))), 3, 1.5);
  ctx.fill();

  drawText(
    ctx,
    `行情来源 · ${stock.source || '腾讯财经'}    ${initial} 至 ${rows[last][0]}    ${formatter.format(rows.length)} 个交易日`,
    plot.left,
    h * 0.966,
    { size: 14, color: GRAY, max: w - plot.left - 26 }
  );

  if (motion.final > 0) {
    const panelW = w * (portrait ? 0.85 : 0.66);
    const panelH = h * (portrait ? 0.42 : 0.48);
    const panelY = h * (portrait ? 0.315 : 0.3);
    const panelX = (w - panelW) / 2;
    ctx.globalAlpha = motion.final;
    ctx.fillStyle = '#0b121cf2';
    ctx.strokeStyle = '#5f7a944d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillRect(mid - 32, panelY + 18, 64, 2.5);
    const hasCost = base > 0 && value >= 0;
    drawText(ctx, `${stock.name} · ${formatter.format(shares)} 股`, mid, panelY + panelH * 0.19, {
      size: 28,
      align: 'center',
      bold: true,
      max: panelW - 36,
    });
    if (hasCost) {
      drawText(
        ctx,
        `起始成本  ${formatter.format(base * shares)} ${stock.currency}`,
        mid,
        panelY + panelH * 0.32,
        { size: 19, align: 'center', color: GRAY, max: panelW - 36 }
      );
    }
    drawText(
      ctx,
      hasCost ? '区间末估算价值' : '区间末收盘价',
      mid,
      panelY + panelH * 0.455,
      { size: 23, align: 'center', color: GOLD, bold: true }
    );
    drawText(
      ctx,
      `${compact(hasCost ? value * shares : value)} ${stock.currency}`,
      mid,
      panelY + panelH * 0.615,
      { size: portrait ? 66 : 62, align: 'center', color: direction, bold: true, max: panelW - 38 }
    );
    if (hasCost && percent !== null) {
      drawText(
        ctx,
        `${signed(percent, (n) => `${n.toFixed(2)}%`)}    ${(value / base).toFixed(2)}×`,
        mid,
        panelY + panelH * 0.775,
        { size: 26, align: 'center', color: direction, bold: true, max: panelW - 36 }
      );
    }
    drawText(
      ctx,
      hasCost ? '按所选价格口径估算 · 未计实际股数变化、分红和费用' : '区间起始价格无法用于计算收益',
      mid,
      panelY + panelH * 0.895,
      { size: 14, align: 'center', color: GRAY, max: panelW - 32 }
    );
  }

  ctx.restore();
}
