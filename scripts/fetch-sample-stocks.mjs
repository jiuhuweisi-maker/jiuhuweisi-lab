/**
 * 一次性抓取真实历史日线样本至 public/data/stocks/，
 * 用于纯静态部署时开箱秒开以及实时代理不可用时的真实数据兜底。
 * 数据来源：腾讯财经 & Yahoo Finance 公开接口，绝不包含模拟数据。
 *
 * 运行：node scripts/fetch-sample-stocks.mjs
 */
import { sampleReturn, previewSample } from './sample-utils.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const SAMPLES = [
  { id: '1.600519', code: '600519', name: '贵州茅台', exchange: '沪市', currency: 'CNY', precision: 2, adjusted: true, symbol: 'sh600519' },
  { id: '116.00700', code: '00700', name: '腾讯控股', exchange: '港股', currency: 'HKD', precision: 3, adjusted: true, symbol: 'hk00700' },
  { id: '0.300750', code: '300750', name: '宁德时代', exchange: '深市 / 北交所', currency: 'CNY', precision: 2, adjusted: true, symbol: 'sz300750' },
  { id: '105.AAPL', code: 'AAPL', name: 'Apple', exchange: '纳斯达克', currency: 'USD', precision: 4, adjusted: false, symbol: 'AAPL' },
  { id: '105.NVDA', code: 'NVDA', name: 'NVIDIA', exchange: '纳斯达克', currency: 'USD', precision: 4, adjusted: false, symbol: 'NVDA' },
];

async function fetchJson(url, referer) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Referer: referer, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

function prevDay(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function fetchTencent(sample) {
  const endpoint = sample.symbol.startsWith('hk') && sample.adjusted ? 'hkfqkline' : 'newfqkline';
  const priceKey = sample.adjusted ? 'qfqday' : 'day';
  const map = new Map();
  let end = '';
  for (let i = 0; i < 6; i += 1) {
    const param = `${sample.symbol},day,,${end},640,${sample.adjusted ? 'qfq' : ''}`;
    const url = `https://web.ifzq.gtimg.cn/appstock/app/${endpoint}/get?param=${param}`;
    const payload = await fetchJson(url, 'https://gu.qq.com/');
    const data = payload?.data?.[sample.symbol] || {};
    const rows = data[priceKey] || (sample.adjusted ? data.day : []) || [];
    if (!rows.length) break;
    let added = 0;
    for (const item of rows) {
      if (!Array.isArray(item) || item.length < 6) continue;
      const day = String(item[0]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
      const nums = item.slice(1, 6).map(Number);
      if (nums.some((n) => !Number.isFinite(n))) continue;
      if (!map.has(day)) {
        map.set(day, [day, ...nums]);
        added += 1;
      }
    }
    if (!added) break;
    const earliest = Array.from(map.keys()).sort()[0];
    end = prevDay(earliest);
  }
  const days = Array.from(map.keys()).sort();
  return {
    id: sample.id,
    code: sample.code,
    name: sample.name,
    exchange: sample.exchange,
    currency: sample.currency,
    precision: sample.precision,
    adjustment_available: true,
    adjusted: sample.adjusted,
    price_basis: sample.adjusted ? '前复权' : '不复权',
    source: '腾讯财经',
    source_url: 'https://gu.qq.com/',
    coverage_note: `内置真实历史日线样本（${days[0]} 至 ${days[days.length - 1]}，共 ${days.length} 个交易日）。`,
    rows: days.map((d) => map.get(d)),
  };
}

async function fetchYahooOrTencent(sample) {
  try {
    const params = new URLSearchParams({
      period1: String(Math.floor(Date.UTC(2016, 0, 1) / 1000)),
      period2: String(Math.floor(Date.now() / 1000)),
      interval: '1d',
      events: 'history',
    });
    const payload = await fetchJson(
      `https://query1.finance.yahoo.com/v8/finance/chart/${sample.symbol}?${params}`,
      'https://finance.yahoo.com/'
    );
    const result = payload?.chart?.result?.[0];
    const timestamps = result?.timestamp || [];
    const quote = result?.indicators?.quote?.[0] || {};
    const map = new Map();
    for (let i = 0; i < timestamps.length; i += 1) {
      const vals = [quote.open?.[i], quote.close?.[i], quote.high?.[i], quote.low?.[i], quote.volume?.[i]];
      if (vals.some((v) => v == null || !Number.isFinite(Number(v)))) continue;
      const day = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
      map.set(day, [day, ...vals.map(Number)]);
    }
    const days = Array.from(map.keys()).sort();
    if (days.length > 50) {
      return {
        id: sample.id,
        code: sample.code,
        name: sample.name,
        exchange: sample.exchange,
        currency: sample.currency,
        precision: sample.precision,
        adjustment_available: false,
        adjusted: false,
        price_basis: '拆股调整',
        source: 'Yahoo Finance',
        source_url: `https://finance.yahoo.com/quote/${sample.symbol}/history/`,
        coverage_note: `内置真实历史日线样本（${days[0]} 至 ${days[days.length - 1]}，共 ${days.length} 个交易日）。`,
        rows: days.map((d) => map.get(d)),
      };
    }
  } catch (err) {
    console.warn(`Yahoo failed for ${sample.symbol}, falling back to Tencent:`, err.message);
  }
  return fetchTencent({ ...sample, symbol: `us${sample.symbol}.OQ`, adjusted: false });
}

async function main() {
  const outDir = join(process.cwd(), 'public', 'data', 'stocks');
  await mkdir(outDir, { recursive: true });
  const index = [];
  for (const sample of SAMPLES) {
    try {
      const data = sample.currency === 'USD'
        ? await fetchYahooOrTencent(sample)
        : await fetchTencent(sample);
      if (!data.rows.length) {
        console.warn(`SKIP ${sample.id}: no rows`);
        continue;
      }
      const filename = `${sample.id}.json`;
      await writeFile(join(outDir, filename), JSON.stringify(data), 'utf-8');
      if (data.id === '1.600519') {
        await writeFile(join(outDir, '1.600519.preview.json'), JSON.stringify(previewSample(data)));
      }
      const first = data.rows[0];
      const last = data.rows[data.rows.length - 1];
      index.push({
        id: data.id,
        code: data.code,
        name: data.name,
        exchange: data.exchange,
        currency: data.currency,
        source: data.source,
        startDate: first[0],
        endDate: last[0],
        count: data.rows.length,
        lastClose: last[2],
        returnPct: sampleReturn(first[2], last[2]),
      });
      console.log(`OK ${sample.id} (${sample.name}): ${data.rows.length} rows [${first[0]} -> ${last[0]}] via ${data.source}`);
    } catch (err) {
      console.error(`FAIL ${sample.id}:`, err.message);
    }
  }
  await writeFile(join(outDir, 'index.json'), JSON.stringify(index, null, 2), 'utf-8');
  console.log(`Wrote index.json with ${index.length} samples.`);
}

main();
