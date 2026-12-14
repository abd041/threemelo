import {generate,type Model} from '../lib/nameplate/geometry.ts';
import {exportModel} from '../lib/nameplate/export.ts';
import type {Design} from '../lib/nameplate/config.ts';
type Request={id:number;kind:'generate';design:Design;wasmPath:string}|{id:number;kind:'export';revision:number;format:'stl'|'zip'|'3mf'|'glb'};
let model:Model|undefined,revision=0;
let latest:Extract<Request,{kind:'generate'}>|undefined,running=false;
async function build(){if(running)return;running=true;while(latest){const request=latest;latest=undefined;try{const next=await generate(request.design,{wasmPath:request.wasmPath});if(!latest){model=next;revision=request.id;self.postMessage({id:request.id,kind:'model',model});}}catch(e){if(!latest){model=undefined;self.postMessage({id:request.id,kind:'error',message:e instanceof Error?e.message:'Geometry generation failed.'});}}}running=false;}
self.onmessage=async({data:r}:MessageEvent<Request>)=>{
 if(r.kind==='generate'){latest=r;void build();return;}
 try{if(!model||revision!==r.revision||running||latest)throw Error('Design changed. Wait for its validation before exporting.');self.postMessage({id:r.id,kind:'export',blob:await exportModel(model,r.format)});}catch(e){self.postMessage({id:r.id,kind:'error',message:e instanceof Error?e.message:'Export failed.'});}
};
