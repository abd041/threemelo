import { parseSTL, inspect, convertParsed } from '../../lib/stl-obj/geometry.ts';
import { MAX_BYTES } from '../../lib/stl-obj/settings.ts';
import { zipImages } from '../../lib/mug/zip.ts';
import type { Request, Response } from '../../lib/stl-obj/protocol.ts';
const send = (message: Response, transfers: Transferable[] = []) =>
  self.postMessage(message, { transfer: transfers });
self.onmessage = async ({ data }: { data: Request }) => {
  const start = performance.now();
  try {
    if (data.kind === 'zip') {
      if (
        data.files.length > 65535 ||
        data.files.reduce((total, f) => total + f.blob.size + 98 + 2 * f.name.length, 22) > 0xffffffff
      )
        throw Error('The archive exceeds ZIP32 capacity. Download fewer results together.');
      send({ kind: 'progress', stage: 'Packaging ZIP' });
      send({ kind: 'zip', blob: await zipImages(data.files) });
      return;
    }
    if (data.file.size > MAX_BYTES) throw Error('Maximum STL file size is 50 MiB (52,428,800 bytes).');
    send({ kind: 'progress', stage: 'Reading' });
    const buffer = await data.file.arrayBuffer();
    send({ kind: 'progress', stage: 'Validating' });
    if (!/\.stl$/i.test(data.file.name))
      throw Error('Choose a file with an .stl extension. MIME types are not used to identify geometry.');
    send({ kind: 'progress', stage: 'Parsing' });
    const parsed = parseSTL(buffer),
      inspection = inspect(parsed, data.settings, data.topology || parsed.positions.length / 9 <= 10000);
    const transfers: Transferable[] = [
      inspection.original.positions.buffer,
      inspection.planned.positions.buffer,
    ];
    if (data.kind === 'inspect') {
      send({ kind: 'inspection', inspection }, transfers);
      return;
    }
    const { text, ...converted } = convertParsed(parsed, data.settings, (stage) =>
      send({ kind: 'progress', stage }),
    );
    transfers.push(converted.preview.positions.buffer);
    if (converted.preview.normals) transfers.push(converted.preview.normals.buffer);
    send(
      {
        kind: 'result',
        inspection,
        result: {
          ...converted,
          blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
          duration: performance.now() - start,
          settings: data.settings,
        },
      },
      transfers,
    );
  } catch (error) {
    send({
      kind: 'error',
      message:
        error instanceof Error
          ? error.message
          : 'The browser could not process this model. Try a smaller file or a device with more memory.',
    });
  }
};
