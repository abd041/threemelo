import { parseSTL, analyze, TOPOLOGY_LIMIT } from '../stl/geometry.ts';
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export type MeshImport = { kind: 'stl'; volume: number; dimensions: number[]; triangles: number; encoding: string; warning: string };
export type FilamentImport = { extruder: number; grams?: number; lengthMm?: number; volumeCm3?: number; density?: number; diameter?: number; material?: string; source: string };
export type GcodeImport = { kind: 'gcode'; slicer: string; seconds?: number; filaments: FilamentImport[]; warnings: string[] };
export type ImportResult = MeshImport | GcodeImport;
const valid = (n: number, max: number, min = 0) => Number.isFinite(n) && n >= min && n <= max;
export function parseMesh(buffer: ArrayBuffer): MeshImport {
  if (buffer.byteLength > MAX_FILE_BYTES) throw Error('Choose a file up to 50 MiB.');
  const p = parseSTL(buffer);
  if (p.positions.length / 9 > TOPOLOGY_LIMIT) throw Error('Cost estimation supports up to 100,000 triangles. Use slicer weight for larger meshes.');
  const m = analyze(p.positions);
  if (m.volume === null || m.volume <= 0) throw Error(m.volumeReason + ' Enter slicer weight instead.');
  return { kind: 'stl', volume: m.volume, dimensions: m.dimensions, triangles: m.triangles, encoding: p.encoding, warning: m.volumeReason };
}
export function solidWeight(volume: number, unit: 'mm' | 'cm' | 'in', density: number, fraction = 1) {
  if (!valid(volume, 1e24, Number.MIN_VALUE) || !valid(density, 30, .01) || !valid(fraction, 1, .001) || !['mm', 'cm', 'in'].includes(unit)) throw Error('Choose valid units, density and material fraction.');
  return volume * ({ mm: .001, cm: 1, in: 16.387064 }[unit]) * density * fraction;
}
/** Metadata-only reader. It never derives time from moves or executes machine instructions. */
export function parseGcodeMetadata(text: string): GcodeImport {
  if (!text.trim()) throw Error('This G-code file is empty.');
  if (text.length > MAX_FILE_BYTES) throw Error('Choose a file up to 50 MiB.');
  if (/[\x00-\x08\x0e-\x1f\ufffd]/.test(text)) throw Error('Only plain-text G-code is supported. Binary G-code and project archives are unsupported.');
  let slicer = 'Compatible text G-code', seconds: number | undefined;
  const fields: Record<string, number[]> = {}, warnings: string[] = [];
  let names: string[] = [], hasGcode = false;
  const list = (value: string, max: number, min = 0) => {
    const tokens = value.trim().split(/\s*[,;]\s*/);
    if (!tokens.length || tokens.length > 16 || tokens.some(t => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(t))) return undefined;
    const n = tokens.map(Number); return n.every(v => valid(v, max, min)) ? n : undefined;
  };
  // Walk lines without building a second array of every movement in a large file.
  for (const match of text.matchAll(/[^\r\n]+/g)) {
    const line = match[0].trim();
    if (/^(?:N\d+\s*)?[GMT]\d+/i.test(line)) hasGcode = true;
    if (!line.startsWith(';')) continue;
    const c = line.slice(1).trim();
    for (const name of ['PrusaSlicer', 'OrcaSlicer', 'BambuStudio', 'Bambu Studio', 'Cura']) if (c.includes(name)) slicer = name;
    const time = /^TIME:\s*(.*)$/i.exec(c);
    if (time) { const n = list(time[1], 360000000); if (n?.length === 1) seconds = n[0]; else warnings.push('Invalid TIME metadata was ignored.'); }
    const human = /(?:^|;\s*)total estimated time\s*[:=]\s*([^;]+)/i.exec(c) || /^(?:estimated printing time\s*(?:\(normal mode\))?|model printing time)\s*[:=]\s*([^;]+)/i.exec(c);
    if (human) {
      const value = human[1].trim(), parts = [...value.matchAll(/(\d+(?:\.\d+)?)\s*(d|h|m|s)\b/gi)];
      const residue = value.replace(/(\d+(?:\.\d+)?)\s*(d|h|m|s)\b/gi, '').trim();
      const n = parts.reduce((sum, p) => sum + Number(p[1]) * ({ d: 86400, h: 3600, m: 60, s: 1 }[p[2].toLowerCase()] ?? 0), 0);
      if (parts.length && !residue && valid(n, 360000000)) seconds = n; else warnings.push('Invalid duration metadata was ignored.');
    }
    const f = /^(?:filament\s+used|total filament (?:weight|length|volume))\s*\[(g|mm|cm3|cm\^3)\]\s*[:=]\s*(.*)$/i.exec(c);
    if (f) { const k = f[1].toLowerCase().replace('^', ''), values = list(f[2], k === 'mm' ? 1e10 : 1e6); if (values) fields[k] = values; else warnings.push(`Invalid filament ${k} metadata was ignored.`); }
    const config = /^filament_(density|diameter|type)\s*=\s*(.*)$/i.exec(c);
    if (config) {
      const k = config[1].toLowerCase();
      if (k === 'type') names = config[2].split(/[;,]/).slice(0, 16).map(n => n.trim().slice(0, 80));
      else { const v = list(config[2], k === 'density' ? 30 : 10, .01); if (v) fields[k] = v; else warnings.push(`Invalid filament ${k} metadata was ignored.`); }
    }
    const cura = /^Filament used:\s*(.*)$/i.exec(c);
    if (cura) {
      const tokens = cura[1].split(',').map(t => /^\s*(\d+(?:\.\d+)?)\s*(mm|m|g)\s*$/i.exec(t));
      if (tokens.length <= 16 && tokens.every(t => t && valid(Number(t[1]), 1e6)) && tokens.every(t => t![2].toLowerCase() === tokens[0]![2].toLowerCase())) {
        const unit = tokens[0]![2].toLowerCase(); fields[unit === 'g' ? 'g' : 'mm'] = tokens.map(t => Number(t![1]) * (unit === 'm' ? 1000 : 1));
      } else warnings.push('Unrecognized Filament used metadata was ignored.');
    }
  }
  if (!hasGcode && !Object.keys(fields).length && seconds === undefined) throw Error('No recognized G-code commands or usable slicer metadata found.');
  const count = Math.max(0, ...['g', 'mm', 'cm3'].map(k => fields[k]?.length || 0));
  const filaments: FilamentImport[] = [];
  for (let i = 0; i < count; i++) {
    // Never broadcast one extruder's settings or a total to every extruder.
    const density = fields.density?.[i], diameter = fields.diameter?.[i], lengthMm = fields.mm?.[i];
    const volumeCm3 = fields.cm3?.[i] ?? (lengthMm !== undefined && diameter !== undefined ? lengthMm * Math.PI * (diameter / 2) ** 2 / 1000 : undefined);
    const explicit = fields.g?.[i], grams = explicit ?? (volumeCm3 !== undefined && density !== undefined ? volumeCm3 * density : undefined);
    if (grams !== undefined && !valid(grams, 1e6)) { warnings.push(`Extruder ${i + 1} has out-of-range mass; enter it manually.`); continue; }
    filaments.push({ extruder: i + 1, grams, lengthMm, volumeCm3, density, diameter, material: names[i], source: explicit !== undefined ? 'Slicer-reported grams' : grams !== undefined ? 'Calculated from slicer volume/length, diameter and density' : 'Mass unavailable: supply slicer grams manually' });
  }
  if (seconds === undefined) warnings.push('Print duration is unavailable. Your manually entered time will be preserved.');
  if (!filaments.length || filaments.some(f => f.grams === undefined)) warnings.push('Complete material mass is unavailable. Material rows will be preserved until you supply the missing grams.');
  return { kind: 'gcode', slicer, seconds, filaments, warnings: [...new Set(warnings)] };
}
export function parseFile(buffer: ArrayBuffer, extension: string): ImportResult {
  if (buffer.byteLength > MAX_FILE_BYTES) throw Error('Choose a file up to 50 MiB.');
  if (extension === 'stl') return parseMesh(buffer);
  if (!['gcode', 'gco', 'g'].includes(extension)) throw Error('Choose STL or plain-text G-code. Binary G-code and archives are not supported.');
  return parseGcodeMetadata(new TextDecoder('utf-8').decode(buffer));
}
