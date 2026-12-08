import { parseFile } from '../../lib/print-cost/import.ts';
self.onmessage = (event: MessageEvent<{ buffer: ArrayBuffer; extension: string }>) => {
  try { self.postMessage({ result: parseFile(event.data.buffer, event.data.extension) }); }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : 'File processing failed.' }); }
};
