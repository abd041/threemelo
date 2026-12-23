import { defaultInput, parseInput } from './engine.ts';
import type { CostInput } from './types.ts';

export type Transfer = { source: 'stl-volume' | 'gcode-viewer'; grams?: number; hours?: number; density?: number; volume?: number };
export const MAX_SHARE_HASH = 2400;

export function transferUrl(data: Transfer) {
  const p = new URLSearchParams({ v: '1', source: data.source });
  for (const key of ['grams', 'hours', 'density', 'volume'] as const) {
    if (data[key] !== undefined && Number.isFinite(data[key])) p.set(key, String(data[key]));
  }
  return '/3d-printing-cost-calculator/#estimate=' + encodeURIComponent(p.toString());
}

export function readTransfer(hash: string): Transfer | null {
  if (!hash.startsWith('#estimate=')) return null;
  if (hash.length > 1000) throw Error('Transferred estimate is too long.');
  const p = new URLSearchParams(decodeURIComponent(hash.slice(10))), source = p.get('source');
  if (p.get('v') !== '1' || !['stl-volume', 'gcode-viewer'].includes(source || '')) throw Error('Unsupported estimate transfer.');
  const out: Transfer = { source: source as Transfer['source'] };
  for (const [key, max] of [['grams', 1e6], ['hours', 100000], ['density', 30], ['volume', 1e12]] as const) {
    if (p.has(key)) {
      const text = p.get(key)!, n = Number(text);
      if (!text.trim() || !Number.isFinite(n) || n < 0 || n > max || (key === 'density' && n < 0.01)) {
        throw Error('Transferred values are outside supported limits.');
      }
      out[key] = n;
    }
  }
  if (out.grams === undefined && out.hours === undefined) throw Error('No usable estimate was transferred.');
  return out;
}

/**
 * Builds a bounded, non-PII shareable URL fragment containing only calculation parameters
 * that differ from defaults (plus materials when non-default). Never encodes project/customer/business names or notes.
 */
export function shareUrl(input: CostInput, origin = ''): string {
  const clean = parseInput(input);
  const def = defaultInput();
  const diff: Record<string, unknown> = { v: 2 };
  const skip = new Set<keyof CostInput>(['project', 'printerName']);
  for (const key of Object.keys(def) as (keyof CostInput)[]) {
    if (skip.has(key)) continue;
    if (key === 'materials') {
      const stripped = clean.materials.map(({ material, grams, priceKg, density, extraGrams }) => ({
        material, grams, priceKg, density, extraGrams,
      }));
      const defStripped = def.materials.map(({ material, grams, priceKg, density, extraGrams }) => ({
        material, grams, priceKg, density, extraGrams,
      }));
      if (JSON.stringify(stripped) !== JSON.stringify(defStripped)) diff.materials = stripped;
    } else if (clean[key] !== def[key]) {
      diff[key] = clean[key];
    }
  }
  const encoded = encodeURIComponent(JSON.stringify(diff));
  const hash = '#share=' + encoded;
  if (hash.length > MAX_SHARE_HASH) throw Error('This estimate has too many custom materials to encode in a share link.');
  return `${origin}/3d-printing-cost-calculator/${hash}`;
}

export function readShare(hash: string): CostInput | null {
  if (!hash.startsWith('#share=')) return null;
  if (hash.length > MAX_SHARE_HASH) throw Error('Shared estimate link exceeds the maximum supported length.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(decodeURIComponent(hash.slice(7)));
  } catch {
    throw Error('Shared estimate link is malformed.');
  }
  if (!parsed || typeof parsed !== 'object' || (parsed as Record<string, unknown>).v !== 2) {
    throw Error('Unsupported shared estimate version.');
  }
  const raw = parsed as Record<string, unknown>;
  const base = defaultInput();
  const allowed = new Set(Object.keys(base).filter(k => k !== 'project' && k !== 'printerName'));
  const candidate: Record<string, unknown> = { ...base, project: 'Shared estimate' };
  for (const [k, v] of Object.entries(raw)) {
    if (!allowed.has(k)) continue;
    if (k === 'materials' && Array.isArray(v)) {
      candidate.materials = v.slice(0, 16).map((m, i) => {
        const row = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
        return {
          id: `material-${i + 1}`,
          material: typeof row.material === 'string' ? row.material.slice(0, 60) : 'PLA',
          color: '',
          grams: row.grams,
          priceKg: row.priceKg,
          density: row.density ?? 1.24,
          extraGrams: row.extraGrams ?? 0,
        };
      });
    } else {
      candidate[k] = v;
    }
  }
  return parseInput(candidate);
}
