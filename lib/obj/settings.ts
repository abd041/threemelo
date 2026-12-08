export const MAX_BYTES = 50 * 1024 * 1024;
export const MAX_TRIANGLES = 1_000_000;
export const MAX_VERTICES = 1_000_000;
export const PREVIEW_LIMIT = 200_000;
export const DIAGNOSTICS_LIMIT = 100_000;
export const MAX_OUTPUT_BYTES = 128 * 1024 * 1024;
export const units = {unitless: 'Unitless / preserve coordinates', mm: 'Millimeters', cm: 'Centimeters', m: 'Meters', in: 'Inches', ft: 'Feet'};
export type Unit = keyof typeof units;
export type Format = 'binary' | 'ascii';
export function scaleFactor(source: Unit, target: Unit, custom: number) {
  if (!Number.isFinite(custom) || custom <= 0) throw Error('Enter a positive, finite scale factor.');
  if (!(source in units) || !(target in units)) throw Error('Choose valid units.');
  if ((source === 'unitless') !== (target === 'unitless')) throw Error('Choose both source and target units, or preserve both.');
  const mm = {unitless: 1, mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8};
  const factor = custom * (mm[source] / mm[target]);
  if (!Number.isFinite(factor) || factor <= 0) throw Error('The combined scale is outside the supported numeric range.');
  return factor;
}
export function outputName(value: string) {
  let name = value.normalize('NFKC').replace(/\.(obj|stl)$/i, '').replace(/[^a-zA-Z0-9 _.-]/g, '_').replace(/^[. ]+|[. ]+$/g, '').slice(0, 100).trim();
  if (!name || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = 'model';
  return name + '.stl';
}
export const sampleOBJ = `# ThreeMelo 20-coordinate-unit cube with outward winding
o Sample_cube
v 0 0 0
v 20 0 0
v 20 20 0
v 0 20 0
v 0 0 20
v 20 0 20
v 20 20 20
v 0 20 20
f 1 4 3 2
f 5 6 7 8
f 1 2 6 5
f 4 8 7 3
f 1 5 8 4
f 2 3 7 6
`;
