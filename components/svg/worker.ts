import {convert,exportSTL} from '../../lib/svg/geometry.ts';
import type {Request,Response,Result} from '../../lib/svg/config.ts';
let current:Result|null=null;
const send=(data:Response)=>self.postMessage(data);
self.onmessage=(event:MessageEvent<Request>)=>{
  try {
    if(event.data.kind==='convert'){
      current=null;send({kind:'progress',message:'Resolving outlines, extruding and checking mesh…'});
      current=convert(event.data.svg,event.data.settings,event.data.autoSize);
      // Keep the worker's copy for serialization; transfer only the preview copy.
      const result={...current,positions:current.positions.slice()};
      self.postMessage({kind:'result',result}, {transfer:[result.positions.buffer]});
    } else {if(!current)throw Error('Generate a valid model before exporting.');send({kind:'export',blob:exportSTL(current,event.data.format)});}
  } catch(error){send({kind:'error',message:error instanceof Error?error.message:'Conversion failed. Prepare the SVG again.'});}
};
