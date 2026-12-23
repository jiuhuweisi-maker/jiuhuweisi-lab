import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';

const MARKETS: Record<string, [string, string]> = {
  '0': ['深市 / 北交所', 'CNY'],
  '1': ['沪市', 'CNY'],
  '105': ['纳斯达克', 'USD'],
  '106': ['纽交所', 'USD'],
  '107': ['美国交易所', 'USD'],
  '116': ['港股', 'HKD'],
};

const STOCK_ID_RE = /^(?:0|1)\.[0-9]{6}$|^116\.[0-9]{5}$|^(?:105|106|107)\.[A-Z0-9][A-Z0-9.-]{0,19}$/;

type StockRow = [string, number, number, number, number, number];

function marketDetails(stockId: string) {
  const [market, code] = stockId.split('.', 2);
  const [exchange, baseCurrency] = MARKETS[market];
  const currency = market === '116' && code.startsWith('8') ? 'CNY' : baseCurrency;
  return { id: stockId, code, exchange, currency };
}

function tencentSymbol(stockId: string) {
  const [market, code] = stockId.split('.', 2);
  if (market === '0') {
    return (['4', '8', '92'].some((p) => code.startsWith(p)) ? 'bj' : 'sz') + code;
  }
  if (market === '1') return `sh${code}`;
  if (market === '116') return `hk${code}`;
  const suffixMap: Record<string, string> = { '105': 'OQ', '106': 'N', '107': 'AM' };
  return `us${code}.${suffixMap[market]}`;
}

async function fetchJson(url: string, referer: string, source: string): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Referer: referer,
        Accept: 'application/json',
      },
    });
    if (!res.ok) throw new Error(`${source} HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function handleSearch(qRaw: string) {
  const q = qRaw.trim().toUpperCase();
  if (!q) return { matches: [], automatic: null };
  const params = new URLSearchParams({ input: q, type: '14', count: '30' });
  const payload = await fetchJson(
    `https://searchapi.eastmoney.com/api/suggest/get?${params.toString()}`,
    'https://quote.eastmoney.com/',
    '东方财富'
  );
  const table = payload?.QuotationCodeTable;
  if (!table || typeof table !== 'object') {
    throw new Error('东方财富搜索暂不可用，请稍后重试。');
  }
  const matches = new Map<string, any>();
  for (const item of table.Data || []) {
    const stockId = String(item?.QuoteID || '');
    if (!STOCK_ID_RE.test(stockId)) continue;
    const kind = item?.Classify;
    const exchange = item?.SecurityTypeName || '';
    if (kind !== 'AStock' && kind !== 'HK' && kind !== 'UsStock' && exchange !== '京A') continue;
    const details = marketDetails(stockId);
    matches.set(stockId, {
      ...details,
      name: String(item.Name || details.code),
      exchange: exchange && exchange !== '美股' ? exchange : details.exchange,
    });
  }
  const list = Array.from(matches.values()).sort((a, b) => {
    const aExact = a.name.toUpperCase() === q || a.code === q ? 0 : 1;
    const bExact = b.name.toUpperCase() === q || b.code === q ? 0 : 1;
    return aExact - bExact;
  });
  const exact = list.filter((row) => row.name.toUpperCase() === q || row.code === q);
  const autoPool = exact.length > 0 ? exact : list;
  return { matches: list.slice(0, 12), automatic: autoPool.length === 1 ? autoPool[0] : null };
}

