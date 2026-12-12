export type Vec3 = [number, number, number];
export type Unit = 'unitless' | 'mm' | 'cm' | 'm' | 'in';
export type Settings = {
  welding: 'preserve' | 'exact' | 'tolerance';
  tolerance: number;
  normals: 'none' | 'source' | 'flat' | 'smooth';
  source: Unit;
  target: Unit;
  scale: number;
  orientation: 'preserve' | 'z-y' | 'y-z';
  rotation: Vec3;
  position: 'preserve' | 'center' | 'ground';
  up: 'y' | 'z';
  precision: 'auto' | 3 | 4 | 5 | 6 | 8;
  objectName: string;
  filename: string;
  comments: boolean;
};
export const MAX_BYTES = 50 * 1024 * 1024,
  MAX_TRIANGLES = 1_000_000,
  PREVIEW_TRIANGLES = 50_000;
export const defaults = (): Settings => ({
  welding: 'preserve',
  tolerance: 0.001,
  normals: 'none',
  source: 'unitless',
  target: 'unitless',
  scale: 1,
  orientation: 'preserve',
  rotation: [0, 0, 0],
  position: 'preserve',
  up: 'y',
  precision: 'auto',
  objectName: 'ConvertedMesh',
  filename: '',
  comments: true,
});
export const units: Record<Unit, string> = {
  unitless: 'Unspecified',
  mm: 'Millimeters',
  cm: 'Centimeters',
  m: 'Meters',
  in: 'Inches',
};
export function factor(s: Settings) {
  if ((s.source === 'unitless') !== (s.target === 'unitless'))
    throw Error('Choose both source and target units, or leave both unspecified.');
  const mm = { unitless: 1, mm: 1, cm: 10, m: 1000, in: 25.4 };
  const f = (s.scale * mm[s.source]) / mm[s.target];
  if (!Number.isFinite(f) || f <= 0 || f > 1e6)
    throw Error('Combined scale must be positive and at most 1,000,000.');
  return f;
}
export function validate(s: Settings) {
  factor(s);
  if (
    !['preserve', 'exact', 'tolerance'].includes(s.welding) ||
    !['none', 'source', 'flat', 'smooth'].includes(s.normals) ||
    !['preserve', 'z-y', 'y-z'].includes(s.orientation) ||
    !['preserve', 'center', 'ground'].includes(s.position) ||
    !['y', 'z'].includes(s.up)
  )
    throw Error('Invalid conversion option.');
  if (s.precision !== 'auto' && ![3, 4, 5, 6, 8].includes(s.precision)) throw Error('Invalid precision.');
  if (s.rotation.length !== 3 || s.rotation.some((n) => !Number.isFinite(n) || Math.abs(n) > 360000))
    throw Error('Rotation angles must be finite and within ±360,000 degrees.');
  if (s.welding === 'tolerance' && (!Number.isFinite(s.tolerance) || s.tolerance <= 0))
    throw Error('Welding tolerance must be positive and finite.');
}
export function safeName(value: string, ext = 'obj') {
  let name =
    value
      .replace(/\.[a-z0-9]{1,8}$/i, '')
      .replace(/[^a-zA-Z0-9_. -]/g, '_')
      .replace(/\.{2,}/g, '_')
      .replace(/^[ .]+|[ .]+$/g, '')
      .slice(0, 100) || 'model';
  if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(name)) name = 'model_' + name;
  return name + '.' + ext;
}
export function uniqueNames(names: string[]) {
  const used = new Set<string>();
  return names.map((n) => {
    const safe = safeName(n);
    let name = safe,
      i = 2;
    while (used.has(name.toLowerCase())) name = safe.replace(/\.obj$/, '-' + i++ + '.obj');
    used.add(name.toLowerCase());
    return name;
  });
}
export function preset(name: string): Settings {
  const s = defaults();
  if (name === 'optimized') {
    s.welding = 'exact';
    s.comments = false;
  }
  if (name === 'blender') {
    s.welding = 'exact';
    s.normals = 'flat';
    s.up = 'z';
    s.orientation = 'y-z';
  }
  if (name === 'recommended') {
    s.welding = 'exact';
    s.normals = 'flat';
  }
  return s;
}
