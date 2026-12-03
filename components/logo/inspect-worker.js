import {validateLithophane} from '../../lib/lithophane/validation.ts';
self.onmessage = ({data}) => { try { const positions = new Float32Array(data.positions), indices = Uint32Array.from({length: positions.length / 3}, (_, i) => i); self.postMessage({report: validateLithophane({positions, indices})}); } catch (error) { self.postMessage({error: error.message}); } };
