// Legacy entry point retained for direct worker consumers.
import {convertOBJ} from '../lib/obj-to-stl.mjs';
self.onmessage=({data})=>{try{const result=convertOBJ(data.text,data);self.postMessage(result,result.data instanceof ArrayBuffer?[result.data]:[]);}catch{self.postMessage({error:'OBJ conversion failed. Check polygon geometry and scale.'});}};
