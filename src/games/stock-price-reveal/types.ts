/** [date, open, close, high, low, volume] */
export type StockRow = [string, number, number, number, number, number];

export interface StockData {
  id: string;
  code: string;
  name: string;
  exchange: string;
  currency: string;
  precision: number;
  adjustment_available: boolean;
  adjusted: boolean;
  price_basis: string;
  source: string;
  source_url?: string;
  coverage_note?: string;
  rows: StockRow[];
}

export interface StockSearchMatch {
  id: string;
  code: string;
  name: string;
  exchange: string;
  currency: string;
}

export interface StockSampleSummary {
  id: string;
  code: string;
  name: string;
  exchange: string;
  currency: string;
  source: string;
  startDate: string;
  endDate: string;
  count: number;
  lastClose: number;
  /** 起点收盘价非正时无法计算收益率。 */
  returnPct: number | null;
}

export type VideoRatio = '9:16' | '16:9' | '1:1';
export type StageViewMode = 'reveal' | 'market';
export type MarketChartMode = 'line' | 'candles';

export interface RevealSettings {
  title: string;
  shares: number;
  windowDays: 'all' | number | null;
}

export interface RevealDomain {
  end: number;
  low: number;
  high: number;
}

export interface PreparedStory {
  rows: StockRow[];
  closes: number[];
  stock: StockData;
  settings: RevealSettings;
  last: number;
  span: number;
  stride: number;
  domains: RevealDomain[];
}

export interface RevealMotion {
  cursor: number;
  intro: number;
  final: number;
}

export const VIDEO_SIZES: Record<VideoRatio, [number, number]> = {
  '9:16': [1080, 1920],
  '16:9': [1920, 1080],
  '1:1': [1080, 1080],
};

export function formatPrice(value: number, precision: number): string {
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
}

export function priceBasis(stock: Pick<StockData, 'price_basis' | 'adjusted'>): string {
  return stock.price_basis || (stock.adjusted ? '前复权' : '不复权');
}
