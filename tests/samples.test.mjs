import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sampleReturn, previewSample } from '../scripts/sample-utils.mjs';
const read = id => JSON.parse(readFileSync('public/data/stocks/' + id + '.json'));
test('undefined returns differ from real zero', () => {
  assert.deepEqual([-1,0,80,100,200].map(x => sampleReturn(x,100)), [null,null,25,0,-50]);
});
test('index matches all samples', () => {
  for (const item of read('index')) {
    const {rows} = read(item.id);
    assert.equal(item.returnPct, sampleReturn(rows[0][2], rows.at(-1)[2]));
  }
});
test('preview retains exactly the last 260 sessions', () => {
  const full = read('1.600519'), preview = read('1.600519.preview');
  assert.deepEqual(preview, previewSample(full));
  assert.deepEqual(preview.rows, full.rows.slice(-260));
});
