import type { StockData, StockSampleSummary, StockSearchMatch } from './types';

const sampleCache = new Map<string, StockData>();
const sampleInFlight = new Map<string, Promise<StockData>>();
let indexCache: StockSampleSummary[] | null = null;
let indexInFlight: Promise<StockSampleSummary[]> | null = null;

function normalizeBaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  return trimmed;
}

export async function loadSampleIndex(): Promise<StockSampleSummary[]> {
  if (indexCache) return indexCache;
  if (indexInFlight) return indexInFlight;
  indexInFlight = (async () => {
    const res = await fetch('/data/stocks/index.json');
    if (!res.ok) throw new Error('无法读取内置历史行情样本索引');
    const data = (await res.json()) as StockSampleSummary[];
    indexCache = data;
    return data;
  })().finally(() => {
    indexInFlight = null;
  });
  return indexInFlight;
}

export function loadPreviewStock(id: string) {
  return loadSampleStock(id === '1.600519' ? '1.600519.preview' : id);
}

export async function loadSampleStock(id: string): Promise<StockData> {
  const cached = sampleCache.get(id);
  if (cached) return cached;
  const pending = sampleInFlight.get(id);
  if (pending) return pending;

  const task = (async () => {
    const res = await fetch(`/data/stocks/${encodeURIComponent(id)}.json`);
    if (!res.ok) throw new Error(`未找到样本 ${id}`);
    const data = (await res.json()) as StockData;
    sampleCache.set(id, data);
    return data;
  })().finally(() => {
    sampleInFlight.delete(id);
  });

  sampleInFlight.set(id, task);
  return task;
}

export interface SearchResult {
  matches: StockSearchMatch[];
  automatic: StockSearchMatch | null;
  mode: 'live' | 'sample';
}

export async function searchStocks(
  query: string,
  options?: { apiBaseUrl?: string; signal?: AbortSignal }
): Promise<SearchResult> {
  const q = query.trim();
  const base = normalizeBaseUrl(options?.apiBaseUrl);
  try {
    const res = await fetch(`${base}/api/stocks/search?q=${encodeURIComponent(q)}`, {
      signal: options?.signal,
    });
    if (res.ok) {
      const json = (await res.json()) as {
        matches?: StockSearchMatch[];
        automatic?: StockSearchMatch | null;
      };
      return {
        matches: json.matches || [],
        automatic: json.automatic || null,
        mode: 'live',
      };
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    // Fall through to local verified samples when live proxy is unavailable.
  }

  const index = await loadSampleIndex();
  const lower = q.toLowerCase();
  const matches = index
    .filter(
      (item) =>
        !lower ||
        item.name.toLowerCase().includes(lower) ||
        item.code.toLowerCase().includes(lower) ||
        item.id.toLowerCase().includes(lower)
    )
    .map(({ id, code, name, exchange, currency }) => ({
      id,
      code,
      name,
      exchange,
      currency,
    }));

  return {
    matches,
    automatic: matches.length === 1 ? matches[0] : null,
    mode: 'sample',
  };
}

export async function fetchStockHistory(
  id: string,
  adjusted: boolean,
  options?: { apiBaseUrl?: string; signal?: AbortSignal }
): Promise<{ stock: StockData; mode: 'live' | 'sample' }> {
  const base = normalizeBaseUrl(options?.apiBaseUrl);
  try {
    const res = await fetch(
      `${base}/api/stocks/history/${encodeURIComponent(id)}?adjusted=${adjusted}`,
      { signal: options?.signal }
    );
    if (res.ok) {
      const stock = (await res.json()) as StockData;
      return { stock, mode: 'live' };
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    // Fall back to static real sample if available.
  }

  const stock = await loadSampleStock(id);
  return { stock, mode: 'sample' };
}
