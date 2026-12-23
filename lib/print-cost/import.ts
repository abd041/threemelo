import { parseSTL, analyze, TOPOLOGY_LIMIT } from '../stl/geometry.ts';
import { decodeBgcodeMetadata } from './bgcode.ts';
import { parseSlicedThreeMf } from './threemf.ts';
import type { ThreeMfImport, PlateImport } from './threemf.ts';

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export type { ThreeMfImport, PlateImport };

export type MeshImport = {
  kind: 'stl';
  volume: number;
  area: number;
  dimensions: number[];
  triangles: number;
  encoding: string;
  warning: string;
};

export type FilamentImport = {
  extruder: number;
  grams?: number;
  lengthMm?: number;
  volumeCm3?: number;
  density?: number;
  diameter?: number;
  material?: string;
  source: string;
};

export type GcodeImport = {
  kind: 'gcode';
  format: 'gcode' | 'bgcode';
  slicer: string;
  seconds?: number;
  timeSource?: string;
  timeConfidence?: 'high' | 'medium' | 'low';
  checksumVerified?: boolean;
  filaments: FilamentImport[];
  warnings: string[];
};

export type ImportResult = MeshImport | GcodeImport | ThreeMfImport;

export type ShellInfillOptions = {
  wallCount: number;
  lineWidthMm: number;
  layerHeightMm: number;
  topBottomLayers: number;
  infillPercent: number;
};

export type ShellInfillEstimate = {
  solidGrams: number;
  lowGrams: number;
  midGrams: number;
  highGrams: number;
  effectiveFraction: number;
};

const valid = (n: number, max: number, min = 0) => Number.isFinite(n) && n >= min && n <= max;

export function parseMesh(buffer: ArrayBuffer): MeshImport {
  if (buffer.byteLength > MAX_FILE_BYTES) throw Error('Choose a file up to 50 MiB.');
  const p = parseSTL(buffer);
  if (p.positions.length / 9 > TOPOLOGY_LIMIT) {
    throw Error('Cost estimation supports up to 100,000 triangles. Use slicer weight for larger meshes.');
  }
  const m = analyze(p.positions);
  if (m.volume === null || m.volume <= 0) throw Error(m.volumeReason + ' Enter slicer weight instead.');
  return {
    kind: 'stl',
    volume: m.volume,
    area: m.area,
    dimensions: m.dimensions,
    triangles: m.triangles,
    encoding: p.encoding,
    warning: m.volumeReason,
  };
}

export function solidWeight(volume: number, unit: 'mm' | 'cm' | 'in', density: number, fraction = 1) {
  if (!valid(volume, 1e24, Number.MIN_VALUE) || !valid(density, 30, 0.01) || !valid(fraction, 1, 0.001) || !['mm', 'cm', 'in'].includes(unit)) {
    throw Error('Choose valid units, density and material fraction.');
  }
  return volume * ({ mm: 0.001, cm: 1, in: 16.387064 }[unit]) * density * fraction;
}

/**
 * Geometrically bounded shell + infill material approximation from closed STL volume & surface area.
 * Always capped at <= 100% solid volume and returns an honest low–high range rather than false precision.
 * Excludes supports, brims, rafts, purge towers, and slicer-specific thin-wall gaps.
 */
export function estimateShellInfillWeight(
  volume: number,
  area: number,
  unit: 'mm' | 'cm' | 'in',
  density: number,
  opts: ShellInfillOptions,
): ShellInfillEstimate {
  if (!valid(volume, 1e24, Number.MIN_VALUE) || !valid(area, 1e24, Number.MIN_VALUE) || !valid(density, 30, 0.01)) {
    throw Error('Invalid STL mesh geometry or material density.');
  }
  const { wallCount, lineWidthMm, layerHeightMm, topBottomLayers, infillPercent } = opts;
  if (
    !valid(wallCount, 20, 1) ||
    !valid(lineWidthMm, 5, 0.1) ||
    !valid(layerHeightMm, 2, 0.04) ||
    !valid(topBottomLayers, 30, 0) ||
    !valid(infillPercent, 100, 0)
  ) {
    throw Error('Enter realistic wall, layer, and infill parameters.');
  }
  const scaleMm = { mm: 1, cm: 10, in: 25.4 }[unit];
  const volumeMm3 = volume * scaleMm ** 3;
  const areaMm2 = area * scaleMm ** 2;
  const solidGrams = volumeMm3 * 0.001 * density;

  if (infillPercent >= 100) {
    return { solidGrams, lowGrams: solidGrams * 0.96, midGrams: solidGrams, highGrams: solidGrams, effectiveFraction: 1 };
  }

  const wallThickness = wallCount * lineWidthMm;
  const topBottomThickness = topBottomLayers * layerHeightMm;
  const avgShellThickness = (2 * wallThickness + topBottomThickness) / 3;
  // 0.85 geometric corner-overlap factor avoids double-counting shell volume along edges.
  const shellVolMm3 = Math.min(volumeMm3, areaMm2 * avgShellThickness * 0.85);
  const interiorVolMm3 = Math.max(0, volumeMm3 - shellVolMm3);
  const effectiveVolMm3 = Math.min(volumeMm3, shellVolMm3 + interiorVolMm3 * (infillPercent / 100));

  const midGrams = effectiveVolMm3 * 0.001 * density;
  const lowGrams = Math.min(solidGrams, Math.max(0, midGrams * 0.85));
  const highGrams = Math.min(solidGrams, midGrams * 1.15);
  return {
    solidGrams,
    lowGrams,
    midGrams,
    highGrams,
    effectiveFraction: volumeMm3 > 0 ? effectiveVolMm3 / volumeMm3 : 0,
  };
}

