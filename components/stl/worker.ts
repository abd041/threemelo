import { parseSTL, analyze, exportGeometry, faceNormals } from '../../lib/stl/geometry.ts';
import type { WorkerRequest, WorkerResponse } from '../../lib/stl/types.ts';
const send = (message: WorkerResponse, transfer: Transferable[] = []) => self.postMessage(message, { transfer });
self.onmessage = (event: MessageEvent<WorkerRequest>) => { try {
    const m = event.data;
    if (m.kind === 'load') {
        send({ kind: 'progress', message: 'Parsing STL…' });
        const parsed = parseSTL(m.buffer);
        send({ kind: 'progress', message: 'Analyzing mesh…' });
        const metrics = analyze(parsed.positions), normals = faceNormals(parsed.positions);
        send({ kind: 'loaded', parsed, metrics, normals }, [parsed.positions.buffer, normals.buffer]);
    }
    else if (m.kind === 'analyze') {
        send({ kind: 'progress', message: 'Analyzing transformed geometry…' });
        send({ kind: 'analyzed', metrics: analyze(m.positions, m.transform, m.topology) });
    }
    else {
        send({ kind: 'progress', message: 'Preparing export…' });
        send({ kind: 'exported', blob: exportGeometry(m.positions, m.transform, m.format) });
    }
}
catch (e) {
    send({ kind: 'error', message: e instanceof Error ? e.message : 'Unable to process this model.' });
} };
