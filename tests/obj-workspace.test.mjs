import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOBJ,prepareOBJ,writeSTL,diagnose,convertOBJ} from '../lib/obj/geometry.ts';
import {scaleFactor,outputName,sampleOBJ,MAX_OUTPUT_BYTES} from '../lib/obj/settings.ts';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {buildDataLayerEvent,pushDataLayerEvent} from '../lib/analytics.mjs';
const triangle='v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3';
const polygon=points=>points.map(p=>'v '+p.join(' ')).join('\n')+'\nf '+points.map((_,i)=>i+1).join(' ');
const points=[[0,0,0],[3,0,0],[3,1,0],[1,1,0],[1,3,0],[0,3,0]];
const parsed=()=>parseOBJ(sampleOBJ);
function inside(x,y){return x>=-1e-9&&y>=-1e-9&&x<=3+1e-9&&y<=3+1e-9&&(x<=1+1e-9||y<=1+1e-9);}

test('cube binary independent round trip, header, little endian count and attribute bytes',()=>{
 const r=convertOBJ(sampleOBJ),v=new DataView(r.data);assert.equal(r.data.byteLength,684);assert.equal(v.getUint32(80,true),12);assert.match(new TextDecoder().decode(r.data.slice(0,80)),/^ThreeMelo/);
 for(let i=0;i<12;i++){assert.equal(v.getUint16(84+i*50+48,true),0);const n=[0,1,2].map(j=>v.getFloat32(84+i*50+j*4,true));assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);}
 const g=new STLLoader().parse(r.data);assert.equal(g.attributes.position.count,36);g.computeBoundingBox();assert.deepEqual(g.boundingBox.min.toArray(),[0,0,0]);assert.deepEqual(g.boundingBox.max.toArray(),[20,20,20]);g.dispose();
});
test('ASCII independent round trip has identical geometry to binary',()=>{
 const a=convertOBJ(sampleOBJ,{format:'ascii',scale:2}),b=convertOBJ(sampleOBJ,{scale:2});assert.match(a.data,/^solid ThreeMelo\n/);assert.match(a.data,/endsolid ThreeMelo\n$/);assert.equal((a.data.match(/endfacet/g)||[]).length,12);
 const loader=new STLLoader(),ga=loader.parse(a.data),gb=loader.parse(b.data);assert.deepEqual(ga.attributes.position.array,gb.attributes.position.array);ga.dispose();gb.dispose();
});
for(const reverse of [false,true])test(`concave L polygon preserves area, containment and winding (reverse=${reverse})`,()=>{
 const p=prepareOBJ(parseOBJ(polygon(reverse?[...points].reverse():points))).positions;assert.equal(p.length/9,4);let area=0;
 for(let i=0;i<p.length;i+=9){const [ax,ay,,bx,by,,cx,cy]=p.slice(i,i+9),signed=((bx-ax)*(cy-ay)-(by-ay)*(cx-ax))/2;assert.equal(Math.sign(signed),reverse?-1:1);area+=Math.abs(signed);
  for(let a=0;a<=10;a++)for(let b=0;b<=10-a;b++){const u=a/10,v=b/10,w=1-u-v;assert.ok(inside(ax*u+bx*v+cx*w,ay*u+by*v+cy*w));}}
 assert.ok(Math.abs(area-5)<1e-10);
});
for(const axis of [0,1,2])test(`planar projection axis ${axis}`,()=>{const p=points.map(v=>axis===0?[0,v[0],v[1]]:axis===1?[v[0],0,v[1]]:v);assert.equal(prepareOBJ(parseOBJ(polygon(p))).metrics.triangles,4);});
test('convex pentagon and quad preserve area',()=>{assert.equal(prepareOBJ(parseOBJ(polygon([[0,0,0],[2,0,0],[3,1,0],[1,3,0],[0,1,0]]))).metrics.area,5.5);assert.equal(convertOBJ(polygon([[0,0,0],[1,0,0],[1,1,0],[0,1,0]])).triangles,2);});
test('BOM, scientific notation, tabs, comments, blank lines and CRLF',()=>{assert.equal(convertOBJ('\ufeff# mesh\r\n\r\nv\t0 0 0\r\nv 1e0 0 0 # vertex\r\nv 0 +1.0e+0 0\r\nf +1 2 3').triangles,1);});
for(const refs of ['-3 -2 -1','1/1 2/2 3/3','1//1 2//2 3//3','1/1/1 2/2/2 3/3/3','1 2/1 3//1'])test(`common face syntax ${refs}`,()=>assert.equal(convertOBJ(triangle.replace('f 1 2 3','f '+refs)).triangles,1));
test('multiple groups/objects retain all faces and negative indices are relative at each face',()=>assert.equal(convertOBJ(triangle+'\no second\ng other\ns off\nv 0 0 1\nf -4 -3 -1').triangles,2));
test('ignored materials and normals are warned without fetching',()=>{const p=parseOBJ('mtllib https://example.invalid/private.mtl\nusemtl red\nvn 0 0 -1\n'+triangle.replace('f 1 2 3','f 1//1 2//1 3//1'));assert.equal(p.warnings.length,2);const v=new DataView(convertOBJ(triangle).data);assert.equal(v.getFloat32(92,true),1);});
test('collinear and adjacent repeated boundary points are safely removed with warnings',()=>{for(const p of [[[0,0,0],[1,0,0],[2,0,0],[2,1,0],[0,1,0]],[[0,0,0],[0,0,0],[2,0,0],[2,1,0],[0,1,0],[0,0,0]]]){const r=parseOBJ(polygon(p));assert.ok(r.warnings.length);assert.equal(prepareOBJ(r).metrics.area,2);}});
for(const [label,source] of Object.entries({empty:'',notOBJ:'<html>bad</html>',missingVertices:'f 1 2 3',missingFaces:'v 0 0 0',binary:'\0bad',nonfinite:triangle.replace('v 1 0 0','v NaN 0 0'),infinity:triangle.replace('v 1 0 0','v 1e999 0 0'),hex:triangle.replace('v 1 0 0','v 0x1 0 0'),zeroIndex:triangle.replace('f 1 2 3','f 0 2 3'),outOfRange:triangle.replace('f 1 2 3','f 1 2 9'),negativeRange:triangle.replace('f 1 2 3','f -4 -2 -1'),fractionIndex:triangle.replace('f 1 2 3','f 1.5 2 3'),badSlash:triangle.replace('f 1 2 3','f 1/ 2 3'),zeroNormalIndex:triangle.replace('f 1 2 3','f 1//0 2 3'),degenerate:polygon([[0,0,0],[1,0,0],[2,0,0]]),nonplanar:polygon([[0,0,0],[1,0,0],[1,1,1],[0,1,0]]),crossing:polygon([[0,0,0],[2,2,0],[0,2,0],[2,0,0]]),repeatedBoundary:polygon([[0,0,0],[2,0,0],[2,2,0],[0,0,0],[0,2,0]]),unsupported:triangle+'\ncurv 0 1 1 2 3',weight:triangle.replace('v 1 0 0','v 1 0 0 2')}))test(`reject ${label}`,()=>assert.throws(()=>parseOBJ(source)));
test('oversized face and line are rejected before unbounded geometry work',()=>{assert.throws(()=>parseOBJ(triangle+'\nf '+Array(1025).fill('1').join(' ')),/1,024/);assert.throws(()=>parseOBJ('#'+'a'.repeat(131073)),/line exceeds/);});
test('quadratic polygon budget fails explicitly',()=>{const ring=Array.from({length:1024},(_,i)=>[Math.cos(i/1024*2*Math.PI),Math.sin(i/1024*2*Math.PI),0]),source=polygon(ring),face=source.slice(source.lastIndexOf('\nf'));assert.throws(()=>parseOBJ(source+face.repeat(24)),/complexity limit/);});
test('float32 overflow and underflow collapse fail',()=>{assert.throws(()=>prepareOBJ(parsed(),1e38),/overflow/);assert.throws(()=>prepareOBJ(parsed(),1e-100),/collapses/);assert.throws(()=>prepareOBJ(parseOBJ(polygon([[1e10,1e10,0],[1e10+1,1e10,0],[1e10,1e10+1,0]]))),/collapses/);});
test('float32 rounding cannot silently reverse a thin triangle',()=>{const p=polygon([[1000000.01,1000000.01,0],[1000001.03,1000000.5,0],[1000002.05,1000001,0]]);assert.throws(()=>prepareOBJ(parseOBJ(p)),/orientation/);});
test('positive finite scales, invalid formats and invalid writer buffers',()=>{for(const x of [0,-1,NaN,Infinity])assert.throws(()=>prepareOBJ(parsed(),x));assert.throws(()=>writeSTL(new Float32Array(9)),/degenerate/);assert.throws(()=>writeSTL(new Float32Array(10)));assert.throws(()=>convertOBJ(triangle,{format:'other'}));assert.equal(convertOBJ(triangle,{scale:1e-8}).triangles,1);});
test('units are explicit, use one combined multiplier, include feet',()=>{assert.equal(scaleFactor('in','mm',1),25.4);assert.equal(scaleFactor('ft','in',1),12.000000000000002);assert.equal(scaleFactor('m','cm',2),200);assert.equal(scaleFactor('unitless','unitless',1),1);assert.throws(()=>scaleFactor('unitless','mm',1));assert.throws(()=>scaleFactor('mm','unitless',1));assert.throws(()=>scaleFactor('m','mm',Infinity));const r=prepareOBJ(parsed(),scaleFactor('cm','mm',1));assert.deepEqual(r.metrics.dimensions,[200,200,200]);});
test('safe output filenames',()=>{assert.equal(outputName('part.OBJ'),'part.stl');assert.equal(outputName('part.stl'),'part.stl');assert.equal(outputName('CON'),'model.stl');assert.equal(outputName('..'),'model.stl');assert.ok(!/[\\/:<>"|?*]/.test(outputName('../private/<name>?.obj')));assert.ok(outputName('a'.repeat(200)).length<=104);});
test('closed cube exact topology and disconnected shells',()=>{const p=prepareOBJ(parsed());assert.deepEqual(p.health,{boundaryEdges:0,nonManifoldEdges:0,inconsistentEdges:0,components:1,duplicateTriangles:0});const joined=new Float32Array(p.positions.length*2);joined.set(p.positions);joined.set(p.positions.map(v=>v+100),p.positions.length);assert.equal(diagnose(joined).components,2);});
test('open boundaries, duplicate facets, winding and nonmanifold edges',()=>{const p=prepareOBJ(parseOBJ(triangle)).positions;assert.equal(diagnose(p).boundaryEdges,3);const double=new Float32Array([...p,...p]);assert.equal(diagnose(double).duplicateTriangles,1);assert.equal(diagnose(double).inconsistentEdges,3);assert.equal(diagnose(new Float32Array([...p,...p,...p])).nonManifoldEdges,3);});
test('nearby vertices are not silently welded',()=>{const p=prepareOBJ(parseOBJ(triangle)).positions,q=p.map(x=>x+1e-5);assert.equal(diagnose(new Float32Array([...p,...q])).components,2);});
test('diagnostics and ASCII output budgets are explicit',()=>{assert.equal(diagnose(new Float32Array(100001*9)),null);const count=Math.floor(MAX_OUTPUT_BYTES/1024)+1;assert.throws(()=>writeSTL(new Float32Array(count*9),'ascii'),/128 MiB/);});
test('progress does not expose raw model values',()=>{const messages=[];prepareOBJ(parsed(),1,(m,p)=>messages.push([m,p]));assert.ok(messages.length>=2);assert.ok(messages.every(([m])=>!m.includes('v 0')));});
test('OBJ analytics strip filenames and remain consent gated',()=>{const payload=buildDataLayerEvent('obj_to_stl_download',{tool:'obj-to-stl',detail:'binary',filename:'secret.obj',geometry:'private'});assert.deepEqual(payload,{event:'obj_to_stl_download',tool:'obj-to-stl',detail:'binary'});assert.equal(pushDataLayerEvent('obj_to_stl_download',{}, {production:true,analyticsAllowed:false}),false);});
