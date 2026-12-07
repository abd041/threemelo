'use client';
import {useImperativeHandle, useRef, useState, type PointerEvent, type Ref} from 'react';
import {containsPoint, rotatedFootprint, signedArea, type Point, type Footprint} from '../../lib/room-geometry';
import {formatLength, roomPoints} from '../../lib/room-planner.mjs';

interface Item extends Footprint { id:string; name:string; color:string; type:string; locked:boolean }
interface Opening { id:string; wall:number; offset:number; width:number; kind:string; type:string; flip:boolean }
interface Project { points:Point[]; items:Item[]; openings:Opening[]; units:string; showGrid:boolean; showMeasures:boolean; grid:number; floor:string; wall:string; wallThickness:number }
interface Props {
  ref?:Ref<{fit:(focus?:boolean)=>void;zoom:(factor:number)=>void}>;
  project:Project; selected:string[]; mode:string; measuring:boolean;
  onSelect:(id:string|null,shift?:boolean)=>void;
  onDrag:(id:string,change:{mode:string;dx:number;dz:number;shift:boolean})=>void;
  onEnd:(id:string,cancelled?:boolean)=>void; onMeasure:(distance:number)=>void;
}
/** Independent SVG renderer; project data is shared with the Three.js view. */
export default function FloorPlan({ref,project,selected,mode,measuring,onSelect,onDrag,onEnd,onMeasure}:Props) {
  const svg=useRef<SVGSVGElement>(null);
  const drag=useRef<{id:string;start:Point;pan?:Point;client:{x:number;y:number}}|null>(null);
  const [zoom,setZoom]=useState(1),[pan,setPan]=useState<Point>({x:0,z:0});
  const [measure,setMeasure]=useState<Point[]>([]);
  const points=roomPoints(project) as Point[];
  const all=[...points,...project.items.flatMap(rotatedFootprint)];
  const minX=Math.min(...all.map(p=>p.x)),maxX=Math.max(...all.map(p=>p.x));
  const minZ=Math.min(...all.map(p=>p.z)),maxZ=Math.max(...all.map(p=>p.z));
  // Bounds follow the room, not each drag; otherwise moving an object moves the camera.
  const base=useRef({x:minX-0.6,z:minZ-0.6,w:maxX-minX+1.2,h:maxZ-minZ+1.2});
  const view={x:base.current.x+pan.x,z:base.current.z+pan.z,w:base.current.w/zoom,h:base.current.h/zoom};
  function fit(focus=false) {
    const selectedPoints=project.items.filter(i=>selected.includes(i.id)).flatMap(rotatedFootprint);
    const ps=focus&&selectedPoints.length?selectedPoints:all;
    const x=Math.min(...ps.map(p=>p.x)),z=Math.min(...ps.map(p=>p.z));
    base.current={x:x-0.6,z:z-0.6,w:Math.max(...ps.map(p=>p.x))-x+1.2,h:Math.max(...ps.map(p=>p.z))-z+1.2};
    setZoom(1);setPan({x:0,z:0});
  }
  useImperativeHandle(ref,()=>({fit,zoom:factor=>setZoom(z=>Math.min(8,Math.max(0.3,z*factor)))}));
  function point(event:PointerEvent<SVGElement>):Point {
    const matrix=svg.current?.getScreenCTM();
    if(!matrix) return {x:0,z:0};
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    return {x:p.x,z:p.y};
  }
  function down(event:PointerEvent<SVGElement>,id:string|null=null) {
    if(event.button!==0 && event.button!==1) return;
    event.stopPropagation();
    const start=point(event);
    if(measuring) {
      const next=measure.length===1?[measure[0],start]:[start]; setMeasure(next);
      if(next.length===2) onMeasure(Math.hypot(next[1].x-next[0].x,next[1].z-next[0].z));
      return;
    }
    if(!id||!selected.includes(id)||event.shiftKey) onSelect(id,event.shiftKey);
    const item=project.items.find(i=>i.id===id);
    if(item?.locked || (id&&!item)) return;
    drag.current={id:id||'',start,pan:id?undefined:{...pan},client:{x:event.clientX,y:event.clientY}};
    svg.current?.setPointerCapture(event.pointerId);
  }
  function move(event:PointerEvent<SVGSVGElement>) {
    const current=drag.current; if(!current)return;
    if(current.pan) {
      const matrix=svg.current?.getScreenCTM(); if(!matrix)return;
      setPan({x:current.pan.x-(event.clientX-current.client.x)/matrix.a,z:current.pan.z-(event.clientY-current.client.y)/matrix.d});
    } else { const now=point(event); onDrag(current.id,{mode,dx:now.x-current.start.x,dz:now.z-current.start.z,shift:event.shiftKey}); }
  }
  function end(event:PointerEvent<SVGSVGElement>) {
    const current=drag.current; drag.current=null;
    if(current?.id) onEnd(current.id,event.type==='pointercancel');
    if(svg.current?.hasPointerCapture(event.pointerId))svg.current.releasePointerCapture(event.pointerId);
  }
  const path=(ps:Point[])=>ps.map(p=>`${p.x},${p.z}`).join(' ');
  return <div className="rp-plan">
    <div className="rp-plan-controls"><button type="button" onClick={()=>setZoom(z=>Math.min(8,z*1.2))}>Plan zoom in</button><button type="button" onClick={()=>setZoom(z=>Math.max(0.3,z/1.2))}>Plan zoom out</button><button type="button" onClick={()=>{base.current={x:minX-0.6,z:minZ-0.6,w:maxX-minX+1.2,h:maxZ-minZ+1.2};setZoom(1);setPan({x:0,z:0});}}>Fit plan</button></div>
    <svg ref={svg} role="img" aria-label="Interactive 2D floor plan" viewBox={`${view.x} ${view.z} ${view.w} ${view.h}`} onPointerDown={e=>down(e)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <defs><pattern id="rp-plan-grid" width={project.grid} height={project.grid} patternUnits="userSpaceOnUse"><path d={`M ${project.grid} 0 H 0 V ${project.grid}`} fill="none" stroke="#b4aea4" strokeWidth="0.008"/></pattern></defs>
      <polygon points={path(points)} fill={project.floor} stroke={project.wall} strokeWidth={project.wallThickness}/>
      {project.showGrid&&<polygon points={path(points)} fill="url(#rp-plan-grid)"/>}
      {[...project.items].sort((a,b)=>(a.type.startsWith('rug')?-1:0)-(b.type.startsWith('rug')?-1:0)).map(item=>{
        const selectedItem=selected.includes(item.id), outside=!rotatedFootprint(item).every(p=>containsPoint(p,points));
        return <g key={item.id} onPointerDown={e=>down(e,item.id)} style={{cursor:item.locked?'not-allowed':'move'}}>
          <polygon points={path(rotatedFootprint(item))} fill={item.color} fillOpacity={item.type.startsWith('rug')?0.45:0.9} stroke={selectedItem?'#6d28d9':outside?'#9a3412':'#4b4138'} strokeWidth={selectedItem?0.045:0.015}><title>{item.name}{item.locked?' (locked)':''}</title></polygon>
          <g transform={`translate(${item.x} ${item.z}) rotate(${item.rotation||0})`} fill="none" stroke="#f8f5ef" strokeWidth="0.02">
            {/bed/.test(item.type)&&<rect x={-item.width*0.4} y={-item.depth*0.42} width={item.width*0.8} height={item.depth*0.2}/>}
            {/sofa|chair/.test(item.type)&&<path d={`M ${-item.width*0.4} ${item.depth*0.35} V ${-item.depth*0.35} H ${item.width*0.4} V ${item.depth*0.35}`}/>}
          </g>
          <text x={item.x} y={item.z+0.04} fontSize={Math.min(0.12,item.width/Math.max(item.name.length,1)*1.4)} textAnchor="middle" fill="#191613" stroke="#fff" strokeWidth="0.008" paintOrder="stroke">{item.name}</text>
          {selectedItem&&rotatedFootprint(item).map((p,i)=><circle key={i} cx={p.x} cy={p.z} r={0.035} fill="#fff" stroke="#6d28d9" strokeWidth="0.02"/>)}
        </g>;
      })}
      {project.openings.map(o=>{
        const a=points[o.wall],b=points[(o.wall+1)%points.length]; if(!a||!b)return null;
        const angle=Math.atan2(b.z-a.z,b.x-a.x),x=a.x+Math.cos(angle)*o.offset,z=a.z+Math.sin(angle)*o.offset;
        const direction=Math.sign(signedArea(points))*(o.flip?-1:1);
        return <g key={o.id} transform={`translate(${x} ${z}) rotate(${angle*180/Math.PI})`} onPointerDown={e=>down(e,o.id)}>
          <path d={`M 0 0 H ${o.width}`} stroke={o.kind==='window'?'#256b91':project.floor} strokeWidth={project.wallThickness+0.01}/>
          {o.kind==='door'&&o.type!=='door-sliding'&&<path d={`M ${o.width} 0 A ${o.width} ${o.width} 0 0 ${direction>0?1:0} 0 ${direction*o.width} L 0 0`} fill="none" stroke="#6b4527" strokeWidth="0.02"/>}
        </g>;
      })}
      {project.showMeasures&&points.map((a,i)=>{const b=points[(i+1)%points.length];return <text key={i} x={(a.x+b.x)/2} y={(a.z+b.z)/2-0.13} fontSize="0.12" textAnchor="middle" fill="#17212c" stroke="#fff" strokeWidth="0.035" paintOrder="stroke">{formatLength(Math.hypot(b.x-a.x,b.z-a.z),project.units)}</text>;})}
      {measure.length===2&&<><line x1={measure[0].x} y1={measure[0].z} x2={measure[1].x} y2={measure[1].z} stroke="#006b60" strokeWidth="0.025"/><text x={(measure[0].x+measure[1].x)/2} y={(measure[0].z+measure[1].z)/2} fontSize="0.14" fill="#003e37" stroke="#fff" strokeWidth="0.03" paintOrder="stroke">{formatLength(Math.hypot(measure[1].x-measure[0].x,measure[1].z-measure[0].z),project.units)}</text></>}
    </svg>
  </div>;
}
