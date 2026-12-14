import type {ManifoldToplevel,CrossSection,Manifold,Vec2} from 'manifold-3d';
import {SVGLoader} from 'three/addons/loaders/SVGLoader.js';
import {DOMParser} from '@xmldom/xmldom';
import {sanitizeSVG} from '../svg/sanitize.ts';
import {validateDesign,type Design} from './config.ts';
import {loadFont,textRings} from './fonts.ts';
import {icons} from './icons.ts';
import {validateMesh,type Validation} from './validation.ts';
export type Body={name:string;color:string;positions:Float32Array;validation:Validation};
export type Model={bodies:Body[];unified:Float32Array;validation:Validation;warnings:string[];volume:number;duration:number;actualLineHeights:number[];overlapVolume:number;overlapTolerance:number;dimensions:number[]};
let engine:Promise<ManifoldToplevel>|undefined;
export function initializeGeometry(wasmPath?:string){return engine??=(async()=>{const modulePath=wasmPath?new URL('nameplate-manifold.js',wasmPath).href:'manifold-3d';const module=await import(/* webpackIgnore: true */ modulePath) as {default:(config?:{locateFile:()=>string})=>Promise<ManifoldToplevel>};const m=await module.default(wasmPath?{locateFile:()=>wasmPath}:undefined);m.setup();return m;})().catch(e=>{engine=undefined;throw e;});}
export async function generate(input:Design,options:{wasmPath?:string;readFont?:(file:string)=>Promise<ArrayBuffer>}={}):Promise<Model>{
 const start=performance.now(),d=validateDesign(input),m=await initializeGeometry(options.wasmPath),C=m.CrossSection,M=m.Manifold;
 const allocated:{delete():void}[]=[];const own=<T extends {delete():void}>(v:T):T=>{allocated.push(v);return v;};
 const poly=(p:Vec2[])=>{let area=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];area+=a[0]*b[1]-a[1]*b[0];}return own(new C(area<0?p.reverse():p));},square=(w:number,h:number)=>own(C.square([w,h],true));
 const circle=(r:number)=>own(C.circle(r,{segments:64}));
 const extrude=(c:CrossSection,h:number,z=0)=>own(own(c.extrude(h)).translate([0,0,z]));
 const warnings:string[]=[];
 try{
  const active=d.lines.map((l,i)=>({l,i})).filter(({l})=>l.visible&&l.text.trim());
  if(!active.length&&!d.logo.svg&&!d.logo.icon)throw Error('Enter at least one visible text line or add an icon.');
  const text: {cs:CrossSection;i:number}[]=[];
  for(const {l,i} of active){const font=await loadFont(l.font,d.customFonts,options.readFont);const cs=own(new C(textRings(l,font)));if(cs.isEmpty())throw Error('Text has no filled outlines.');const b=cs.bounds();text.push({cs:own(own(cs.translate([-(b.min[0]+b.max[0])/2,-(b.min[1]+b.max[1])/2])).scale(l.scale)),i});}
  let w=d.width,h=d.shape==='circle'?d.width:d.height;
  if(d.fit==='plate'&&text.length){const boxes=text.map(t=>({b:own(t.cs.rotate(d.lines[t.i].rotation)).bounds(),l:d.lines[t.i]})),shapeAllowance=['oval','circle','arch','shield','hexagon','trapezoid'].includes(d.shape)?1.65:1.15;w=Math.max(30,Math.max(...boxes.map(({b,l})=>b.max[0]-b.min[0]+2*Math.abs(l.x)))*shapeAllowance+2*(d.padding+d.border+d.bevel));h=Math.max(15,Math.max(...boxes.map(({b,l})=>b.max[1]-b.min[1]+2*Math.abs(l.y)))*text.length*shapeAllowance+d.lineGap*(text.length-1)+2*(d.padding+d.border+d.bevel));if(w>400||h>250)throw Error('Fit plate to text exceeds 400 × 250 mm. Reduce font size.');if(d.shape==='circle')w=h=Math.max(w,h);}
  const x=w/2,y=h/2;let plate:CrossSection;
  switch(d.shape){
   case 'rectangle':plate=square(w,h);break;
   case 'rounded':case 'stadium':{const r=d.shape==='stadium'?Math.min(x,y)-.001:Math.min(d.radius,x-.001,y-.001);plate=r?own(square(w-2*r,h-2*r).offset(r,'Round',2,{segments:64})):square(w,h);break;}
   case 'oval':case 'circle':plate=own(circle(1).scale([x,y]));break;
   case 'hexagon':plate=poly([[-x*.65,-y],[x*.65,-y],[x,0],[x*.65,y],[-x*.65,y],[-x,0]]);break;
   case 'octagon':{const k=Math.min(x,y)*.45;plate=poly([[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k],[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k]]);break;}
   case 'arch':{const p:Vec2[]=[[-x,-y],[x,-y],[x,0]];for(let i=1;i<=32;i++){const a=Math.PI*i/32;p.push([Math.cos(a)*x,Math.sin(a)*y]);}plate=poly(p);break;}
   case 'shield':plate=poly([[-x,y],[x,y],[x,-y*.25],[x*.6,-y*.7],[0,-y],[-x*.6,-y*.7],[-x,-y*.25]]);break;
   case 'trapezoid':plate=poly([[-x,-y],[x,-y],[x*.75,y],[-x*.75,y]]);break;
   case 'plaque':plate=poly([[-x*.85,-y], [x*.85,-y],[x*.85,-y*.65],[x,-y*.45],[x,y*.45],[x*.85,y*.65],[x*.85,y],[-x*.85,y],[-x*.85,y*.65],[-x,y*.45],[-x,-y*.45],[-x*.85,-y*.65]]);break;
   default:plate=square(w,h);
  }
  let holes=own(new C([]));
  if(['wall','screw','magnetic'].includes(d.mount)){
   const r=(d.mount==='magnetic'?d.magnetDiameter:Math.max(d.holeDiameter,d.countersink))/2;
   for(const hx of [-d.holeSpacing/2,d.holeSpacing/2]){const hole=own(circle(r).translate([hx,d.holeY]));const outside=own(hole.subtract(own(plate.offset(-1))));if(outside.area()>1e-5)throw Error('Mounting holes need at least 1 mm of material to the plate edge. Reduce spacing or move the holes.');holes=own(holes.add(hole));}
  }
  const topPlate=d.bevel?own(plate.scale([(w-2*d.bevel)/w,(h-2*d.bevel)/h])):plate;
  let safe=own(own(topPlate.offset(-d.padding-d.border)).subtract(own(holes.offset(1))));
  if(safe.isEmpty())throw Error('Margins and border leave no room for text.');
  let logo:CrossSection|undefined;
  const svg=d.logo.svg||icons.find(i=>i.id===d.logo.icon)?.svg;
  if(svg){
   const sanitized=sanitizeSVG(svg);warnings.push(...sanitized.warnings);if(typeof globalThis.DOMParser==='undefined')Object.defineProperty(globalThis,'DOMParser',{value:DOMParser,configurable:true});
   const parsed=new SVGLoader().parse(sanitized.svg),sections:CrossSection[]=[];let count=0;
   for(const path of parsed.paths){const style=path.userData?.style;if(style?.fill==='none'||style?.display==='none'||style?.visibility==='hidden'||style?.opacity===0||style?.fillOpacity===0)continue;
    for(const shape of SVGLoader.createShapes(path)){const points=shape.extractPoints(10);const rings=[points.shape,...points.holes].map((ring,i)=>{const result:Vec2[]=ring.map(p=>[p.x,-p.y]);let area=0;for(let j=0;j<result.length;j++){const a=result[j],b=result[(j+1)%result.length];area+=a[0]*b[1]-a[1]*b[0];}if((area>0)!==(i===0))result.reverse();count+=result.length;return result;});sections.push(own(new C(rings)));}
   }
   if(count>16000)throw Error('Logo is too complex. Simplify its paths.');logo=own(C.union(sections));if(logo.isEmpty())throw Error('Logo has no filled paths.');const b=logo.bounds(),scale=d.logo.width/(b.max[0]-b.min[0]);logo=own(own(own(own(logo.translate([-(b.min[0]+b.max[0])/2,-(b.min[1]+b.max[1])/2])).scale(scale)).rotate(d.logo.rotation)).translate([d.logo.x,d.logo.y]));
   if(own(logo.subtract(safe)).area()>1e-5)throw Error('Logo crosses the margin or mounting holes. Move it or reduce its width.');safe=own(safe.subtract(own(logo.offset(2))));
  }
  const usableH=h-2*(d.padding+d.border),rowH=(usableH-d.lineGap*Math.max(0,text.length-1))/Math.max(1,text.length),letterSections:{cs:CrossSection;i:number}[]=[],actualLineHeights:number[]=[];
  for(let row=0;row<text.length;row++){
   const {cs:raw,i}=text[row],l=d.lines[i],bounds=raw.bounds(),rw=bounds.max[0]-bounds.min[0],rh=bounds.max[1]-bounds.min[1];let factor=d.fit==='text'?Math.min(1,(w-2*(d.padding+d.border))/rw,rowH/rh):1;let placed:CrossSection|undefined;
   for(let attempt=0;attempt<70;attempt++){
    const cx=l.x+(l.align==='left'? -w/2+d.padding+d.border+rw*factor/2:l.align==='right'?w/2-d.padding-d.border-rw*factor/2:0),cy=usableH/2-rowH/2-row*(rowH+d.lineGap)+l.y;
    placed=own(own(own(raw.scale(factor)).rotate(l.rotation)).translate([cx,cy]));
    if(own(placed.subtract(safe)).area()<1e-5)break;
    if(d.fit!=='text'||attempt===69)throw Error(`Line ${i+1} crosses the plate edge, logo or holes. Enable auto-fit, reduce size or adjust position.`);factor*=.92;
   }
   if(!placed||placed.isEmpty()||rh*factor<1)throw Error(`Line ${i+1} is too small after fitting. Enlarge the plate or shorten the text.`);
   for(const previous of letterSections)if(own(placed.intersect(previous.cs)).area()>1e-5)throw Error('Text lines overlap. Adjust spacing or positions.');
   actualLineHeights.push(rh*factor);if(own(placed.offset(-d.printer.nozzle/2)).isEmpty()||rh*factor<d.printer.nozzle*6)warnings.push(`Line ${i+1}: small or thin lettering for this nozzle. Increase size and inspect slicer paths.`);
   letterSections.push({cs:placed,i});
  }
  if(d.shape==='text-contour'){
   const all=own(C.union([...letterSections.map(t=>t.cs),...(logo?[logo]:[])]));plate=own(all.offset(d.padding+d.border,'Round',2,{segments:32}));
   // A connecting baseline gives separate glyphs a real continuous backing.
   const b=plate.bounds(),bar=own(square(b.max[0]-b.min[0],Math.max(2,d.padding)).translate([(b.max[0]+b.min[0])/2,0]));plate=own(plate.add(bar));
   if(!holes.isEmpty())throw Error('Text-contour plates currently require a mount without holes.');
  }
  let base=extrude(plate,d.thickness-d.bevel);
  if(d.bevel){const taper=own(own(plate.extrude(d.bevel,0,0,[(w-2*d.bevel)/w,(h-2*d.bevel)/h])).translate([0,0,d.thickness-d.bevel]));base=own(base.add(taper));}
  if(d.border){const rimPlate=d.shape==='text-contour'?plate:topPlate;const rim=own(rimPlate.subtract(own(rimPlate.offset(-d.border))));base=own(base.add(extrude(rim,d.borderDepth,d.thickness)));}
  const bodies:{name:string;color:string;solid:Manifold}[]=[];
  for(const {cs,i} of letterSections){
   const section=d.style==='outline'?own(cs.subtract(own(cs.offset(-d.outline)))):cs;
   if(d.style==='engraved'||d.style==='cut-through')base=own(base.subtract(extrude(section,d.style==='cut-through'?d.thickness+.2:d.engraving+.1,d.style==='cut-through'?-.1:d.thickness-d.engraving)));
   else if(d.style==='flush'||d.style==='insert'){
    const cavity=d.style==='insert'?own(section.offset(d.clearance,'Round',2,{segments:32})):section;
    base=own(base.subtract(extrude(cavity,d.engraving+.1,d.thickness-d.engraving)));
    bodies.push({name:`line-${i+1}`,color:d.lines[i].color,solid:extrude(section,d.engraving+(d.style==='insert'?d.relief:0),d.thickness-d.engraving)});
   }else bodies.push({name:`line-${i+1}`,color:d.lines[i].color,solid:extrude(section,d.relief,d.thickness)});
  }
  if(logo){if(d.logo.mode==='engraved'){if(d.logo.depth>=d.thickness)throw Error('Logo engraving must be shallower than the plate.');base=own(base.subtract(extrude(logo,d.logo.depth+.1,d.thickness-d.logo.depth)));}else bodies.push({name:'logo',color:d.logo.color,solid:extrude(logo,d.logo.depth,d.thickness)});}
  if(!holes.isEmpty())for(const hx of [-d.holeSpacing/2,d.holeSpacing/2]){
   const magnetic=d.mount==='magnetic',r=(magnetic?d.magnetDiameter:d.holeDiameter)/2;
   const hole=own(circle(r).translate([hx,d.holeY]));base=own(base.subtract(extrude(hole,magnetic?d.magnetDepth+.1:d.thickness+d.borderDepth+.2,-.1)));
   if(!magnetic&&d.countersink>d.holeDiameter){const depth=(d.countersink-d.holeDiameter)/2;if(depth>=d.thickness-.4)throw Error('Countersink is too deep for this plate. Reduce its diameter.');const sink=own(own(M.cylinder(depth+.01,r,d.countersink/2,{segments:64})).translate([hx,d.holeY,d.thickness-depth]));base=own(base.subtract(sink));}
  }
  const pieces=base.decompose();allocated.push(...pieces);if(pieces.length!==1)throw Error(d.style==='cut-through'?'Cut-through lettering leaves detached islands. Use raised or engraved lettering, or upload bridged stencil artwork.':'The plate is disconnected. Increase contour padding or adjust cutouts.');
  let solids=[{name:'base',color:d.base,solid:base},...bodies];
  if(['freestanding','angled','pedestal','detachable'].includes(d.mount)){
   const angle=d.mount==='freestanding'||d.mount==='pedestal'?90:d.angle;
   const place=(s:Manifold)=>own(own(own(s.translate([0,h/2,0])).rotate([angle,0,0])).translate([0,-d.standDepth/4,d.standThickness*.5]));
   solids=solids.map(b=>({...b,solid:place(b.solid)}));
   let foot=own(own(M.cube([d.standWidth,d.standDepth,d.standThickness])).translate([-d.standWidth/2,-d.standDepth/2,0]));
   if(d.mount==='pedestal'){const riser=own(own(M.cube([d.standWidth*.6,d.standDepth*.5,d.standThickness])).translate([-d.standWidth*.3,-d.standDepth/4,d.standThickness*.5]));foot=own(foot.add(riser));}
   if(d.mount==='detachable'){
    const slot=own(own(M.cube([w+2*d.clearance,h+2*d.clearance,d.thickness+(d.border?d.borderDepth:0)+2*d.clearance])).translate([-w/2-d.clearance,-h/2-d.clearance,-d.clearance]));foot=own(foot.subtract(place(slot)));solids.push({name:'stand',color:d.base,solid:foot});warnings.push('Detachable stand: test the slot clearance with a small sample before printing the full assembly. Parts export in assembly coordinates.');
   }else solids[0].solid=own(solids[0].solid.add(foot));
   warnings.push('Desk stability is unverified. Check the assembled center of mass and support footprint; angled lettering can need supports.');
  }
  const overlapTolerance=Math.max(1e-5,w*h*d.thickness*1e-8);let overlapVolume=0;for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++)overlapVolume+=Math.max(0,own(solids[i].solid.intersect(solids[j].solid)).volume());if(overlapVolume>overlapTolerance)throw Error(`Material bodies overlap (${overlapVolume.toPrecision(3)} mm³). Adjust lettering, border or stand placement.`);
  const positions=(s:Manifold)=>{if(s.status()!=='NoError'||s.isEmpty())throw Error('Solid construction failed. Simplify the design.');const mesh=s.getMesh();if(mesh.triVerts.length/3>95000)throw Error('Too many triangles. Simplify the design.');const p=new Float32Array(mesh.triVerts.length*3);for(let i=0;i<mesh.triVerts.length;i++)for(let k=0;k<3;k++)p[i*3+k]=mesh.vertProperties[mesh.triVerts[i]*mesh.numProp+k];return p;};
  const output:Body[]=solids.map(b=>{const p=positions(b.solid),validation=validateMesh(p);if(!validation.passed)throw Error(`${b.name}: export blocked by topology checks. Simplify the font or artwork.`);return {name:b.name,color:b.color,positions:p,validation};});
  const unified=positions(own(M.union(solids.map(b=>b.solid)))),validation=validateMesh(unified);
  if(!validation.passed)throw Error('Export blocked: the combined Float32 mesh failed topology checks. Try a simpler font or larger features.');
  if(!['insert'].includes(d.style)&&d.mount!=='detachable'&&validation.diagnostics?.components!==1)throw Error('Export blocked: the single-piece model contains detached components. Increase padding or change lettering.');
  if(d.style==='insert')warnings.push('Separate inserts can contain individual letters and dots. Keep all pieces and test the chosen clearance.');
  const dimensions=validation.dimensions,volume=output.reduce((v,b)=>v+b.validation.signedVolume,0);
  if(dimensions.some((v,i)=>v>[d.printer.width,d.printer.depth,d.printer.height][i]))warnings.push('Model exceeds your configured build volume in the shown Z-up export orientation. Reorient in a slicer or resize.');
  if(d.thickness<d.printer.nozzle*3)warnings.push('Plate thickness is less than three nozzle widths; consider a thicker plate.');
  if(d.printer.layer>d.printer.nozzle*.8)warnings.push('Layer height is high relative to nozzle diameter. Check your printer profile.');
  if(d.mount==='adhesive')warnings.push('Adhesive mounting uses a flat rear surface. Choose adhesive for the wall and material; load capacity is unverified.');
  return {bodies:output,unified,validation,warnings:[...new Set(warnings)],volume,duration:performance.now()-start,actualLineHeights,overlapVolume,overlapTolerance,dimensions};
 }finally{for(let i=allocated.length-1;i>=0;i--)allocated[i].delete();}
}
