export type Transfer = { source: 'stl-volume' | 'gcode-viewer'; grams?: number; hours?: number; density?: number; volume?: number };
export function transferUrl(data: Transfer) {
  const p = new URLSearchParams({ v: '1', source: data.source });
  for (const key of ['grams', 'hours', 'density', 'volume'] as const) if (data[key] !== undefined && Number.isFinite(data[key])) p.set(key, String(data[key]));
  return '/3d-printing-cost-calculator/#estimate=' + encodeURIComponent(p.toString());
}
export function readTransfer(hash: string): Transfer | null {
  if (!hash.startsWith('#estimate=')) return null;
  if (hash.length > 1000) throw Error('Transferred estimate is too long.');
  const p = new URLSearchParams(decodeURIComponent(hash.slice(10))), source = p.get('source');
  if (p.get('v') !== '1' || !['stl-volume', 'gcode-viewer'].includes(source || '')) throw Error('Unsupported estimate transfer.');
  const out: Transfer = { source: source as Transfer['source'] };
  for (const [key, max] of [['grams', 1e6], ['hours', 100000], ['density', 30], ['volume', 1e12]] as const) if (p.has(key)) {
    const text = p.get(key)!, n = Number(text); if (!text.trim() || !Number.isFinite(n) || n < 0 || n > max || (key === 'density' && n < .01)) throw Error('Transferred values are outside supported limits.'); out[key] = n;
  }
  if (out.grams === undefined && out.hours === undefined) throw Error('No usable estimate was transferred.');
  return out;
}
