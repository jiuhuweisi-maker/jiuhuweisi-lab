import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Image as ImageIcon,
  Search,
  ExternalLink,
  ChevronDown,
  Loader2,
  Check,
  AlertCircle,
  Minus,
  Plus,
  Type,
  SlidersHorizontal,
  Clock,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { StageBorderBeam } from '../../components/ui/StageBorderBeam';
import { ClickSpark } from '../../components/effects/ClickSpark';
import { useViewportActive } from '../../hooks/useViewportActive';
import { AnimatedTabs } from '../../components/motion/AnimatedTabs';
import { SlidingNumber } from '../../components/motion/SlidingNumber';
import { AppSelect } from '../../components/ui/AppSelect';
import { BeamField } from '../../components/ui/BeamField';
import { GooeySlider } from '../../components/ui/GooeySlider';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { Toast, type ToastState } from '../../components/ui/Toast';
import { drawMarketExportPng, drawMarketPlot, getPlotBox } from './marketChartEngine';
import { drawRevealFrame, prepareStory, revealMovement } from './revealEngine';
import { fetchStockHistory, loadSampleIndex, searchStocks } from './stockApi';
import {
  VIDEO_SIZES,
  formatPrice,
  priceBasis,
  type MarketChartMode,
  type StageViewMode,
  type StockData,
  type StockRow,
  type StockSampleSummary,
  type StockSearchMatch,
  type VideoRatio,
} from './types';

const DEFAULT_STOCK_ID = '1.600519';
const REPO_URL = 'https://github.com/jiuhuweisi-maker/stock-price-reveal';

const RANGE_OPTIONS = [
  { id: '1', label: '1 月' },
  { id: '3', label: '3 月' },
  { id: '12', label: '1 年' },
  { id: '60', label: '5 年' },
  { id: 'all', label: '全部' },
] as const;

const WINDOW_PRESETS = [
  { value: 'auto', label: '自动滚动（约 27% 区间）', months: null },
  { value: '1m', label: '约 1 个月', months: 1 },
  { value: '3m', label: '约 3 个月', months: 3 },
  { value: '6m', label: '约 半年', months: 6 },
  { value: '12m', label: '约 1 年', months: 12 },
  { value: '24m', label: '约 2 年', months: 24 },
  { value: '36m', label: '约 3 年', months: 36 },
  { value: '60m', label: '约 5 年', months: 60 },
  { value: '120m', label: '约 10 年', months: 120 },
  { value: 'all', label: '显示整个所选区间', months: -1 },
  { value: 'custom', label: '自定义交易日数', months: null },
] as const;

const SPEED_OPTIONS = [
  { value: '0.5', label: '0.5×' },
  { value: '1', label: '1×' },
  { value: '2', label: '2×' },
  { value: '4', label: '4×' },
];

const DURATION_OPTIONS = [
  { value: '15', label: '15s' },
  { value: '30', label: '30s' },
  { value: '45', label: '45s' },
  { value: '60', label: '60s' },
];

const CHART_MODE_OPTIONS = [
  { value: 'line', label: '收盘价走势' },
  { value: 'candles', label: 'K 线蜡烛图' },
];

const RATIO_OPTIONS: { value: VideoRatio; label: string }[] = [
  { value: '16:9', label: '16:9' },
  { value: '9:16', label: '9:16' },
  { value: '1:1', label: '1:1' },
];

const PRICE_BASIS_OPTIONS = [
  { value: 'true', label: '前复权' },
  { value: 'false', label: '不复权' },
];

function supportsAdjusted(id: string): boolean {
  return id.startsWith('0.') || id.startsWith('1.') || id.startsWith('116.');
}

function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1200);
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('画面导出失败'))),
      mime,
      quality
    );
  });
}

function estimateDaysForMonths(rows: StockRow[], months: number): number {
  if (rows.length < 2) return 250;
  const first = new Date(`${rows[0][0]}T00:00:00Z`).getTime();
  const last = new Date(`${rows[rows.length - 1][0]}T00:00:00Z`).getTime();
  const totalMonths = Math.max(0.5, (last - first) / (1000 * 60 * 60 * 24 * 30.4375));
  const perMonth = rows.length / totalMonths;
  return Math.max(2, Math.min(rows.length, Math.round(perMonth * months)));
}

function sliderToDays(pos: number, totalRows: number): number {
  if (totalRows <= 2) return totalRows;
  const t = pos / 1000;
  const minDays = Math.min(10, totalRows);
  return Math.round(minDays * (totalRows / minDays) ** t);
}

function daysToSlider(days: number, totalRows: number): number {
  if (totalRows <= 2) return 0;
  const minDays = Math.min(10, totalRows);
  const clamped = Math.max(minDays, Math.min(totalRows, days));
  const ratio = Math.log(clamped / minDays) / Math.log(totalRows / minDays || 1);
  return Math.round(Math.max(0, Math.min(1, ratio)) * 1000);
}

type ExportFeedback =
  | { kind: 'idle'; target?: undefined; message: '' }
  | { kind: 'success' | 'error'; target: 'png' | 'csv'; message: string };