/** Converts filament length in millimeters to grams given editable diameter (mm) and density (g/cm³). */
export function weightFromLengthMm(lengthMm: number, diameterMm: number, density: number): number {
  if (!valid(lengthMm, 1e10, 0) || !valid(diameterMm, 10, 0.1) || !valid(density, 30, 0.01)) {
    throw Error('Enter valid filament length, diameter, and density.');
  }
  return (lengthMm * Math.PI * (diameterMm / 2) ** 2 / 1000) * density;
}

function parseHumanDuration(raw: string): number | undefined {
  const value = raw.trim();
  const parts = [...value.matchAll(/(\d+(?:\.\d+)?)\s*(d|h|m|s)\b/gi)];
  const residue = value.replace(/(\d+(?:\.\d+)?)\s*(d|h|m|s)\b/gi, '').trim();
  if (!parts.length || residue) return undefined;
  const n = parts.reduce(
    (sum, p) => sum + Number(p[1]) * ({ d: 86400, h: 3600, m: 60, s: 1 }[p[2].toLowerCase()] ?? 0),
    0,
  );
  return valid(n, 360000000) ? n : undefined;
}

/** Metadata-only reader. Deterministic priority prevents model-only time or aggregate totals from overwriting richer fields. */
export function parseGcodeMetadata(text: string, format: 'gcode' | 'bgcode' = 'gcode'): GcodeImport {
  if (!text.trim()) throw Error('This G-code file is empty.');
  if (text.length > MAX_FILE_BYTES) throw Error('Choose a file up to 50 MiB.');
  if (/[\x00-\x08\x0e-\x1f\ufffd]/.test(text)) {
    throw Error('Only plain-text G-code is supported by the text parser. Upload .bgcode files with the .bgcode extension.');
  }

  let slicer = format === 'bgcode' ? 'PrusaSlicer (BGCODE)' : 'Compatible text G-code';
  let seconds: number | undefined;
  let timePriority = 0;
  let timeSource: string | undefined;
  let timeConfidence: 'high' | 'medium' | 'low' | undefined;

  // Separate per-extruder arrays from aggregate totals so totals never overwrite multi-extruder arrays.
  const perExtruder: Record<string, number[]> = {};
  const totals: Record<string, number> = {};
  const configFields: Record<string, number[]> = {};
  const warnings: string[] = [];
  let names: string[] = [];
  let hasGcode = format === 'bgcode';

  const list = (value: string, max: number, min = 0) => {
    const tokens = value.trim().split(/\s*[,;]\s*/);
    if (!tokens.length || tokens.length > 16 || tokens.some(t => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(t))) return undefined;
    const n = tokens.map(Number);
    return n.every(v => valid(v, max, min)) ? n : undefined;
  };

  const recordTime = (value: number, priority: number, source: string, confidence: 'high' | 'medium' | 'low') => {
    if (seconds !== undefined && priority === timePriority && Math.abs(seconds - value) > Math.max(60, seconds * 0.05)) {
      warnings.push(`Conflicting ${source} values found (${Math.round(seconds)}s vs ${Math.round(value)}s); kept the first value.`);
      return;
    }
    if (priority > timePriority) {
      seconds = value;
      timePriority = priority;
      timeSource = source;
      timeConfidence = confidence;
    }
  };

  for (const match of text.matchAll(/[^\r\n]+/g)) {
    const line = match[0].trim();
    if (/^(?:N\d+\s*)?[GMT]\d+/i.test(line)) hasGcode = true;
    if (!line.startsWith(';')) continue;
    const c = line.slice(1).trim();

    for (const name of ['PrusaSlicer', 'OrcaSlicer', 'BambuStudio', 'Bambu Studio', 'Cura', 'SuperSlicer']) {
      if (c.includes(name)) slicer = name === 'BambuStudio' ? 'Bambu Studio' : name;
    }

    // 1. Cura / Marlin TIME:<seconds> (Priority 2)
    const time = /^TIME:\s*(.*)$/i.exec(c);
    if (time) {
      const n = list(time[1], 360000000);
      if (n?.length === 1) recordTime(n[0], 2, 'Slicer TIME header', 'high');
      else warnings.push('Invalid TIME metadata was ignored.');
    }

    // 2. Bambu / Orca total estimated time (Priority 4 — highest: full job incl. prep & swaps)
    const totalEst = /(?:^|;\s*)total estimated time\s*[:=]\s*([^;]+)/i.exec(c);
    if (totalEst) {
      const n = parseHumanDuration(totalEst[1]);
      if (n !== undefined) recordTime(n, 4, 'Total estimated print time', 'high');
      else warnings.push('Invalid total estimated time metadata was ignored.');
    }

    // 3. PrusaSlicer / OrcaSlicer normal mode (Priority 3)
    const normalEst = /^estimated printing time\s*\(normal mode\)\s*[:=]\s*([^;]+)/i.exec(c);
    if (normalEst) {
      const n = parseHumanDuration(normalEst[1]);
      if (n !== undefined) recordTime(n, 3, 'Estimated printing time (normal mode)', 'high');
      else warnings.push('Invalid normal-mode duration metadata was ignored.');
    }

    // 4. Generic estimated printing time (excluding silent mode) (Priority 2)
    const genericEst = /^estimated printing time\s*[:=]\s*([^;]+)/i.exec(c);
    if (genericEst) {
      const n = parseHumanDuration(genericEst[1]);
      if (n !== undefined) recordTime(n, 2, 'Estimated printing time', 'high');
      else warnings.push('Invalid estimated printing time metadata was ignored.');
    }

    // 5. Model-only printing time (Priority 1 — NEVER overwrites full job time!)
    const modelEst = /^(?:^|;\s*)model printing time\s*[:=]\s*([^;]+)/i.exec(c);
    if (modelEst) {
      const n = parseHumanDuration(modelEst[1]);
      if (n !== undefined) recordTime(n, 1, 'Model printing time only (excludes prep/swaps)', 'medium');
      else warnings.push('Invalid model printing time metadata was ignored.');
    }

    // 6. Per-extruder filament usage arrays (NEVER overwritten by aggregate total!)
    const perExt = /^filament\s+used\s*\[(g|mm|cm3|cm\^3)\]\s*[:=]\s*(.*)$/i.exec(c);
    if (perExt) {
      const k = perExt[1].toLowerCase().replace('^', '');
      const values = list(perExt[2], k === 'mm' ? 1e10 : 1e6);
      if (values) perExtruder[k] = values;
      else warnings.push(`Invalid per-extruder filament ${k} metadata was ignored.`);
    }

    // 7. Aggregate totals (or Bambu multi-extruder colon lists) — never overwrite existing per-extruder arrays!
    const agg = /^total filament (?:weight|length|volume|used)\s*\[(g|mm|cm3|cm\^3)\]\s*[:=]\s*(.*)$/i.exec(c);
    if (agg) {
      const k = agg[1].toLowerCase().replace('^', '');
      const values = list(agg[2], k === 'mm' ? 1e10 : 1e6);
      if (values && values.length > 1) {
        if (!perExtruder[k]) perExtruder[k] = values;
      } else if (values?.length === 1) {
        totals[k] = values[0];
      } else {
        warnings.push(`Invalid total filament ${k} metadata was ignored.`);
      }
    }

    // 8. Slicer filament config arrays
    const config = /^filament_(density|diameter|type)\s*=\s*(.*)$/i.exec(c);
    if (config) {
      const k = config[1].toLowerCase();
      if (k === 'type') {
        names = config[2].split(/[;,]/).slice(0, 16).map(n => n.trim().replace(/^"|"$/g, '').slice(0, 80));
      } else {
        const v = list(config[2], k === 'density' ? 30 : 10, 0.01);
        if (v) configFields[k] = v;
        else warnings.push(`Invalid filament ${k} metadata was ignored.`);
      }
    }

    // 9. Cura `;Filament used: 33.532m`
    const cura = /^Filament used:\s*(.*)$/i.exec(c);
    if (cura) {
      const tokens = cura[1].split(',').map(t => /^\s*(\d+(?:\.\d+)?)\s*(mm|m|g)\s*$/i.exec(t));
      if (tokens.length <= 16 && tokens.every(t => t && valid(Number(t[1]), 1e6)) && tokens.every(t => t![2].toLowerCase() === tokens[0]![2].toLowerCase())) {
        const unit = tokens[0]![2].toLowerCase();
        perExtruder[unit === 'g' ? 'g' : 'mm'] = tokens.map(t => Number(t![1]) * (unit === 'm' ? 1000 : 1));
      } else {
        warnings.push('Unrecognized Filament used metadata was ignored.');
      }
    }
  }

  if (!hasGcode && !Object.keys(perExtruder).length && !Object.keys(totals).length && seconds === undefined) {
    throw Error('No recognized G-code commands or usable slicer metadata found.');
  }

  // Reconcile per-extruder arrays against aggregate totals safely without overwriting arrays.
  const effectiveG = perExtruder.g ?? (totals.g !== undefined ? [totals.g] : undefined);
  const effectiveMm = perExtruder.mm ?? (totals.mm !== undefined ? [totals.mm] : undefined);
  const effectiveCm3 = perExtruder.cm3 ?? (totals.cm3 !== undefined ? [totals.cm3] : undefined);

  if (perExtruder.g && totals.g !== undefined) {
    const sumG = perExtruder.g.reduce((a, b) => a + b, 0);
    if (Math.abs(sumG - totals.g) > Math.max(0.2, totals.g * 0.02)) {
      warnings.push(`Per-extruder mass (${sumG.toFixed(2)} g) differs from aggregate total (${totals.g.toFixed(2)} g); per-extruder breakdown was kept.`);
    }
  }

  const count = Math.max(0, effectiveG?.length || 0, effectiveMm?.length || 0, effectiveCm3?.length || 0);
  const filaments: FilamentImport[] = [];
  for (let i = 0; i < count; i++) {
    // Never broadcast one extruder's settings to other extruders.
    const density = configFields.density?.[i];
    const diameter = configFields.diameter?.[i];
    const lengthMm = effectiveMm?.[i];
    const volumeCm3 = effectiveCm3?.[i] ?? (lengthMm !== undefined && diameter !== undefined ? lengthMm * Math.PI * (diameter / 2) ** 2 / 1000 : undefined);
    const explicit = effectiveG?.[i];
    const grams = explicit ?? (volumeCm3 !== undefined && density !== undefined ? volumeCm3 * density : undefined);
    if (grams !== undefined && !valid(grams, 1e6)) {
      warnings.push(`Extruder ${i + 1} has out-of-range mass; enter it manually.`);
      continue;
    }
    const source = explicit !== undefined
      ? (perExtruder.g ? 'Slicer per-extruder grams' : 'Slicer total filament weight')
      : grams !== undefined
        ? 'Calculated from slicer length/volume, diameter and density'
        : lengthMm !== undefined
          ? 'Length reported without density/diameter — convert below or enter grams'
          : 'Mass unavailable: supply slicer grams manually';
    filaments.push({ extruder: i + 1, grams, lengthMm, volumeCm3, density, diameter, material: names[i], source });
  }

  if (timePriority === 1) {
    warnings.push('Only model printing time was found (excludes bed heating, leveling, and filament swaps).');
  }
  if (seconds === undefined) warnings.push('Print duration is unavailable. Your manually entered time will be preserved.');
  if (!filaments.length || filaments.some(f => f.grams === undefined)) {
    warnings.push('Complete material mass is unavailable. Material rows will be preserved until you convert length or supply grams.');
  }

  return {
    kind: 'gcode',
    format,
    slicer,
    seconds,
    timeSource,
    timeConfidence,
    filaments,
    warnings: [...new Set(warnings)],
  };
}

