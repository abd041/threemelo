import { parseInput, defaultInput } from './engine.ts';
import type { Library, PrinterProfile, CostInput } from './types.ts';
export const STORAGE_KEY = 'threemelo-print-cost-v1', STORAGE_LIMIT = 20;
export const emptyLibrary = (): Library => ({ version: 1, projects: [], printers: [] });
export function printerFromInput(input: CostInput, id: string, name: string): PrinterProfile {
  const s = parseInput(input);
  return { id, name: name.trim().slice(0, 120) || 'Custom printer', watts: s.watts, purchase: s.purchase, residual: s.residual, lifetime: s.lifetime, maintenanceHour: s.maintenanceHour, replacementHour: s.replacementHour, machineHour: s.machineHour, machineMode: s.machineMode };
}
function record(v: unknown): Record<string, unknown> { if (!v || typeof v !== 'object') throw Error('Invalid saved data.'); return v as Record<string, unknown>; }
function name(v: unknown): string { if (typeof v !== 'string' || !v.trim() || v.length > 120) throw Error('Invalid saved name.'); return v; }
export function parseLibrary(raw: string | null): Library {
  if (raw === null) return emptyLibrary();
  if (raw.length > 500000) throw Error('Saved data exceeds the storage limit.');
  const data = record(JSON.parse(raw));
  if (data.version !== 1 || !Array.isArray(data.projects) || !Array.isArray(data.printers) || data.projects.length > STORAGE_LIMIT || data.printers.length > STORAGE_LIMIT) throw Error('Saved data has an unsupported version or size.');
  const projects = data.projects.map(v => { const p = record(v); return { id: name(p.id), name: name(p.name), input: parseInput(p.input) }; });
  const printers = data.printers.map(v => { const p = record(v), s = defaultInput();
    for (const k of ['watts', 'purchase', 'residual', 'lifetime', 'maintenanceHour', 'replacementHour', 'machineHour', 'machineMode']) Object.assign(s, { [k]: p[k] });
    s.level = 'advanced'; return printerFromInput(s, name(p.id), name(p.name)); });
  if (new Set(projects.map(p => p.id)).size !== projects.length || new Set(printers.map(p => p.id)).size !== printers.length) throw Error('Duplicate saved identifiers.');
  return { version: 1, projects, printers };
}
export function writeLibrary(storage: Pick<Storage, 'setItem'>, library: Library) {
  const serialized = JSON.stringify(library); parseLibrary(serialized); storage.setItem(STORAGE_KEY, serialized);
}
