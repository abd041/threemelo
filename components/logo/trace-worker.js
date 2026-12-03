import { traceRaster } from '../../lib/logo/trace.mjs';
self.onmessage = ({data}) => {
  try { const result = traceRaster(new Uint8ClampedArray(data.rgba), data.width, data.height, data.options); self.postMessage({svg: result.svg, contours: result.contours, vertices: result.vertices, mask: result.mask, width: data.width, height: data.height}, [result.mask.buffer]); }
  catch (error) { self.postMessage({error: error.message}); }
};