export function StockPlayground() {
  const reduced = useReducedMotionPref();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const exportTimerRef = useRef<number>(0);
  const storyTimeRef = useRef<number>(6);
  const { ref: stageBeamRef, isActive: stageBeamActive } = useViewportActive<HTMLDivElement>(0.08);
  const [stageHovered, setStageHovered] = useState(false);

  const [samples, setSamples] = useState<StockSampleSummary[]>([]);
  const [dataMode, setDataMode] = useState<'live' | 'sample'>('sample');
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [query, setQuery] = useState('');
  const [searchStatus, setSearchStatus] = useState('正在载入真实历史日线…');
  const [candidates, setCandidates] = useState<StockSearchMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stock, setStock] = useState<StockData | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activeRange, setActiveRange] = useState<string>('60');

  const [viewMode, setViewMode] = useState<StageViewMode>('reveal');
  const [marketMode, setMarketMode] = useState<MarketChartMode>('line');
  const [ratio, setRatio] = useState<VideoRatio>('16:9');
  const [duration, setDuration] = useState<number>(30);
  const [speed, setSpeed] = useState<number>(1);
  const [shares, setShares] = useState<number>(100);
  const [sharesInput, setSharesInput] = useState<string>('100');
  const [sharesError, setSharesError] = useState<string | null>(null);
  const [storyTitle, setStoryTitle] = useState('');
  const [windowPreset, setWindowPreset] = useState<string>('auto');
  const [customWindowDays, setCustomWindowDays] = useState<number>(250);

  const [playing, setPlaying] = useState(false);
  const [replaySpin, setReplaySpin] = useState(false);
  const [storyTime, setStoryTime] = useState<number>(6);
  const [marketCursor, setMarketCursor] = useState<number>(0);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const [exportingPng, setExportingPng] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<ExportFeedback>({
    kind: 'idle',
    message: '',
  });
  const [toast, setToast] = useState<ToastState>({
    open: false,
    kind: 'success',
    message: '',
  });

  const rows = useMemo(() => {
    if (!stock) return [];
    return stock.rows.filter((r) => {
      if (startDate && r[0] < startDate) return false;
      if (endDate && r[0] > endDate) return false;
      return true;
    });
  }, [stock, startDate, endDate]);

  const dateRangeError = useMemo(() => {
    if (!stock || !startDate || !endDate) return null;
    if (startDate > endDate) return '起始日期不能晚于结束日期。';
    if (rows.length < 2) return '当前日期区间不足 2 个交易日，请放宽范围。';
    return null;
  }, [stock, startDate, endDate, rows.length]);

  const apiUrlError = useMemo(() => {
    const trimmed = apiBaseUrl.trim();
    if (!trimmed) return null;
    if (!/^https?:\/\//i.test(trimmed)) {
      return '地址需以 http:// 或 https:// 开头。';
    }
    return null;
  }, [apiBaseUrl]);

  const effectiveWindowDays = useMemo<'all' | number | null>(() => {
    if (windowPreset === 'auto') return null;
    if (windowPreset === 'all') return 'all';
    if (windowPreset === 'custom') return Math.max(2, customWindowDays || 250);
    const preset = WINDOW_PRESETS.find((p) => p.value === windowPreset);
    if (preset && preset.months) {
      return estimateDaysForMonths(rows, preset.months);
    }
    return null;
  }, [windowPreset, customWindowDays, rows]);

  const story = useMemo(() => {
    if (!stock || rows.length < 2) return null;
    return prepareStory(rows, stock, {
      title: storyTitle.trim(),
      shares: Math.max(1, Math.floor(shares || 1)),
      windowDays: effectiveWindowDays,
    });
  }, [stock, rows, storyTitle, shares, effectiveWindowDays]);

  const stopPlayback = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setPlaying(false);
  }, []);

  const showExportFeedback = useCallback((next: ExportFeedback) => {
    window.clearTimeout(exportTimerRef.current);
    setExportFeedback(next);
    if (next.kind === 'success') {
      setToast({ open: true, kind: 'success', message: next.message });
      exportTimerRef.current = window.setTimeout(() => {
        setExportFeedback((prev) =>
          prev.kind === 'success' ? { kind: 'idle', message: '' } : prev
        );
        setToast((prev) => (prev.kind === 'success' ? { ...prev, open: false } : prev));
      }, 2800);
    } else if (next.kind === 'error') {
      setToast({ open: true, kind: 'error', message: next.message });
    }
  }, []);

  const applyStock = useCallback(
    (
      nextStock: StockData,
      mode: 'live' | 'sample',
      options?: { rangeMonths?: string; preserveView?: boolean }
    ) => {
      const preserveView = Boolean(options?.preserveView);
      const rangeMonths = options?.rangeMonths ?? '60';

      stopPlayback();
      setStock(nextStock);
      setDataMode(mode);
      setError(null);
      setHoverIdx(null);
      setCandidates([]);

      const allRows = nextStock.rows;
      if (allRows.length > 0) {
        const minDate = allRows[0][0];
        const maxDate = allRows[allRows.length - 1][0];

        if (preserveView) {
          setStartDate((prev) => (prev && prev >= minDate && prev <= maxDate ? prev : minDate));
          setEndDate((prev) => (prev && prev >= minDate && prev <= maxDate ? prev : maxDate));
        } else {
          let nextStart = minDate;
          if (rangeMonths !== 'all') {
            const m = Number(rangeMonths);
            const d = new Date(`${maxDate}T00:00:00Z`);
            d.setUTCMonth(d.getUTCMonth() - m);
            const target = d.toISOString().slice(0, 10);
            const firstMatch = allRows.find((r) => r[0] >= target);
            if (firstMatch) nextStart = firstMatch[0];
          }
          setStartDate(nextStart);
          setEndDate(maxDate);
          setActiveRange(rangeMonths);
          const filteredLen = allRows.filter((r) => r[0] >= nextStart && r[0] <= maxDate).length;
          setMarketCursor(Math.max(0, filteredLen - 1));
          setCustomWindowDays(Math.min(Math.max(20, Math.round(filteredLen * 0.27)), filteredLen));
          setStoryTime(duration * 0.22);
        }
      }

      setSearchStatus(
        mode === 'live'
          ? `已连接实时行情代理 · ${nextStock.name}（${nextStock.rows.length} 个交易日 · ${priceBasis(nextStock)}）`
          : `内置真实样本 · ${nextStock.name}（${nextStock.rows.length} 个交易日 · ${priceBasis(nextStock)}）`
      );
    },
    [duration, stopPlayback]
  );

  const loadStockById = useCallback(
    async (
      id: string,
      adjusted: boolean,
      options?: { rangeMonths?: string; preserveView?: boolean }
    ) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoading(true);
      setError(null);
      setSearchStatus(options?.preserveView ? '正在切换价格口径…' : '正在读取历史日线…');
      try {
        const { stock: loaded, mode } = await fetchStockHistory(id, adjusted, {
          apiBaseUrl,
          signal: ctrl.signal,
        });
        if (ctrl.signal.aborted) return;
        applyStock(loaded, mode, {
          rangeMonths: options?.rangeMonths ?? activeRange,
          preserveView: options?.preserveView,
        });
      } catch (err) {
        if (ctrl.signal.aborted) return;
        setError(err instanceof Error ? err.message : '无法读取该标的历史日线');
        setSearchStatus('读取失败，可重试或切换下方热门标的。');
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    },
    [activeRange, apiBaseUrl, applyStock]
  );

  useEffect(() => {
    let alive = true;
    loadSampleIndex()
      .then((list) => {
        if (alive) setSamples(list);
      })
      .catch(() => {});
    loadStockById(DEFAULT_STOCK_ID, true, { rangeMonths: '60' });
    return () => {
      alive = false;
      abortRef.current?.abort();
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(exportTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (rows.length > 0 && marketCursor >= rows.length) {
      setMarketCursor(rows.length - 1);
    }
  }, [rows.length, marketCursor]);

  const renderCanvas = useCallback(
    (timeOverride?: number) => {
      const canvas = canvasRef.current;
      if (!canvas || !stock || rows.length === 0) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(width * dpr);
      const ph = Math.round(height * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (viewMode === 'reveal' && story) {
        const t = typeof timeOverride === 'number' ? timeOverride : storyTimeRef.current;
        const motion = revealMovement(t, duration, story.last);
        drawRevealFrame(ctx, width, height, story, motion);
      } else {
        drawMarketPlot(ctx, width, height, {
          rows,
          stock,
          cursor: marketCursor,
          hover: hoverIdx,
          mode: marketMode,
        });
      }
    },
    [stock, rows, viewMode, story, duration, marketCursor, hoverIdx, marketMode]
  );

  const renderCanvasRef = useRef(renderCanvas);
  renderCanvasRef.current = renderCanvas;

  useEffect(() => {
    storyTimeRef.current = storyTime;
    renderCanvas(storyTime);
  }, [renderCanvas, storyTime]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => renderCanvasRef.current());
    });
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (!story) {
      setPlaying(false);
      return;
    }
    lastFrameTimeRef.current = performance.now();
    let lastUiSync = lastFrameTimeRef.current;

    const onVisibility = () => {
      lastFrameTimeRef.current = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const tick = (now: number) => {
      if (document.hidden) {
        lastFrameTimeRef.current = now;
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      // 夹断单帧 dt，防止切后台或系统卡顿后进度瞬间跳尾
      const dt = Math.min(0.05, Math.max(0, (now - lastFrameTimeRef.current) / 1000));
      lastFrameTimeRef.current = now;
      const next = Math.min(duration, storyTimeRef.current + dt * speed);
      storyTimeRef.current = next;
      // 画布保持 60fps 直接重绘，React 控制栏读数节流至 ~15Hz，避免每帧全量重渲染
      renderCanvasRef.current(next);
      if (next >= duration || now - lastUiSync >= 66) {
        lastUiSync = now;
        setStoryTime(next);
      }
      if (next >= duration) {
        setPlaying(false);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      setStoryTime(storyTimeRef.current);
    };
  }, [playing, duration, speed, story]);

  const handleTogglePlay = () => {
    if (!story) return;
    if (playing) {
      stopPlayback();
      return;
    }
    if (viewMode !== 'reveal') setViewMode('reveal');
    if (storyTime >= duration - 0.05) {
      setStoryTime(0);
    }
    setPlaying(true);
  };

  const handleReplay = () => {
    if (!story) return;
    if (viewMode !== 'reveal') setViewMode('reveal');
    if (!reduced) {
      setReplaySpin(true);
      window.setTimeout(() => setReplaySpin(false), 320);
    }
    setStoryTime(0);
    setPlaying(true);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearchStatus('正在搜索…');
    setCandidates([]);
    try {
      const res = await searchStocks(q, { apiBaseUrl });
      setDataMode(res.mode);
      if (res.automatic) {
        await loadStockById(res.automatic.id, supportsAdjusted(res.automatic.id));
      } else if (res.matches.length > 0) {
        setCandidates(res.matches);
        setSearchStatus(
          res.mode === 'live'
            ? `找到 ${res.matches.length} 个匹配结果，请选择：`
            : '当前为内置真实样本模式，仅匹配以下样本：'
        );
      } else {
        setSearchStatus(
          res.mode === 'live'
            ? '未找到匹配股票，可尝试股票代码或简称。'
            : '当前为纯静态样本模式，暂不支持全市场搜索，可直接切换下方 5 只样本或填写本地服务地址。'
        );
      }
    } catch (err) {
      setSearchStatus(err instanceof Error ? err.message : '搜索失败，请稍后重试。');
    }
  };

  const handleRangeClick = (months: string) => {
    if (!stock || stock.rows.length === 0) return;
    stopPlayback();
    setActiveRange(months);
    const lastDate = stock.rows[stock.rows.length - 1][0];
    let nextStart = stock.rows[0][0];
    if (months !== 'all') {
      const d = new Date(`${lastDate}T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - Number(months));
      const target = d.toISOString().slice(0, 10);
      const found = stock.rows.find((r) => r[0] >= target);
      if (found) nextStart = found[0];
    }
    setStartDate(nextStart);
    setEndDate(lastDate);
    const nextLen = stock.rows.filter((r) => r[0] >= nextStart && r[0] <= lastDate).length;
    setMarketCursor(Math.max(0, nextLen - 1));
    setHoverIdx(null);
    setStoryTime(0);
  };

  const commitShares = (nextVal: number) => {
    const clamped = Math.max(1, Math.min(100000000, Math.round(nextVal)));
    setShares(clamped);
    setSharesInput(String(clamped));
    setSharesError(null);
  };

  const handleSharesStep = (delta: number) => {
    const step = shares >= 1000 ? 100 : shares >= 100 ? 100 : 10;
    const target = delta > 0 ? shares + step : Math.max(1, shares - (shares <= step ? Math.min(shares - 1, 10) : step));
    commitShares(target);
  };

  const handleSharesChange = (raw: string) => {
    // 仅允许数字输入，彻底杜绝滚轮误改
    const cleaned = raw.replace(/[^\d]/g, '');
    setSharesInput(cleaned);
    if (!cleaned) {
      setSharesError('请输入 1 至 1 亿之间的整数。');
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100000000) {
      setSharesError('买入股数需为 1–100,000,000 的整数。');
      return;
    }
    setSharesError(null);
    setShares(parsed);
  };

  const handleSharesBlur = () => {
    const parsed = Number(sharesInput.trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100000000) {
      setSharesInput(String(shares));
      setSharesError(null);
    }
  };

  const handleExportCsv = () => {
    if (!stock || rows.length === 0 || exportingCsv) return;
    setExportingCsv(true);
    setToast({ open: true, kind: 'loading', message: '正在生成 CSV 文件…' });
    try {
      const header = `日期,开盘价(${stock.currency}),收盘价(${stock.currency}),最高价,最低价,成交量,价格口径`;
      const body = rows.map((r) => [...r, priceBasis(stock)].join(','));
      const csv = ['\ufeff' + header, ...body].join('\r\n');
      downloadBlob(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        `${stock.code}-${startDate}_${endDate}.csv`
      );
      showExportFeedback({
        kind: 'success',
        target: 'csv',
        message: `已导出 ${rows.length} 行真实日线 CSV。`,
      });
    } catch (err) {
      showExportFeedback({
        kind: 'error',
        target: 'csv',
        message: err instanceof Error ? err.message : '导出 CSV 失败。',
      });
    } finally {
      window.setTimeout(() => setExportingCsv(false), 320);
    }
  };

  const handleExportPng = async () => {
    if (!stock || rows.length === 0 || exportingPng) return;
    setExportingPng(true);
    setToast({ open: true, kind: 'loading', message: '正在渲染高清 PNG…' });
    const isReveal = viewMode === 'reveal' && story;
    const [w, h] = isReveal ? VIDEO_SIZES[ratio] : [1280, 720];
    const offscreen = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = offscreen.getContext('2d');
    if (!ctx) {
      setExportingPng(false);
      showExportFeedback({ kind: 'error', target: 'png', message: '无法创建导出画布。' });
      return;
    }

    if (isReveal && story) {
      drawRevealFrame(ctx, w, h, story, revealMovement(storyTime, duration, story.last));
    } else {
      drawMarketExportPng(offscreen, { rows, stock, cursor: marketCursor, mode: marketMode });
    }
    try {
      const blob = await canvasToBlob(offscreen, 'image/png');
      downloadBlob(blob, `${stock.code}-${isReveal ? '揭晓' : '行情'}.png`);
      showExportFeedback({
        kind: 'success',
        target: 'png',
        message: `已保存 ${w}×${h} 高清 PNG。`,
      });
    } catch (err) {
      showExportFeedback({
        kind: 'error',
        target: 'png',
        message: err instanceof Error ? err.message : '保存 PNG 失败。',
      });
    } finally {
      setExportingPng(false);
    }
  };

  const activeIndex = useMemo(() => {
    if (rows.length === 0) return 0;
    if (viewMode === 'reveal' && story) {
      const m = revealMovement(storyTime, duration, story.last);
      return Math.min(rows.length - 1, Math.max(0, Math.floor(m.cursor)));
    }
    if (hoverIdx !== null) return Math.min(rows.length - 1, Math.max(0, hoverIdx));
    return Math.min(rows.length - 1, Math.max(0, Math.floor(marketCursor)));
  }, [rows.length, viewMode, story, storyTime, duration, hoverIdx, marketCursor]);

  const currentRow = rows[activeIndex];
  const baseClose = rows[0]?.[2] ?? 0;
  const currentPct =
    currentRow && baseClose > 0 ? ((currentRow[2] - baseClose) / baseClose) * 100 : null;

  const [aspectW, aspectH] = VIDEO_SIZES[ratio];
  const sliderPos = useMemo(() => {
    if (windowPreset === 'all') return 1000;
    if (typeof effectiveWindowDays === 'number') {
      return daysToSlider(effectiveWindowDays, Math.max(2, rows.length));
    }
    return daysToSlider(Math.max(32, Math.round(rows.length * 0.27)), Math.max(2, rows.length));
  }, [windowPreset, effectiveWindowDays, rows.length]);

  const windowPresetOptions = useMemo(
    () => WINDOW_PRESETS.map((p) => ({ value: p.value, label: p.label })),
    []
  );

  const displayedWindowDays =
    effectiveWindowDays === 'all'
      ? rows.length
      : effectiveWindowDays ?? Math.max(32, Math.round(rows.length * 0.27));

  const formatSeconds = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  const storyMinutes = Math.floor(Math.max(0, storyTime) / 60);
  const storySeconds = Math.floor(Math.max(0, storyTime) % 60);

  return (
    <div className="space-y-6">
      {/* 顶部标的检索条（悬浮轻磨砂 Command Strip） */}
      <div className="rounded-[20px] border border-black/[0.07] bg-white/78 p-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] backdrop-blur-md sm:px-5 sm:py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearch} className="relative flex w-full max-w-md items-center gap-2">
            <BeamField radiusClass="rounded-full" className="flex-1">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868b]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索名称或代码（茅台、00700、NVDA）"
                  aria-label="搜索股票名称或代码"
                  className="min-h-[42px] w-full rounded-full border border-black/[0.11] bg-white pl-10 pr-4 text-[14px] text-[#1d1d1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] placeholder:text-[#86868b] transition focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/18"
                />
              </div>
            </BeamField>
            <button
              type="submit"
              className="btn-interactive min-h-[42px] shrink-0 cursor-pointer rounded-full bg-[#1d1d1f] px-4 text-[13px] font-medium text-white hover:bg-black"
            >
              搜索
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[12px] text-[#86868b]">快速切换：</span>
            {samples.map((item) => {
              const active = stock?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-stock-id={item.id}
                  aria-pressed={active}
                  onClick={() => {
                    setQuery(item.name);
                    loadStockById(item.id, supportsAdjusted(item.id));
                  }}
                  className={`btn-interactive inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12px] font-medium ${
                    active
                      ? 'bg-[#1d1d1f] text-white shadow-xs'
                      : 'border border-black/[0.08] bg-transparent text-[#515154] hover:border-black/[0.14] hover:bg-white'
                  }`}
                >
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-[#58d6ae]" />}
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div className="flex items-center gap-2 text-[#6e6e73]">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                dataMode === 'live' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>{searchStatus}</span>
          </div>
          <span className="text-[#86868b]">
            {dataMode === 'live'
              ? '数据源：东方财富搜索 · 腾讯财经 / Yahoo Finance'
              : '纯静态样本模式（真实历史日线）'}
          </span>
        </div>

        {candidates.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-black/[0.06] pt-3">
            {candidates.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => loadStockById(c.id, supportsAdjusted(c.id))}
                className="btn-interactive cursor-pointer rounded-xl border border-black/[0.08] bg-[#fafafc] px-3 py-1.5 text-left text-[12px] hover:border-[#0071e3]/40 hover:bg-[#0071e3]/5"
              >
                <span className="font-medium text-[#1d1d1f]">{c.name}</span>
                <span className="ml-1.5 tabular-nums text-[#6e6e73]">
                  {c.exchange} · {c.code}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 主舞台 + 参数栏：1024px (lg:) 起即进入优雅双栏工作台 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_356px]">
        {/* 左侧沉浸式深色舞台 + 低饱和青蓝 BorderBeam（悬停微增强，离屏/后台/reduced-motion 暂停） */}
        <div
          ref={stageBeamRef}
          onMouseEnter={() => setStageHovered(true)}
          onMouseLeave={() => setStageHovered(false)}
          className="min-w-0"
        >
          <StageBorderBeam
            theme="dark"
            radiusClass="rounded-[26px]"
            hovered={stageHovered}
            active={stageBeamActive}
          >
            <section className="overflow-hidden rounded-[26px] border border-white/[0.10] bg-[#0b121c] text-[#edf3fa] shadow-[0_24px_60px_rgba(11,18,28,0.28)]">
          {/* 舞台顶部信息条 */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-400">
                <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 text-slate-200">
                  {stock ? `${stock.exchange} · ${stock.code}` : '历史行情'}
                </span>
                {stock && (
                  <span
                    data-testid="basis-badge"
                    className="rounded-full bg-emerald-400/10 px-2.5 py-0.5 text-emerald-300"
                  >
                    {priceBasis(stock)}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="text-[22px] font-semibold tracking-tight text-white">
                  {stock ? stock.name : '加载中…'}
                </h2>
                {currentRow && stock && (
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="text-[20px] font-semibold text-white">
                      {formatPrice(currentRow[2], stock.precision)}
                    </span>
                    <span className="text-[12px] text-slate-400">{stock.currency}</span>
                    {currentPct !== null && (
                      <span
                        className={`text-[13px] font-semibold ${
                          currentPct >= 0 ? 'text-[#fb617e]' : 'text-[#58d6ae]'
                        }`}
                      >
                        {currentPct >= 0 ? '+' : ''}
                        {currentPct.toFixed(2)}%
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end gap-2">
              <AnimatedTabs
                tone="dark"
                layoutId="stock-stage-mode"
                ariaLabel="预览模式切换"
                value={viewMode}
                onChange={(next) => {
                  if (next !== 'reveal') stopPlayback();
                  setViewMode(next);
                  setHoverIdx(null);
                }}
                items={[
                  { id: 'reveal', label: '揭晓预览' },
                  { id: 'market', label: '历史行情' },
                ]}
              />
              {currentRow && (
                <span className="tabular-nums text-[12px] text-slate-400">
                  {currentRow[0]}
                </span>
              )}
            </div>
          </div>

          {/* 次级工具栏 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0e1724]/80 px-5 py-2.5 text-[12px]">
            {viewMode === 'market' ? (
              <>
                <div className="flex items-center gap-2">
                  <label htmlFor="market-chart-mode" className="text-slate-400">
                    图型
                  </label>
                  <AppSelect
                    id="market-chart-mode"
                    ariaLabel="历史行情图型"
                    tone="dark"
                    size="sm"
                    value={marketMode}
                    onValueChange={(v) => setMarketMode(v as MarketChartMode)}
                    options={CHART_MODE_OPTIONS}
                    className="min-w-[116px]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1" aria-label="时间范围">
                  {RANGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={activeRange === opt.id}
                      onClick={() => handleRangeClick(opt.id)}
                      className={`btn-interactive cursor-pointer rounded-full px-2.5 py-1 text-[12px] ${
                        activeRange === opt.id
                          ? 'bg-white text-[#0d1520] font-medium'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <span data-testid="video-spec" className="tabular-nums text-slate-300">
                  画幅 {ratio} · {aspectW}×{aspectH}
                </span>
                <span
                  data-testid="story-time"
                  className="inline-flex items-center gap-1 tabular-nums text-slate-300"
                >
                  <SlidingNumber value={storyMinutes} padStart={2} />
                  <span>:</span>
                  <SlidingNumber value={storySeconds} padStart={2} />
                  <span>/ {duration} 秒</span>
                </span>
              </>
            )}
          </div>

          {/* Canvas 区域 */}
          <div className="relative flex items-center justify-center bg-[#080d14] p-3 sm:p-4">
            <div
              className="relative w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0d1520]"
              style={
                viewMode === 'reveal'
                  ? {
                      aspectRatio: `${aspectW} / ${aspectH}`,
                      maxHeight: ratio === '9:16' ? '560px' : '500px',
                      width: 'auto',
                      maxWidth: '100%',
                    }
                  : { height: 'clamp(320px, 50dvh, 460px)' }
              }
            >
              <canvas
                ref={canvasRef}
                className="block h-full w-full touch-none"
                aria-label={viewMode === 'reveal' ? '股票收益揭晓动画画布' : '历史行情与成交量图'}
                onPointerMove={(e) => {
                  if (viewMode !== 'market' || rows.length === 0) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const { left, right } = getPlotBox(rect.width, rect.height);
                  const x = e.clientX - rect.left;
                  if (x < left || x > right) {
                    setHoverIdx(null);
                    return;
                  }
                  const idx = Math.floor(((x - left) / (right - left)) * rows.length);
                  setHoverIdx(Math.min(Math.floor(marketCursor), Math.max(0, idx)));
                }}
                onPointerLeave={() => setHoverIdx(null)}
              />

              {(loading || error) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#080d14]/88 px-6 text-center backdrop-blur-xs">
                  {loading ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin text-[#58d6ae]" />
                      <p className="text-[13px] text-slate-300">正在载入真实历史行情…</p>
                    </>
                  ) : (
                    <>
                      <p className="text-[13px] text-rose-300">{error}</p>
                      <button
                        type="button"
                        onClick={() => loadStockById(DEFAULT_STOCK_ID, true, { rangeMonths: '60' })}
                        className="btn-interactive mt-1 cursor-pointer rounded-full bg-white/10 px-4 py-1.5 text-[12px] text-white hover:bg-white/20"
                      >
                        重新加载默认样本
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 单日 OHLC 检查条 */}
          <div className="border-t border-white/[0.06] bg-[#0e1724]/70 px-5 py-2 text-[12px] tabular-nums text-slate-300">
            {currentRow && stock ? (
              <span>
                {currentRow[0]}　开 {formatPrice(currentRow[1], stock.precision)}　高{' '}
                {formatPrice(currentRow[3], stock.precision)}　低{' '}
                {formatPrice(currentRow[4], stock.precision)}　收{' '}
                {formatPrice(currentRow[2], stock.precision)}　量{' '}
                {new Intl.NumberFormat('zh-CN').format(currentRow[5])}
              </span>
            ) : (
              <span>移动鼠标或拖动进度查看具体交易日数据</span>
            )}
          </div>

          {/* 播放控制条 */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-white/[0.07] bg-[#0d1520] px-5 py-3.5 sm:gap-3">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={!story}
              aria-pressed={playing}
              aria-label={playing ? '暂停动画' : '播放揭晓动画'}
              className={`btn-interactive inline-flex h-10 min-w-[78px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
                playing
                  ? 'border border-[#58d6ae]/35 bg-[#58d6ae]/18 text-[#7be3c0] hover:bg-[#58d6ae]/25'
                  : 'bg-white text-[#0d1520] hover:bg-slate-200'
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={playing ? 'pause' : 'play'}
                  initial={reduced ? false : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.12 }}
                  className="inline-flex items-center gap-1.5"
                >
                  {playing ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>暂停</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
                      <span>播放</span>
                    </>
                  )}
                </motion.span>
              </AnimatePresence>
            </button>

            <button
              type="button"
              onClick={handleReplay}
              disabled={!story}
              aria-label="重新播放"
              title="重新播放"
              className="btn-interactive inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/14 text-slate-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw
                className={`h-3.5 w-3.5 transition-transform duration-300 ${
                  replaySpin ? '-rotate-180' : ''
                }`}
              />
            </button>

            <GooeySlider
              tone="dark"
              ariaLabel="播放进度"
              className="min-w-[110px] flex-1"
              min={0}
              max={viewMode === 'reveal' ? duration * 1000 : Math.max(0, rows.length - 1)}
              step={1}
              value={viewMode === 'reveal' ? Math.round(storyTime * 1000) : Math.floor(marketCursor)}
              formatTooltip={(v) =>
                viewMode === 'reveal'
                  ? formatSeconds(v / 1000)
                  : rows[Math.min(rows.length - 1, Math.max(0, Math.floor(v)))]?.[0] || ''
              }
              ariaValueText={
                viewMode === 'reveal'
                  ? `${formatSeconds(storyTime)} / ${duration} 秒`
                  : currentRow?.[0]
              }
              disabled={rows.length < 2}
              onValueChange={(val) => {
                stopPlayback();
                setHoverIdx(null);
                if (viewMode === 'reveal') setStoryTime(val / 1000);
                else setMarketCursor(val);
              }}
            />

            <AppSelect
              ariaLabel="播放倍速"
              tone="dark"
              size="sm"
              value={String(speed)}
              onValueChange={(v) => setSpeed(Number(v))}
              options={SPEED_OPTIONS}
              className="min-w-[74px]"
            />
          </div>
            </section>
          </StageBorderBeam>
        </div>

        {/* 右侧 Apple Pro Studio 分层参数栏 */}
        <aside className="space-y-4">
          {/* 主 Inspector 卡：纯白表面 + 3 个细线分隔语义组 */}
          <div className="divide-y divide-black/[0.06] overflow-hidden rounded-[24px] border border-black/[0.08] bg-white shadow-[var(--shadow-card)]">
            {/* 分组 1：文案与持仓 */}
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#86868b] uppercase">
                <Type className="h-3.5 w-3.5" />
                <span>文案与持仓</span>
              </div>

              {/* 开场标题 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <label htmlFor="story-title-input" className="font-medium text-[#515154]">
                    开场标题
                  </label>
                  <span className="tabular-nums text-[11px] text-[#86868b]">
                    {storyTitle.length}/60
                  </span>
                </div>
                <BeamField>
                  <input
                    id="story-title-input"
                    type="text"
                    maxLength={60}
                    value={storyTitle}
                    onChange={(e) => setStoryTitle(e.target.value)}
                    placeholder="留空按股票与起始年份自动生成"
                    className="min-h-[40px] w-full rounded-[12px] border border-black/[0.12] bg-white px-3 text-[13px] text-[#1d1d1f] shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] placeholder:text-[#86868b] transition focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/18 disabled:opacity-45"
                  />
                </BeamField>
              </div>

              {/* 买入股数（纯白浮面 Stepper + 柔和灰微槽加减按钮） */}
              <div className="space-y-1.5">
                <label htmlFor="shares-input" className="block text-[12px] font-medium text-[#515154]">
                  买入股数
                </label>
                <BeamField invalid={Boolean(sharesError)}>
                  <div
                    className={`flex min-h-[40px] items-center rounded-[12px] border p-1 transition ${
                      sharesError
                        ? 'border-rose-400 bg-rose-50/40 focus-within:ring-2 focus-within:ring-rose-500/20'
                        : 'border-black/[0.12] bg-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] focus-within:border-[#0071e3] focus-within:ring-2 focus-within:ring-[#0071e3]/18'
                    }`}
                  >
                    <button
                      type="button"
                      aria-label="减少买入股数"
                      disabled={shares <= 1}
                      onClick={() => handleSharesStep(-1)}
                      className="btn-interactive inline-flex h-8 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] bg-[#f2f3f6] text-[#1d1d1f] hover:bg-black/[0.08] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      id="shares-input"
                      type="text"
                      inputMode="numeric"
                      value={sharesInput}
                      aria-invalid={Boolean(sharesError)}
                      onChange={(e) => handleSharesChange(e.target.value)}
                      onBlur={handleSharesBlur}
                      className="min-w-0 flex-1 bg-transparent px-2 text-center text-[14px] font-semibold tabular-nums text-[#1d1d1f] outline-none"
                    />
                    <button
                      type="button"
                      aria-label="增加买入股数"
                      disabled={shares >= 100000000}
                      onClick={() => handleSharesStep(1)}
                      className="btn-interactive inline-flex h-8 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] bg-[#f2f3f6] text-[#1d1d1f] hover:bg-black/[0.08] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </BeamField>
                {sharesError && (
                  <p role="alert" className="flex items-center gap-1 text-[11.5px] text-rose-600">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{sharesError}</span>
                  </p>
                )}
              </div>
            </div>

            {/* 分组 2：区间与画幅 */}
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#86868b] uppercase">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>区间与画幅</span>
              </div>

              {/* 起止日期 */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label htmlFor="start-date-input" className="block text-[12px] font-medium text-[#515154]">
                    起始日期
                  </label>
                  <BeamField invalid={Boolean(dateRangeError)}>
                    <input
                      id="start-date-input"
                      type="date"
                      value={startDate}
                      min={stock?.rows[0]?.[0]}
                      max={endDate || undefined}
                      aria-invalid={Boolean(dateRangeError)}
                      onChange={(e) => {
                        setActiveRange('custom');
                        setStartDate(e.target.value);
                      }}
                      className={`min-h-[38px] w-full rounded-[12px] border px-2.5 text-[12px] tabular-nums text-[#1d1d1f] transition focus:outline-none focus:ring-2 disabled:opacity-45 ${
                        dateRangeError
                          ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/20'
                          : 'border-black/[0.12] bg-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] focus:border-[#0071e3] focus:ring-[#0071e3]/18'
                      }`}
                    />
                  </BeamField>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="end-date-input" className="block text-[12px] font-medium text-[#515154]">
                    结束日期
                  </label>
                  <BeamField invalid={Boolean(dateRangeError)}>
                    <input
                      id="end-date-input"
                      type="date"
                      value={endDate}
                      min={startDate || undefined}
                      max={stock?.rows[stock.rows.length - 1]?.[0]}
                      aria-invalid={Boolean(dateRangeError)}
                      onChange={(e) => {
                        setActiveRange('custom');
                        setEndDate(e.target.value);
                      }}
                      className={`min-h-[38px] w-full rounded-[12px] border px-2.5 text-[12px] tabular-nums text-[#1d1d1f] transition focus:outline-none focus:ring-2 disabled:opacity-45 ${
                        dateRangeError
                          ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/20'
                          : 'border-black/[0.12] bg-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] focus:border-[#0071e3] focus:ring-[#0071e3]/18'
                      }`}
                    />
                  </BeamField>
                </div>
              </div>
              {dateRangeError && (
                <p role="alert" className="-mt-2 flex items-center gap-1 text-[11.5px] text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{dateRangeError}</span>
                </p>
              )}

              {/* 动画时长：Apple 凹槽 4 段滑块 */}
              <div className="space-y-1.5">
                <span className="block text-[12px] font-medium text-[#515154]">动画时长</span>
                <SegmentedControl
                  ariaLabel="动画时长"
                  layoutId="stock-duration-segment"
                  value={String(duration)}
                  onChange={(v) => {
                    const next = Number(v);
                    stopPlayback();
                    setDuration(next);
                    setStoryTime((prev) => Math.min(prev, next));
                  }}
                  options={DURATION_OPTIONS}
                />
              </div>

              {/* 画幅比例：Apple 凹槽 3 段滑块 */}
              <div className="space-y-1.5">
                <span className="block text-[12px] font-medium text-[#515154]">画幅比例</span>
                <SegmentedControl
                  ariaLabel="画幅比例"
                  layoutId="stock-ratio-segment"
                  value={ratio}
                  onChange={setRatio}
                  options={RATIO_OPTIONS}
                />
              </div>
            </div>

            {/* 分组 3：时间窗口与口径 */}
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#86868b] uppercase">
                <Clock className="h-3.5 w-3.5" />
                <span>窗口与口径</span>
              </div>

              {/* 独立柔和冷灰联动微槽，明确下拉与滑块属于同一联动组 */}
              <div className="space-y-2.5 rounded-[16px] border border-black/[0.06] bg-[#f7f8fa] p-3">
                <div className="flex items-center justify-between text-[12px]">
                  <label htmlFor="story-window-select" className="font-medium text-[#515154]">
                    横轴时间跨度
                  </label>
                  <span
                    data-testid="window-summary"
                    className="inline-flex items-center gap-1 tabular-nums text-[#6e6e73]"
                  >
                    <span>
                      {effectiveWindowDays === 'all'
                        ? '全部'
                        : effectiveWindowDays
                          ? '约'
                          : '自动'}
                    </span>
                    <SlidingNumber value={displayedWindowDays} className="font-semibold text-[#1d1d1f]" />
                    <span>日</span>
                  </span>
                </div>
                <AppSelect
                  id="story-window-select"
                  ariaLabel="横轴时间跨度"
                  tone="light"
                  surface="elevated"
                  value={windowPreset}
                  onValueChange={setWindowPreset}
                  options={windowPresetOptions}
                />
                <GooeySlider
                  tone="light"
                  ariaLabel="横轴窗口滑块"
                  min={0}
                  max={1000}
                  step={1}
                  value={sliderPos}
                  formatTooltip={(pos) => `约 ${sliderToDays(pos, Math.max(2, rows.length))} 日`}
                  ariaValueText={
                    effectiveWindowDays === 'all'
                      ? `全部 ${rows.length} 个交易日`
                      : effectiveWindowDays
                        ? `约 ${effectiveWindowDays} 个交易日`
                        : `自动窗口`
                  }
                  disabled={rows.length < 2}
                  onValueChange={(pos) => {
                    const days = sliderToDays(pos, Math.max(2, rows.length));
                    setWindowPreset('custom');
                    setCustomWindowDays(days);
                  }}
                />
              </div>

              {/* 价格口径：Apple 2 段浮起滑块 */}
              {stock?.adjustment_available && (
                <div className="space-y-1.5">
                  <span className="block text-[12px] font-medium text-[#515154]">价格口径</span>
                  <SegmentedControl
                    ariaLabel="价格口径"
                    layoutId="stock-basis-segment"
                    disabled={loading}
                    value={String(stock.adjusted)}
                    onChange={(v) =>
                      loadStockById(stock.id, v === 'true', { preserveView: true })
                    }
                    options={PRICE_BASIS_OPTIONS}
                  />
                </div>
              )}
            </div>
          </div>

          {/* 次级冷灰 Action Dock：导出与高级服务（与上方纯白 Inspector 拉开主次层次） */}
          <div className="space-y-3.5 rounded-[24px] border border-black/[0.07] bg-[#f1f2f6] p-5">
            <h3 className="text-[12px] font-semibold tracking-wider text-[#6e6e73] uppercase">
              导出
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <ClickSpark color="#0071e3" radius={20} className="w-full">
                <button
                  type="button"
                  onClick={handleExportPng}
                  disabled={!stock || rows.length === 0 || exportingPng}
                  className="btn-interactive inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[12px] bg-[#0071e3] px-3 text-[13px] font-medium text-white shadow-[0_2px_8px_rgba(0,113,227,0.24)] hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {exportingPng ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>导出中…</span>
                    </>
                  ) : exportFeedback.kind === 'success' && exportFeedback.target === 'png' ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>已保存</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="h-4 w-4" />
                      <span>保存 PNG</span>
                    </>
                  )}
                </button>
              </ClickSpark>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!stock || rows.length === 0 || exportingCsv}
                className="btn-interactive inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-black/[0.09] bg-white px-3 text-[13px] font-medium text-[#1d1d1f] shadow-[0_1px_3px_rgba(0,0,0,0.05)] hover:bg-[#fafafc] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {exportingCsv ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>导出中…</span>
                  </>
                ) : exportFeedback.kind === 'success' && exportFeedback.target === 'csv' ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>已导出</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>下载 CSV</span>
                  </>
                )}
              </button>
            </div>

            <AnimatePresence>
              {exportFeedback.kind !== 'idle' && (
                <motion.p
                  key={exportFeedback.message}
                  role="status"
                  initial={reduced ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`flex items-center gap-1.5 text-[12px] ${
                    exportFeedback.kind === 'error' ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {exportFeedback.kind === 'error' ? (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{exportFeedback.message}</span>
                </motion.p>
              )}
            </AnimatePresence>

            {/* 左侧细蓝竖线注释块，不再套多余灰盒 */}
            <div className="border-l-2 border-[#0071e3]/45 pl-3 text-[12px] leading-relaxed text-[#515154]">
              <p>
                导出 MP4 视频需本机运行原仓库 <code>启动.bat</code> 并安装{' '}
                <code>ffmpeg</code>；当前网页版已内置预览、PNG 和 CSV 导出。
              </p>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 font-medium text-[#0071e3] hover:underline"
              >
                <span>打开原仓库下载本地版</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {/* 纯白细边胶囊折叠条 */}
            <button
              type="button"
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced((v) => !v)}
              className="btn-interactive flex min-h-[38px] w-full cursor-pointer items-center justify-between rounded-[12px] border border-black/[0.08] bg-white px-3 text-[12px] font-medium text-[#515154] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:text-[#1d1d1f]"
            >
              <span>高级：连接本地行情服务</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showAdvanced ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {showAdvanced && (
                <motion.div
                  initial={reduced ? false : { height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="space-y-1.5 pt-1">
                    <BeamField invalid={Boolean(apiUrlError)}>
                      <input
                        type="url"
                        value={apiBaseUrl}
                        aria-invalid={Boolean(apiUrlError)}
                        onChange={(e) => setApiBaseUrl(e.target.value)}
                        placeholder="留空使用默认代理，如 http://127.0.0.1:8765"
                        aria-label="自定义本地行情服务地址"
                        className={`min-h-[38px] w-full rounded-[12px] border px-3 text-[12px] text-[#1d1d1f] transition focus:outline-none focus:ring-2 ${
                          apiUrlError
                            ? 'border-rose-400 bg-rose-50/50 focus:border-rose-500 focus:ring-rose-500/20'
                            : 'border-black/[0.11] bg-white shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] focus:border-[#0071e3] focus:ring-[#0071e3]/18'
                        }`}
                      />
                    </BeamField>
                    {apiUrlError ? (
                      <p role="alert" className="text-[11px] text-rose-600">
                        {apiUrlError}
                      </p>
                    ) : (
                      <p className="text-[11px] leading-relaxed text-[#6e6e73]">
                        在本地启动原仓库或部署到支持 Cloudflare Pages Functions 的环境后，可实时搜索全市场股票。
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </aside>
      </div>

      {/* 免责声明 */}
      {stock?.coverage_note && (
        <p className="text-[12px] leading-relaxed text-[#86868b]">
          {stock.coverage_note} 所有收益数字按所选价格口径估算，未计实际拆合股变动、分红再投入及交易税费，仅供复盘与展示参考。
        </p>
      )}

      <Toast
        toast={toast}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
