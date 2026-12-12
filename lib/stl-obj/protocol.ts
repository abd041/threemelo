import type { Settings } from './settings.ts';
import type { Inspection, convertParsed } from './geometry.ts';
export type Result = Omit<ReturnType<typeof convertParsed>, 'text'> & {
  blob: Blob;
  duration: number;
  settings: Settings;
};
export type Request =
  | { kind: 'inspect' | 'convert'; file: File; settings: Settings; topology?: boolean }
  | { kind: 'zip'; files: { name: string; blob: Blob }[] };
export type Response =
  | { kind: 'progress'; stage: string }
  | { kind: 'error'; message: string }
  | { kind: 'inspection'; inspection: Inspection }
  | { kind: 'result'; inspection: Inspection; result: Result }
  | { kind: 'zip'; blob: Blob };
