import test from 'node:test';
import assert from 'node:assert/strict';
import {compile,FUNCTIONS} from '../lib/graph/parser.mjs';
import {makeGraph,initialWorkspace,validateWorkspace,encodeWorkspace,decodeWorkspace} from '../lib/graph/config.mjs';
import {generateGraph,mathToRender,renderToMath} from '../lib/graph/sampling.mjs';
import {PRESETS} from '../lib/graph/presets.mjs';
import {geometryFor} from '../lib/graph/render-geometry.mjs';
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} ≉ ${b} (tolerance ${t})`);
test('notation, precedence, logarithm and function arity conventions',()=>{
  for(const [s,v]of [['2x+3xy',22],['x²+y³',31],['2(x+y)',10],['sin(pi/2)cos(0)',1],['-2^2',-4],['2^-2',.25],['2^3^2',512],['ln(e)+log(e)+log10(100)',4],['atan2(1,0)',Math.PI/2],['max(1,2,3)+min(2,3)',5],['2π',2*Math.PI]])near(compile(s)({x:2,y:3}),v);
  for(const s of ['min(1)','sin(1,2)','atan2(1)','2 3','sinx','x=2','x.y'])assert.throws(()=>compile(s));
  for(const name of Object.keys(FUNCTIONS)) assert.equal(typeof compile(`${name}(${['min','max','atan2'].includes(name)?'1,2':'1'})`)({}),'number');
});
test('closed grammar cannot resolve globals, prototypes, properties or executable syntax',()=>{
  globalThis.graphSecuritySentinel=0;
  for(const s of ['globalThis.graphSecuritySentinel=1','window','document','constructor','__proto__','x[0]','x.constructor(1)','alert(1)','Function(1)','import(1)','1;2','(()=>1)()','x=>1','Math.sin(1)','a=1'])assert.throws(()=>compile(s));
  assert.equal(globalThis.graphSecuritySentinel,0);delete globalThis.graphSecuritySentinel;
  assert.throws(()=>compile('window',['window']));assert.ok(Number.isNaN(compile('x')(Object.create({x:2}))));
  assert.throws(()=>compile('('.repeat(40)+'1'+')'.repeat(40)),/Nesting/);assert.throws(()=>compile('1'.repeat(301)));assert.throws(()=>compile('1+'.repeat(140)+'1'),/complex/);
});
test('known explicit evaluations, real domains, infinities and finite geometry',()=>{
  for(const [expression,env,expected]of [['5',{x:1,y:2},5],['x+y',{x:2,y:3},5],['x^2+y^2',{x:2,y:3},13],['x^2-y^2',{x:2,y:3},-5],['sin(x)cos(y)',{x:Math.PI/2,y:0},1]])near(compile(expression)(env),expected);
  for(const z of ['5','x+y','x^2+y^2','x^2-y^2','sin(x)cos(y)','sqrt(x)','ln(x)']) {
    const m=generateGraph(makeGraph({z,resolution:20}));assert.ok(m.positions.every(Number.isFinite));assert.ok(m.indices.every(i=>i<m.positions.length/3));
    if(z==='5')for(let i=2;i<m.positions.length;i+=3)near(m.positions[i],5);
    if(z==='sqrt(x)'||z==='ln(x)')assert.ok(m.skipped>0);
  }
  for(const z of ['1/0','sqrt(-1)','exp(1000)'])assert.throws(()=>generateGraph(makeGraph({z})),/No valid/);
});
test('tested reciprocal and tangent poles have no triangles crossing singularity',()=>{
  for(const [z,a,b,pole]of [['1/x',-1,1,0],['1/x',-.9,1.1,0],['tan(x)',0,Math.PI,Math.PI/2]]) {
    const m=generateGraph(makeGraph({z,a,b,c:-1,d:1,resolution:21}));
    for(let i=0;i<m.indices.length;i+=3){const xs=[0,1,2].map(k=>m.positions[m.indices[i+k]*3]);assert.ok(!(Math.min(...xs)<pole&&Math.max(...xs)>pole),z);}
  }
  const steep=generateGraph(makeGraph({z:'1000x',a:-1,b:1,c:-1,d:1,resolution:20}));assert.equal(steep.triangles,800);
});
test('every gallery preset generates finite bounded geometry',()=>{for(const p of PRESETS){const m=generateGraph({...p.graph,resolution:p.graph.mode==='curve'?100:20});assert.ok(m.valid>0,p.name);assert.ok(m.positions.every(Number.isFinite),p.name);assert.ok(m.indices.every(i=>i<m.valid),p.name);}});
test('sphere, torus, cylinder, helix and parametric seams',()=>{
  for(const id of ['sphere','torus','cylinder','helix']){
    const g=PRESETS.find(p=>p.id===id).graph,m=generateGraph({...g,resolution:40});
    for(let i=0;i<m.positions.length;i+=3){const [x,y,z]=m.positions.subarray(i,i+3);if(id==='sphere')near(Math.hypot(x,y,z),2);if(id==='cylinder'||id==='helix')near(Math.hypot(x,y),2);if(id==='torus')near(Math.hypot(Math.hypot(x,y)-2,z),.7);}
    if(id==='torus'){for(let i=0;i<=40;i++)for(let k=0;k<3;k++)near(m.positions[(i*41)*3+k],m.positions[(i*41+40)*3+k]);}
  }
});
test('implicit sphere, ellipsoid, plane, empty and invalid scalar regions',()=>{
  const sphere=generateGraph(PRESETS.find(p=>p.id==='implicit-sphere').graph);
  for(let i=0;i<sphere.positions.length;i+=3)near(Math.hypot(...sphere.positions.subarray(i,i+3)),2,.012);
  const ellipsoid=generateGraph(PRESETS.find(p=>p.id==='ellipsoid').graph);for(let k=0;k<3;k++)near(ellipsoid.max[k],k+2,.05);
  const plane=generateGraph(makeGraph({mode:'implicit',z:'z',resolution:12}));for(let i=2;i<plane.positions.length;i+=3)near(plane.positions[i],0);
  for(const z of ['1','sqrt(-1)'])assert.throws(()=>generateGraph(makeGraph({mode:'implicit',z,resolution:12})),/No valid/);
  assert.throws(()=>generateGraph(makeGraph({mode:'implicit',resolution:49})),/Resolution/);
});
test('coordinates, points, domains and contours',()=>{
  assert.deepEqual(renderToMath(mathToRender([1,2,3])),[1,2,3]);
  const p=generateGraph(makeGraph({mode:'points',connect:true}));assert.deepEqual([...p.positions],[0,0,0,1,2,3]);assert.deepEqual([...p.indices],[0,1]);
  for(const patch of [{a:4,b:2},{a:NaN},{resolution:1000000},{mode:'points',points:'1,2,Infinity'},{contours:true,levels:'a'}])assert.throws(()=>generateGraph(makeGraph(patch)));
  const m=generateGraph(makeGraph({z:'x+y',contours:true,levels:'0',resolution:20}));assert.ok(m.contours.length>0);for(let i=0;i<m.contours.length;i+=3){near(m.contours[i]+m.contours[i+1],0);near(m.contours[i+2],0);}
});
test('workspace schema and Unicode sharing roundtrip reject corrupt inputs',()=>{
  const w=initialWorkspace();w.graphs[0].name='π Möbius';assert.deepEqual(decodeWorkspace(encodeWorkspace(w)),w);
  for(const patch of [{version:2},{graphs:Array(9).fill(w.graphs[0])},{appearance:{...w.appearance,scale:[1,0,1]}},{parameters:{a:{value:Infinity}}},{camera:{position:[0,0,0]}}])assert.throws(()=>validateWorkspace({...w,...patch}));
  for(const input of ['*','a'.repeat(32001),'e30','bnVsbA'])assert.throws(()=>decodeWorkspace(input));
});
test('geometry normals are finite, tiny surfaces survive, periodic vertices weld and resources dispose',()=>{
  assert.throws(()=>generateGraph(makeGraph({z:'0',a:999,b:999.000002,c:999,d:999.000002,resolution:20})),/No valid geometry/);
  for(const graph of [makeGraph({z:'0',a:0,b:.00001,c:0,d:.00001,resolution:20}),PRESETS.find(p=>p.id==='sphere').graph,PRESETS.find(p=>p.id==='implicit-sphere').graph]){
    const result=generateGraph(graph),g=geometryFor(result);const normals=g.getAttribute('normal');assert.ok(normals.array.every(Number.isFinite));assert.ok(g.index.array.every(i=>i<g.getAttribute('position').count));
    assert.ok(g.getAttribute('position').count>100);for(let i=0;i<normals.count;i++){const n=Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i));assert.ok(n===0||Math.abs(n-1)<1e-5);}
    if(graph.mode==='parametric')assert.ok(g.getAttribute('position').count<result.valid);
    let disposed=0;g.addEventListener('dispose',()=>disposed++);g.dispose();assert.equal(disposed,1);
  }
});
