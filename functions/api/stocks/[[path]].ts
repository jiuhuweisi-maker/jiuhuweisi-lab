// Cloudflare Pages Function: /api/stocks/search & /api/stocks/history/:stockId
// 供部署到 Cloudflare Pages (如 jiuhuweisi.com) 时直接启用全市场实时行情搜索。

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
  if (market === '0') return (['4', '8', '92'].some((p) => code.startsWith(p)) ? 'bj' : 'sz') + code;
  if (market === '1') return `sh${code}`;
  if (market === '116') return `hk${code}`;
  const suffixMap: Record<string, string> = { '105': 'OQ', '106': 'N', '107': 'AM' };
  return `us${code}.${suffixMap[market]}`;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}

async function fetchJson(url: string, referer: string) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Referer: referer, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<any>;
}

function prevDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function handleSearch(qRaw: string) {
  const q = qRaw.trim().toUpperCase();
  if (!q) return { matches: [], automatic: null };
  const params = new URLSearchParams({ input: q, type: '14', count: '30' });
  const payload = await fetchJson(
    `https://searchapi.eastmoney.com/api/suggest/get?${params.toString()}`,
    'https://quote.eastmoney.com/'
  );
  const table = payload?.QuotationCodeTable;
  if (!table || typeof table !== 'object') throw new Error('搜索源暂不可用');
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

async function tencentPage(symbol: string, endpoint: string, priceKey: string, endDate: string) {
  const param = `${symbol},day,,${endDate},640,${priceKey === 'qfqday' ? 'qfq' : ''}`;
  const url = `https://web.ifzq.gtimg.cn/appstock/app/${endpoint}/get?param=${encodeURIComponent(param).replace(/%2C/g, ',')}`;
  const payload = await fetchJson(url, 'https://gu.qq.com/');
  const data = payload?.data?.[symbol] || {};
  const rawRows: any[] = data[priceKey] || (priceKey === 'qfqday' ? data.day : []) || [];
  const rows = new Map<string, StockRow>();
  for (const item of rawRows) {
    if (!Array.isArray(item) || item.length < 6) continue;
    const day = String(item[0]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const nums = item.slice(1, 6).map(Number);
    if (nums.some((n) => !Number.isFinite(n))) continue;
    rows.set(day, [day, nums[0], nums[1], nums[2], nums[3], nums[4]]);
  }
  const quote = Array.isArray(data?.qt?.[symbol]) ? data.qt[symbol] : [];
  return { rows, quote };
}

async function handleHistory(stockId: string, adjusted: boolean) {
  if (!STOCK_ID_RE.test(stockId)) throw new Error('股票代码格式无效');
  const symbol = tencentSymbol(stockId);
  const details = marketDetails(stockId);
  const adjustmentAvailable = symbol.startsWith('sh') || symbol.startsWith('sz') || symbol.startsWith('hk');
  if (adjusted && !adjustmentAvailable) throw new Error('该市场不支持前复权');

  const endpoint = adjusted && symbol.startsWith('hk') ? 'hkfqkline' : 'newfqkline';
  const priceKey = adjusted ? 'qfqday' : 'day';
  const first = await tencentPage(symbol, endpoint, priceKey, '');
  if (first.rows.size === 0) throw new Error('行情源没有返回可用的日线数据');
  const allRows = new Map<string, StockRow>(first.rows);
  let earliest = Array.from(allRows.keys()).sort()[0];
  for (let i = 0; i < 8; i += 1) {
    const page = await tencentPage(symbol, endpoint, priceKey, prevDay(earliest));
    if (page.rows.size === 0) break;
    const nextEarliest = Array.from(page.rows.keys()).sort()[0];
    if (nextEarliest >= earliest) break;
    for (const [k, v] of page.rows) allRows.set(k, v);
    earliest = nextEarliest;
  }
  const sortedDays = Array.from(allRows.keys()).sort();
  return {
    ...details,
    name: first.quote[1] || details.code,
    precision: details.exchange === '港股' ? 3 : 2,
    adjustment_available: adjustmentAvailable,
    adjusted,
    rows: sortedDays.map((d) => allRows.get(d)!),
    source: '腾讯财经',
    source_url: 'https://gu.qq.com/',
    price_basis: adjusted ? '前复权' : '不复权',
    coverage_note: '已读取腾讯财经可查历史日线（Cloudflare Edge 代理）。',
  };
}

export const onRequestGet = async (context: { request: Request }) => {
  try {
    const url = new URL(context.request.url);
    if (url.pathname === '/api/stocks/search') {
      return json(await handleSearch(url.searchParams.get('q') || ''));
    }
    const m = url.pathname.match(/^\/api\/stocks\/history\/(.+)$/);
    if (m) {
      return json(await handleHistory(decodeURIComponent(m[1]), url.searchParams.get('adjusted') === 'true'));
    }
    return json({ detail: '接口不存在' }, 404);
  } catch (err) {
    return json({ detail: err instanceof Error ? err.message : '行情接口暂不可用' }, 502);
  }
};
