export function sampleReturn(first, last) {
  return first > 0 ? Number((((last - first) / first) * 100).toFixed(1)) : null;
}

export function previewSample(data) {
  return { ...data, rows: data.rows.slice(-260) };
}
