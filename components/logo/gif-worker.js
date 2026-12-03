import {encodeGIF} from '../../lib/logo/gif.mjs';
self.onmessage = ({data}) => { try { self.postMessage({blob: encodeGIF(data.frames.map(b => new Uint8ClampedArray(b)), data.width, data.height, data.delay, data.loop)}); } catch (error) { self.postMessage({error: error.message}); } };
