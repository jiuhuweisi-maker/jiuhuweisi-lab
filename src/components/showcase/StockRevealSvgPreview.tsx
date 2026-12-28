import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { loadPreviewStock } from '../../games/stock-price-reveal/stockApi';
import type { StockData } from '../../games/stock-price-reveal/types';

interface StockRevealSvgPreviewProps {
  playReveal: boolean;
  staticMode?: boolean;
  stockId?: string;
  idlePulse?: boolean;
  compactHeader?: boolean;
  hideDates?: boolean;
}

const VIEW_W = 640;
const VIEW_H = 360;
const PAD_LEFT = 32;
const PAD_RIGHT = 68;
const PAD_TOP = 84;
const PAD_BOTTOM = 58;

/**
 * 股票走势揭晓真实历史 SVG path 预览：
 * - 读取真实样本日线（默认贵州茅台 1.600519 最近 260 个交易日）。
 * - 首次进入章节时仅使用 SVG `pathLength` 将主曲线平滑绘制一次，播完定格。
 * - 保留清晰可读的标的名称、起止日期、基准价、期末价与涨跌幅结果说明。
 */
export function StockRevealSvgPreview({
  playReveal,
  staticMode = false,
  stockId = '1.600519',
  idlePulse = false,
  compactHeader = false,
  hideDates = false,
}: StockRevealSvgPreviewProps) {
  const reduced = useReducedMotionPref();
  const [stock, setStock] = useState<StockData | null>(null);

  useEffect(() => {
    let active = true;
    loadPreviewStock(stockId)
      .then((data) => {
        if (active) setStock(data);
      })
      .catch(() => {
        // 加载失败时保持稳定深色占位说明
      });
    return () => {
      active = false;
    };
  }, [stockId]);

  const chart = useMemo(() => {
    if (!stock || stock.rows.length < 2) return null;
    const rows = stock.rows.slice(-260);
    const closes = rows.map((r) => r[2]);
    const base = closes[0];
    const last = closes[closes.length - 1];
    const min = Math.min(...closes);
    const max = Math.max(...closes);
    const margin = Math.max((max - min) * 0.14, 0.01);
    const yMin = min - margin;
    const yMax = max + margin;
    const plotW = VIEW_W - PAD_LEFT - PAD_RIGHT;
    const plotH = VIEW_H - PAD_TOP - PAD_BOTTOM;

    const xFor = (i: number) => PAD_LEFT + (i / (closes.length - 1)) * plotW;
    const yFor = (v: number) => PAD_TOP + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

    let lineD = '';
    for (let i = 0; i < closes.length; i += 1) {
      const cmd = i === 0 ? 'M' : 'L';
      lineD += `${cmd}${xFor(i).toFixed(1)},${yFor(closes[i]).toFixed(1)} `;
    }
    const baseLineY = yFor(base);
    const areaD = `${lineD}L${xFor(closes.length - 1).toFixed(1)},${(PAD_TOP + plotH).toFixed(1)} L${PAD_LEFT},${(PAD_TOP + plotH).toFixed(1)} Z`;

    const pct = base > 0 ? ((last - base) / base) * 100 : 0;
    const isUp = last >= base;
    const stroke = isUp ? '#fb617e' : '#58d6ae';
    const decimals = stock.precision > 2 ? 2 : stock.precision;

    return {
      stockName: stock.name,
      stockCode: stock.code,
      currency: stock.currency,
      startDate: rows[0][0],
      endDate: rows[rows.length - 1][0],
      baseText: base.toFixed(decimals),
      lastText: last.toFixed(decimals),
      pctText: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`,
      stroke,
      isUp,
      lineD: lineD.trim(),
      areaD,
      baseLineY,
      endX: xFor(closes.length - 1),
      endY: yFor(last),
      ticks: [
        { y: PAD_TOP, label: yMax.toFixed(yMax >= 100 ? 0 : 1) },
        { y: PAD_TOP + plotH / 2, label: ((yMax + yMin) / 2).toFixed(yMax >= 100 ? 0 : 1) },
        { y: PAD_TOP + plotH, label: yMin.toFixed(yMin >= 100 ? 0 : 1) },
      ],
      plotW,
      plotH,
    };
  }, [stock]);

  if (!chart) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#121e2e] via-[#0c1420] to-[#080e16] text-[12.5px] text-slate-400">
        正在载入真实历史日线样本…
      </div>
    );
  }

  const shouldDraw = playReveal && !staticMode && !reduced;

  return (
    <div
      data-stock-svg-preview="ready"
      className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#132030] via-[#0c1420] to-[#070c14]"
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="block h-full w-full"
        role="img"
        aria-label={`${chart.stockName}（${chart.stockCode}）近 260 个交易日真实收盘价走势，区间涨跌幅 ${chart.pctText}`}
      >
        <defs>
          <linearGradient id="showcaseStockAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={chart.stroke} stopOpacity="0.26" />
            <stop offset="100%" stopColor={chart.stroke} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* 顶栏标的与真实结果说明 */}
        <text
          x={PAD_LEFT}
          y={compactHeader ? 42 : 34}
          fill="#f2f6fb"
          fontSize={compactHeader ? '24' : '20'}
          fontWeight="600"
          fontFamily="SF Pro Display, PingFang SC, Microsoft YaHei, sans-serif"
        >
          {chart.stockName}
        </text>
        {!compactHeader && (
          <text
            x={PAD_LEFT}
            y={58}
            fill="#8fa4b8"
            fontSize="12.5"
            fontFamily="SF Pro Text, Segoe UI, sans-serif"
          >
            {chart.stockCode} · 基准 {chart.currency} {chart.baseText} → 收盘 {chart.lastText}
          </text>
        )}

        <text
          x={VIEW_W - 28}
          y={compactHeader ? 44 : 38}
          textAnchor="end"
          fill={chart.stroke}
          fontSize={compactHeader ? '28' : '26'}
          fontWeight="700"
          fontFamily="SF Pro Display, Segoe UI, sans-serif"
        >
          {chart.pctText}
        </text>
        {!compactHeader && (
          <text
            x={VIEW_W - 28}
            y={58}
            textAnchor="end"
            fill="#8fa4b8"
            fontSize="11.5"
            fontFamily="SF Pro Text, PingFang SC, Microsoft YaHei, sans-serif"
          >
            近 260 个交易日真实日线
          </text>
        )}

        {/* 背景网格与右侧 Y 轴刻度 */}
        {chart.ticks.map((tick) => (
          <g key={tick.y}>
            <line
              x1={PAD_LEFT}
              x2={PAD_LEFT + chart.plotW}
              y1={tick.y}
              y2={tick.y}
              stroke="rgba(148,175,204,0.14)"
              strokeWidth="1"
            />
            <text
              x={PAD_LEFT + chart.plotW + 10}
              y={tick.y + 4}
              fill="#7d92a8"
              fontSize="11.5"
              fontFamily="SF Pro Text, Segoe UI, sans-serif"
            >
              {tick.label}
            </text>
          </g>
        ))}

        {/* 买入基准虚线 */}
        <line
          x1={PAD_LEFT}
          x2={PAD_LEFT + chart.plotW}
          y1={chart.baseLineY}
          y2={chart.baseLineY}
          stroke="rgba(241,201,110,0.5)"
          strokeWidth="1.2"
          strokeDasharray="5 5"
        />

        {/* 渐变面积填充（路径绘制完成后轻显） */}
        <motion.path
          d={chart.areaD}
          fill="url(#showcaseStockAreaGrad)"
          initial={shouldDraw ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={shouldDraw ? { duration: 0.45, delay: 0.48 } : { duration: 0 }}
        />

        {/* 主走势曲线 SVG path（进入章节仅绘制一次） */}
        <motion.path
          d={chart.lineD}
          fill="none"
          stroke={chart.stroke}
          strokeWidth="2.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={shouldDraw ? { pathLength: 0, opacity: 0.65 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={
            shouldDraw
              ? { duration: 1.05, ease: [0.22, 1, 0.36, 1] }
              : { duration: 0 }
          }
        />

        {/* 终点高亮圆点（仅启用 idlePulse 时外圈细微呼吸，曲线不循环重播） */}
        <motion.g
          initial={shouldDraw ? { opacity: 0, scale: 0.6 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={shouldDraw ? { duration: 0.25, delay: 0.92 } : { duration: 0 }}
        >
          <circle
            cx={chart.endX}
            cy={chart.endY}
            r={12}
            fill={chart.stroke}
            fillOpacity="0.24"
            className={idlePulse && !staticMode && !reduced ? 'hero-stock-focus-pulse' : undefined}
          />
          <circle cx={chart.endX} cy={chart.endY} r={4.2} fill={chart.stroke} />
        </motion.g>

        {/* 底部时间轴 */}
        {!hideDates && (
          <>
            <text
              x={PAD_LEFT}
              y={VIEW_H - 22}
              fill="#7d92a8"
              fontSize="11.5"
              fontFamily="SF Pro Text, Segoe UI, sans-serif"
            >
              {chart.startDate}
            </text>
            <text
              x={PAD_LEFT + chart.plotW}
              y={VIEW_H - 22}
              textAnchor="end"
              fill="#9eb3c7"
              fontSize="11.5"
              fontFamily="SF Pro Text, Segoe UI, sans-serif"
            >
              {chart.endDate}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