async function tencentHistoryPage(
  symbol: string,
  endpoint: string,
  priceKey: string,
  endDate: string
): Promise<{ rows: Map<string, StockRow>; quote: string[] }> {
  const param = `${symbol},day,,${endDate},640,${priceKey === 'qfqday' ? 'qfq' : ''}`;
  const url = `https://web.ifzq.gtimg.cn/appstock/app/${endpoint}/get?param=${encodeURIComponent(param).replace(/%2C/g, ',')}`;
  const payload = await fetchJson(url, 'https://gu.qq.com/', '腾讯财经');
  const data = payload?.data?.[symbol] || {};
  const rawRows: any[] = data[priceKey] || (priceKey === 'qfqday' ? data.day : []) || [];
  const rows = new Map<string, StockRow>();
  for (const item of rawRows) {
    if (!Array.isArray(item) || item.length < 6) continue;
    const day = String(item[0]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const nums = item.slice(1, 6).map((v) => Number(v));
    if (nums.some((n) => !Number.isFinite(n))) continue;
    rows.set(day, [day, nums[0], nums[1], nums[2], nums[3], nums[4]]);
  }
  const quote = Array.isArray(data?.qt?.[symbol]) ? data.qt[symbol] : [];
  return { rows, quote };
}

function prevDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function yahooHistory(details: ReturnType<typeof marketDetails>) {
  const symbol = encodeURIComponent(details.code.replace(/\./g, '-'));
  const origin = 'https://finance.yahoo.com/';
  const params = new URLSearchParams({
    period1: '-2208988800',
    period2: String(Math.floor(Date.now() / 1000)),
    interval: '1d',
    events: 'history',
  });
  const payload = await fetchJson(
    `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?${params.toString()}`,
    origin,
    'Yahoo Finance'
  );
  const result = payload?.chart?.result?.[0];
  const meta = result?.meta;
  if (!result || !meta || meta.dataGranularity !== '1d' || meta.currency !== 'USD') {
    throw new Error('Yahoo Finance 暂未返回可用的美股日线。');
  }
  const timestamps: number[] = result.timestamp || [];
  const quote = result.indicators?.quote?.[0] || {};
  const map = new Map<string, StockRow>();
  let incomplete = 0;
  for (let i = 0; i < timestamps.length; i += 1) {
    const values = [quote.open?.[i], quote.close?.[i], quote.high?.[i], quote.low?.[i], quote.volume?.[i]];
    if (values.some((v) => v == null || !Number.isFinite(Number(v)))) {
      incomplete += 1;
      continue;
    }
    const day = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
    map.set(day, [day, Number(values[0]), Number(values[1]), Number(values[2]), Number(values[3]), Number(values[4])]);
  }
  if (map.size === 0) throw new Error('Yahoo Finance 暂未返回完整的美股日线。');
  const sortedDays = Array.from(map.keys()).sort();
  let note = '已读取 Yahoo Finance 可查日线，历史价格按拆股调整，未计现金股息。';
  if (incomplete > 0) note += ` 数据源有 ${incomplete} 条缺字段记录，未补造。`;
  return {
    ...details,
    name: meta.shortName || details.code,
    precision: 4,
    adjustment_available: false,
    adjusted: false,
    source: 'Yahoo Finance',
    source_url: `${origin}quote/${symbol}/history/`,
    price_basis: '拆股调整',
    rows: sortedDays.map((d) => map.get(d)!),
    coverage_note: note,
  };
}

async function handleHistory(stockId: string, adjusted: boolean) {
  if (!STOCK_ID_RE.test(stockId)) {
    throw new Error('股票代码格式无效。');
  }
  const symbol = tencentSymbol(stockId);
  const details = marketDetails(stockId);
  const adjustmentAvailable =
    symbol.startsWith('sh') || symbol.startsWith('sz') || symbol.startsWith('hk');
  if (adjusted && !adjustmentAvailable) {
    throw new Error('该市场当前不支持切换前复权。');
  }
  if (symbol.startsWith('us')) {
    try {
      return await yahooHistory(details);
    } catch {
      // Fall back to Tencent US history.
    }
  }
  const endpoint = adjusted && symbol.startsWith('hk') ? 'hkfqkline' : 'newfqkline';
  const priceKey = adjusted ? 'qfqday' : 'day';
  const first = await tencentHistoryPage(symbol, endpoint, priceKey, '');
  if (first.rows.size === 0) {
    throw new Error(adjusted ? '腾讯财经未返回这只股票的前复权日线。' : '行情源没有返回可用的日线数据。');
  }
  const allRows = new Map<string, StockRow>(first.rows);
  let earliest = Array.from(allRows.keys()).sort()[0];
  // Cap pagination iterations to keep browser requests snappy while still covering deep history.
  for (let i = 0; i < 16; i += 1) {
    const end = prevDay(earliest);
    const page = await tencentHistoryPage(symbol, endpoint, priceKey, end);
    if (page.rows.size === 0) break;
    const days = Array.from(page.rows.keys()).sort();
    const nextEarliest = days[0];
    if (nextEarliest >= earliest) break;
    for (const [k, v] of page.rows) allRows.set(k, v);
    earliest = nextEarliest;
  }
  const sortedDays = Array.from(allRows.keys()).sort();
  const precision = details.exchange === '港股' ? 3 : 2;
  const note = symbol.startsWith('us')
    ? 'Yahoo Finance 暂不可用，已改用腾讯财经可查日线。更早期间可能缺失。'
    : '已读取腾讯财经可查历史日线（实时代理最多回溯 16 页，覆盖约 30+ 年），最早日期以数据源为准。';
  return {
    ...details,
    name: first.quote[1] || details.code,
    precision,
    adjustment_available: adjustmentAvailable,
    adjusted,
    rows: sortedDays.map((d) => allRows.get(d)!),
    source: '腾讯财经',
    source_url: 'https://gu.qq.com/',
    price_basis: adjusted ? '前复权' : '不复权',
    coverage_note: note,
  };
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function attachStockProxy(middlewares: {
  use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
}) {
  middlewares.use(async (req, res, next) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/stocks/')) {
      next();
      return;
    }
    try {
      const url = new URL(rawUrl, 'http://localhost');
      if (url.pathname === '/api/stocks/search') {
        const q = url.searchParams.get('q') || '';
        const data = await handleSearch(q);
        sendJson(res, 200, data);
        return;
      }
      const match = url.pathname.match(/^\/api\/stocks\/history\/(.+)$/);
      if (match) {
        const stockId = decodeURIComponent(match[1]);
        const adjusted = url.searchParams.get('adjusted') === 'true';
        const data = await handleHistory(stockId, adjusted);
        sendJson(res, 200, data);
        return;
      }
      sendJson(res, 404, { detail: '接口不存在' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '行情接口暂时不可用';
      sendJson(res, 502, { detail: msg });
    }
  });
}

export function stockProxyPlugin(): Plugin {
  return {
    name: 'stock-proxy-plugin',
    configureServer(server) {
      attachStockProxy(server.middlewares);
    },
    configurePreviewServer(server) {
      attachStockProxy(server.middlewares);
    },
  };
}
