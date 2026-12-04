import {analyze,identity} from '../stl/geometry.ts';
import type {AnalysisMesh} from './scene.ts';
export function analyzeMeshes(meshes:AnalysisMesh[]){
  if(!meshes.length)throw Error('No visible meshes to analyze.');
  const results=meshes.map(m=>analyze(m.positions,identity(),true));
  let overlap=false;for(let i=0;i<meshes.length;i++)for(let j=i+1;j<meshes.length;j++)if([0,1,2].every(a=>Math.min(meshes[i].max[a],meshes[j].max[a])-Math.max(meshes[i].min[a],meshes[j].min[a])>Math.max(meshes[i].max[a]-meshes[i].min[a],meshes[j].max[a]-meshes[j].min[a])*1e-9))overlap=true;
  const closed=results.some(r=>!r.diagnostics)?null:results.every(r=>r.diagnostics?.closed),valid=results.every(r=>r.volume!==null)&&!overlap;
  return {area:results.reduce((v,r)=>v+r.area,0),volume:valid?results.reduce((v,r)=>v+r.volume!,0):null,closed,degenerate:results.reduce((v,r)=>v+r.degenerate,0),uniqueVertices:results.every(r=>r.diagnostics)?results.reduce((v,r)=>v+r.diagnostics!.uniqueVertices,0):null,
    reason:overlap?'Volume unavailable: mesh bounding boxes overlap; overlap and cavities are not resolved.':!valid?results.find(r=>r.volume===null)?.volumeReason:'Topology-qualified estimate. Self-intersections are not tested; separate mesh volumes are summed.',meshes:meshes.length};
}
export type Analysis=ReturnType<typeof analyzeMeshes>;
