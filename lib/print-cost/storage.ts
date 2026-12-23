import { parseInput, defaultInput } from './engine.ts';
import type { Library, PrinterProfile, CostInput, BusinessHeader } from './types.ts';

export const STORAGE_KEY = 'threemelo-print-cost-v1';
export const STORAGE_LIMIT = 30;
export const MAX_STORAGE_BYTES = 500000;

export const emptyLibrary = (): Library => ({ version: 1, projects: [], printers: [] });

export function printerFromInput(input: CostInput, id: string, name: string): PrinterProfile {
  const s = parseInput(input);
  return {
    id,
    name: name.trim().slice(0, 120) || 'Custom printer',
    technology: s.technology,
    watts: s.watts,
    purchase: s.purchase,
    residual: s.residual,
    lifetime: s.lifetime,
    maintenanceHour: s.maintenanceHour,
    replacementHour: s.replacementHour,
    machineHour: s.machineHour,
    machineMode: s.machineMode,
  };
}

function record(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object') throw Error('Invalid saved data.');
  return v as Record<string, unknown>;
}
function name(v: unknown): string {
  if (typeof v !== 'string' || !v.trim() || v.length > 120) throw Error('Invalid saved name.');
  return v;
}
function parseBusinessHeader(v: unknown): BusinessHeader | undefined {
  if (v === undefined) return undefined;
  const r = record(v);
  const business = typeof r.business === 'string' ? r.business.slice(0, 120) : '';
  const referencePrefix = typeof r.referencePrefix === 'string' ? r.referencePrefix.slice(0, 40) : '';
  const defaultNotes = typeof r.defaultNotes === 'string' ? r.defaultNotes.slice(0, 600) : '';
  if (!business && !referencePrefix && !defaultNotes) return undefined;
  return { business, referencePrefix, defaultNotes };
}

export function parseLibrary(raw: string | null): Library {
  if (raw === null) return emptyLibrary();
  if (raw.length > MAX_STORAGE_BYTES) throw Error('Saved data exceeds the storage limit.');
  const data = record(JSON.parse(raw));
  if (
    data.version !== 1 ||
    !Array.isArray(data.projects) ||
    !Array.isArray(data.printers) ||
    data.projects.length > STORAGE_LIMIT ||
    data.printers.length > STORAGE_LIMIT
  ) {
    throw Error('Saved data has an unsupported version or size.');
  }
  const projects = data.projects.map(v => {
    const p = record(v);
    const out: Library['projects'][number] = { id: name(p.id), name: name(p.name), input: parseInput(p.input) };
    if (typeof p.savedAt === 'string' && p.savedAt.length <= 40) out.savedAt = p.savedAt;
    return out;
  });
  const printers = data.printers.map(v => {
    const p = record(v), s = defaultInput();
    for (const k of ['technology', 'watts', 'purchase', 'residual', 'lifetime', 'maintenanceHour', 'replacementHour', 'machineHour', 'machineMode']) {
      if (k in p && p[k] !== undefined) Object.assign(s, { [k]: p[k] });
    }
    s.level = 'advanced';
    return printerFromInput(s, name(p.id), name(p.name));
  });
  if (new Set(projects.map(p => p.id)).size !== projects.length || new Set(printers.map(p => p.id)).size !== printers.length) {
    throw Error('Duplicate saved identifiers.');
  }
  const businessHeader = parseBusinessHeader(data.businessHeader);
  return businessHeader ? { version: 1, projects, printers, businessHeader } : { version: 1, projects, printers };
}

export function writeLibrary(storage: Pick<Storage, 'setItem'>, library: Library) {
  const serialized = JSON.stringify(library);
  parseLibrary(serialized);
  storage.setItem(STORAGE_KEY, serialized);
}

/** Export a validated backup JSON string (never contains customer PII). */
export function exportLibraryJson(library: Library): string {
  const clean = parseLibrary(JSON.stringify(library));
  return JSON.stringify(clean, null, 2);
}

/** Merge or replace library from imported JSON backup string. */
export function importLibraryJson(raw: string, existing: Library, mode: 'merge' | 'replace' = 'merge'): Library {
  const incoming = parseLibrary(raw);
  if (mode === 'replace') return incoming;
  const projectMap = new Map(existing.projects.map(p => [p.id, p]));
  for (const p of incoming.projects) projectMap.set(p.id, p);
  const printerMap = new Map(existing.printers.map(p => [p.id, p]));
  for (const p of incoming.printers) printerMap.set(p.id, p);
  const merged: Library = {
    version: 1,
    projects: [...projectMap.values()].slice(0, STORAGE_LIMIT),
    printers: [...printerMap.values()].slice(0, STORAGE_LIMIT),
    ...(incoming.businessHeader || existing.businessHeader ? { businessHeader: incoming.businessHeader ?? existing.businessHeader } : {}),
  };
  return parseLibrary(JSON.stringify(merged));
}