export function parseBgcode(buffer: ArrayBuffer): GcodeImport {
  const decoded = decodeBgcodeMetadata(buffer);
  const parsed = parseGcodeMetadata(decoded.metadataText, 'bgcode');
  if (decoded.producer) {
    if (/PrusaSlicer/i.test(decoded.producer)) parsed.slicer = decoded.producer;
    else if (/OrcaSlicer/i.test(decoded.producer)) parsed.slicer = decoded.producer;
    else parsed.slicer = decoded.producer.slice(0, 60);
  }
  parsed.checksumVerified = decoded.checksumVerified;
  parsed.warnings = [...new Set([...decoded.warnings, ...parsed.warnings])];
  return parsed;
}

export function parseFile(buffer: ArrayBuffer, extension: string): ImportResult {
  if (buffer.byteLength > MAX_FILE_BYTES) throw Error('Choose a file up to 50 MiB.');
  const ext = extension.toLowerCase();
  if (ext === 'stl') return parseMesh(buffer);
  if (ext === 'bgcode') return parseBgcode(buffer);
  if (ext === '3mf') return parseSlicedThreeMf(buffer, text => parseGcodeMetadata(text, 'gcode'));
  if (['gcode', 'gco', 'g'].includes(ext)) return parseGcodeMetadata(new TextDecoder('utf-8').decode(buffer), 'gcode');
  throw Error('Supported local files: .gcode, .gco, .g, .bgcode (Prusa v1), sliced .3mf (Bambu Studio / OrcaSlicer / PrusaSlicer), and .stl.');
}
