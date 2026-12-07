import {DOMParser} from '@xmldom/xmldom';
import ClipperLib from 'clipper-lib';
import {SVGLoader} from 'three/addons/loaders/SVGLoader.js';
import {Shape,Path,Vector2,ExtrudeGeometry} from 'three';
import {analyze,exportGeometry,identity} from '../stl/geometry.ts';
import {limits,validateSettings,type Settings,type Result} from './config.ts';
import {sanitizeSVG} from './sanitize.ts';
import {conformEdges} from './topology.ts';

// SVGLoader needs a DOM parser, but no layout or WebGL. Only the worker/Node module
// gets this XML-only implementation. The browser's native DOMParser is untouched.
if(typeof globalThis.DOMParser==='undefined')Object.defineProperty(globalThis,'DOMParser',{value:DOMParser,configurable:true});
type IntPoint = {X:number;Y:number};
type Ring = IntPoint[];
const SCALE=100000; // Quantize planar Boolean input to 0.00001 mm.
function union(paths:Ring[],rule:number) {
  const clipper=new ClipperLib.Clipper();clipper.StrictlySimple=true;
  clipper.AddPaths(paths,ClipperLib.PolyType.ptSubject,true);
  const tree=new ClipperLib.PolyTree();
  if(!clipper.Execute(ClipperLib.ClipType.ctUnion,tree,rule,rule))throw Error('Polygon union failed. Simplify the SVG or disable merging to inspect the original shapes.');
  return tree;
}
function treeShapes(tree:ClipperLib.PolyTree):Shape[] {
  const shapes:Shape[]=[];
  const path=(ring:Ring)=>ring.map(p=>new Vector2(p.X/SCALE,p.Y/SCALE));
  function visit(node:ClipperLib.PolyNode){
    if(!node.IsHole()&&node.Contour().length>=3){const shape=new Shape(path(node.Contour()));shape.holes=node.Childs().filter(n=>n.IsHole()).map(n=>new Path(path(n.Contour())));shapes.push(shape);}
    node.Childs().forEach(visit);
  }
  tree.Childs().forEach(visit);return shapes;
}
export function diagnose(p:Float32Array){
  if(!p.length||p.length%9||p.some(n=>!Number.isFinite(n)))throw Error('An invalid or empty mesh was detected. Prepare the SVG again before exporting.');
  const metrics=analyze(p),tol=metrics.diagnostics?.tolerance||1e-7,faces=new Set<string>();let duplicates=0;
  for(let i=0;i<p.length;i+=9){const verts=[];for(let j=0;j<9;j+=3)verts.push([0,1,2].map(k=>Math.round((p[i+j+k]-metrics.min[k])/tol)).join(','));const key=verts.sort().join('|');if(faces.has(key))duplicates++;faces.add(key);}
  return {metrics,duplicates};
}
export function convert(svg:string,settings:Settings,autoSize=false):Result {
  const s={...settings};
  const start=performance.now();validateSettings(s);const source=sanitizeSVG(svg),warnings=[...source.warnings];
  const parsed=new SVGLoader().parse(source.svg);
  const records:{rings:Vector2[][];rule:number}[]=[];let count=0;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const path of parsed.paths){
    const style=path.userData?.style;
    if(style?.fill==='none'||style?.fillOpacity===0||style?.opacity===0||style?.display==='none'||style?.visibility==='hidden')continue;
    const rings=path.subPaths.map(p=>p.getPoints(s.detail));
    for(const ring of rings){count+=ring.length;for(const p of ring){if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>1e9||Math.abs(p.y)>1e9)throw Error('Transformed coordinates are too large or invalid.');minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);}}
    if(count>limits.points)throw Error('Too many sampled points (maximum 24,000). Lower curve resolution or simplify the SVG.');
    records.push({rings,rule:style?.fillRule==='evenodd'?ClipperLib.PolyFillType.pftEvenOdd:ClipperLib.PolyFillType.pftNonZero});
  }
  if(!(maxX>minX&&maxY>minY))throw Error('No filled area found. Convert text and strokes to closed filled paths.');
  if(autoSize&&s.locked){s.height=s.width*(maxY-minY)/(maxX-minX);if(s.height>300){s.width*=300/s.height;s.height=300;}s.width=Number(s.width.toFixed(4));s.height=Number(s.height.toFixed(4));validateSettings(s);}
  const sx=s.width/(maxX-minX),sy=s.height/(maxY-minY),groups:Ring[][]=[];
  for(const {rings,rule} of records){
    const scaled=rings.map(r=>r.map(p=>({X:Math.round((p.x-minX)*sx*SCALE),Y:Math.round((maxY-p.y)*sy*SCALE)})));
    const resolved=ClipperLib.Clipper.PolyTreeToPaths(union(scaled,rule));
    groups.push(s.simplify?ClipperLib.Clipper.CleanPolygons(resolved,s.simplify*SCALE):resolved);
  }
  let shapes:Shape[];
  if(s.merge)shapes=treeShapes(union(groups.flat(),ClipperLib.PolyFillType.pftNonZero));
  else {shapes=groups.flatMap(g=>treeShapes(union(g,ClipperLib.PolyFillType.pftNonZero)));if(groups.length>1)warnings.push('Merging is off. Separate filled shapes may overlap and contain internal walls. Volume is withheld.');}
  if(!shapes.length)throw Error('No solid outline remains after fill-rule resolution. Check the SVG or reduce simplification.');
  const chunks:Float32Array[]=[];let length=0;
  for(const shape of shapes){
    const g=new ExtrudeGeometry(shape,{depth:s.depth,steps:1,bevelEnabled:false,curveSegments:1});
    try {const raw=g.getAttribute('position').array;const clean:number[]=[];
      for(let i=0;i<raw.length;i+=9){const ax=raw[i+3]-raw[i],ay=raw[i+4]-raw[i+1],az=raw[i+5]-raw[i+2],bx=raw[i+6]-raw[i],by=raw[i+7]-raw[i+1],bz=raw[i+8]-raw[i+2];if(Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)>1e-12)for(let j=0;j<9;j++)clean.push(raw[i+j]);}
      const p=new Float32Array(clean);chunks.push(p);length+=p.length;if(length/9>limits.triangles)throw Error('Model exceeds 95,000 triangles. Lower detail or simplify the artwork.');
    }finally{g.dispose();}
  }
  let positions:Float32Array=new Float32Array(length);let offset=0;for(const c of chunks){positions.set(c,offset);offset+=c.length;}
  // Normalize the actual post-union bounds, so simplification cannot silently change requested dimensions.
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<length;i+=3){x0=Math.min(x0,positions[i]);x1=Math.max(x1,positions[i]);y0=Math.min(y0,positions[i+1]);y1=Math.max(y1,positions[i+1]);}
  for(let i=0;i<length;i+=3){const x=(positions[i]-x0)*s.width/(x1-x0)-(s.center?s.width/2:0),y=(positions[i+1]-y0)*s.height/(y1-y0)-(s.center?s.height/2:0),z=positions[i+2]-(s.ground?0:s.depth/2);positions[i]=x;if(s.orientation==='z'){positions[i+1]=y;positions[i+2]=z;}else{positions[i+1]=z;positions[i+2]=-y;}}
  positions=conformEdges(positions);
  if(positions.length/9>limits.triangles)throw Error('Mesh exceeds the 95,000-triangle limit after boundary conformity. Reduce detail.');
  const {metrics,duplicates}=diagnose(positions);
  if(metrics.degenerate||duplicates||!metrics.diagnostics?.closed)warnings.push('Your model contains geometry that may require additional inspection before printing. Check boundary, non-manifold and winding diagnostics.');
  if(s.merge&&metrics.diagnostics?.closed&&duplicates===0){let volume=0;for(let i=0;i<positions.length;i+=9){const ax=positions[i]-metrics.min[0],ay=positions[i+1]-metrics.min[1],az=positions[i+2]-metrics.min[2],bx=positions[i+3]-metrics.min[0],by=positions[i+4]-metrics.min[1],bz=positions[i+5]-metrics.min[2],cx=positions[i+6]-metrics.min[0],cy=positions[i+7]-metrics.min[1],cz=positions[i+8]-metrics.min[2];volume+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;}metrics.volume=Math.abs(volume);metrics.volumeReason='Estimate for planar-resolved, closed extrusions; not a manufacturing certification.';}
  else if(!s.merge&&groups.length>1){metrics.volume=null;metrics.volumeReason='Merging is off; overlapping shells may double-count volume.';}
  if(metrics.diagnostics&&metrics.diagnostics.components>1)warnings.push(`${metrics.diagnostics.components} disconnected components will export together. They are separate physical pieces.`);
  return {positions,metrics,duplicates,warnings,source,settings:s,duration:performance.now()-start,binaryBytes:84+50*metrics.triangles,asciiBytes:exportGeometry(positions,identity(),'ascii').size,status:warnings.length?'warning':'passed'};
}
export function exportSTL(result:Result,format:'stl'|'ascii') {
  diagnose(result.positions);return exportGeometry(result.positions,identity(),format);
}
