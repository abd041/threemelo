import { parseFile } from '../../lib/print-cost/import.ts';
self.onmessage = ({ data }: MessageEvent<{ id: number; buffer: ArrayBuffer; extension: string }>) => {
  try {
    self.postMessage({ id: data.id, result: parseFile(data.buffer, data.extension) });
  } catch (e) {
    self.postMessage({ id: data.id, error: e instanceof Error ? e.message : 'Unable to read this file.' });
  }
};
