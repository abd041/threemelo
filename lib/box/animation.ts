import type { BoxEngine } from './engine.ts';
import type { Config } from './config.ts';
export async function turntable(engine: BoxEngine, c: Config, options: {
    format: 'gif' | 'webm';
    fps: number;
    duration: number;
    size: number;
    direction: number;
}, signal: AbortSignal, progress: (v: number) => void) {
    const { format, fps, duration, direction } = options, size = Math.min(format === 'gif' ? 384 : 720, options.size), frames = fps * duration;
    if (![8, 12].includes(fps) || ![2, 4, 6].includes(duration) || frames > 72 || ![256, 384, 512, 720].includes(size))
        throw Error('Unsupported animation settings.');
    const output = document.createElement('canvas');
    output.width = output.height = size;
    const ctx = output.getContext('2d', { willReadFrequently: format === 'gif' })!, data: ArrayBuffer[] = [], chunks: Blob[] = [];
    let worker: Worker | undefined, recorder: MediaRecorder | undefined, stream: MediaStream | undefined;
    const stop = () => { worker?.terminate(); if (recorder && recorder.state !== 'inactive')
        recorder.stop(); };
    signal.addEventListener('abort', stop);
    try {
        let result: Promise<Blob> | undefined;
        if (format === 'webm') {
            const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t));
            if (!type || !output.captureStream)
                throw Error('WebM recording is unavailable. Choose GIF.');
            stream = output.captureStream(fps);
            recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4000000 });
            result = new Promise<Blob>((resolve, reject) => { recorder!.ondataavailable = e => { if (e.data.size)
                chunks.push(e.data); }; recorder!.onerror = () => reject(Error('Video recording failed. Try GIF.')); recorder!.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' })); });
        }
        for (let i = 0; i < frames; i++) {
            signal.throwIfAborted();
            if (document.hidden)
                throw Error('Keep this tab visible while recording. Please try again.');
            const start = performance.now(), blob = await engine.exportImage({ ...c.export, width: size, height: size, format: 'png', transparent: false }, undefined, signal, i / frames * Math.PI * 2 * direction), image = await createImageBitmap(blob);
            ctx.drawImage(image, 0, 0);
            image.close();
            if (format === 'gif')
                data.push(ctx.getImageData(0, 0, size, size).data.buffer as ArrayBuffer);
            else if (i === 0)
                recorder!.start();
            progress((i + 1) / frames * .9);
            await new Promise(r => setTimeout(r, format === 'webm' ? Math.max(0, 1000 / fps - (performance.now() - start)) : 0));
        }
        signal.throwIfAborted();
        if (format === 'webm') {
            recorder!.stop();
            const blob = await result!;
            if (!blob.size)
                throw Error('The browser produced an empty video.');
            return blob;
        }
        worker = new Worker(new URL('../../components/logo/gif-worker.js', import.meta.url));
        return await new Promise<Blob>((resolve, reject) => { const cancelled = () => reject(new DOMException('Cancelled', 'AbortError')); signal.addEventListener('abort', cancelled, { once: true }); worker!.onmessage = e => { signal.removeEventListener('abort', cancelled); if (e.data.error)
            reject(Error(e.data.error));
        else
            resolve(e.data.blob); }; worker!.onerror = () => { signal.removeEventListener('abort', cancelled); reject(Error('Animation encoding failed.')); }; worker!.postMessage({ frames: data, width: size, height: size, delay: Math.round(100 / fps), loop: true }, data); });
    }
    finally {
        signal.removeEventListener('abort', stop);
        stop();
        stream?.getTracks().forEach(t => t.stop());
        output.width = output.height = 1;
    }
}
