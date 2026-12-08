import {parseOBJ, prepareOBJ, writeSTL} from '../../lib/obj/geometry.ts';
import {MAX_BYTES, PREVIEW_LIMIT} from '../../lib/obj/settings.ts';
import type {Request, Response} from '../../lib/obj/protocol.ts';
const send=(m:Response,transfer:Transferable[]=[])=>self.postMessage(m,{transfer});
self.onmessage=async({data:r}:{data:Request})=>{
  const start=performance.now(), progress=(message:string,percent?:number)=>send({id:r.id,kind:'progress',message,percent});
  try {
    if(!r.file.size||r.file.size>MAX_BYTES)throw Error('Choose a non-empty OBJ file up to 50 MB (52,428,800 bytes).');
    progress('Reading file locally');
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await r.file.arrayBuffer());
    progress('Parsing and triangulating OBJ');
    const parsed=parseOBJ(text,progress),prepared=prepareOBJ(parsed,r.scale,progress);
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<parsed.positions.length;i++){min[i%3]=Math.min(min[i%3],parsed.positions[i]);max[i%3]=Math.max(max[i%3],parsed.positions[i]);}
    const sourceDimensions=max.map((v,i)=>v-min[i]);
    const blob=r.export?new Blob([writeSTL(prepared.positions,r.format,progress)],{type:'model/stl'}):null;
    // Display all triangles, uniformly centered and normalized for GPU precision.
    // Above the preview budget, retain complete export and textual statistics.
    let preview:Float32Array|null=null;
    const {metrics}=prepared,span=Math.max(...metrics.dimensions),center=metrics.min.map((v,i)=>v+metrics.dimensions[i]/2);
    const previewMetrics={...metrics,min:metrics.min.map((v,i)=>(v-center[i])/span) as MetricsTuple,max:metrics.max.map((v,i)=>(v-center[i])/span) as MetricsTuple};
    if(metrics.triangles<=PREVIEW_LIMIT)preview=Float32Array.from(prepared.positions,(v,i)=>(v-center[i%3])/span);
    progress(r.export?'Preparing download':'Preparing model preview');
    send({id:r.id,kind:'ready',blob,model:{vertices:parsed.vertices,faces:parsed.faces,metrics,health:prepared.health,warnings:prepared.warnings,preview,normals:prepared.normals,previewMetrics,sourceDimensions,duration:performance.now()-start}},[...(preview?[preview.buffer]:[]),...(prepared.normals?[prepared.normals.buffer]:[])]);
  } catch(e){send({id:r.id,kind:'error',message:e instanceof TypeError?'Unable to read this UTF-8 OBJ file. Check its encoding or try another file.':e instanceof Error?e.message:'Conversion failed. Try a smaller polygon mesh.'});}
};
type MetricsTuple=[number,number,number];
