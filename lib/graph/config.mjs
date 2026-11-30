import {compile} from './parser.mjs';
export const MAX_GRAPHS=8, STORAGE_KEY='threemelo.graph.v1', MAX_PAYLOAD=32000;
export const COLORS=['#a78bfa','#22d3ee','#fbbf24','#fb7185','#34d399','#60a5fa','#f0abfc','#fb923c'];
export const MODES={surface:'Explicit surface',parametric:'Parametric surface',curve:'Parametric curve',implicit:'Implicit surface',points:'XYZ points'};
export const limits=mode=>mode==='implicit'?[8,48]:mode==='curve'?[32,2000]:[10,120];
/** @param {Partial<import('./types.ts').GraphEntry>} overrides
 * @returns {import('./types.ts').GraphEntry} */
export function makeGraph(overrides={}) {
  return {id:'graph-1',name:'Sinusoidal grid',mode:'surface',x:'cos(u)',y:'sin(u)',z:'sin(x)*cos(y)',a:-6,b:6,c:-6,d:6,zmin:-3,zmax:3,resolution:60,color:COLORS[0],opacity:1,visible:true,wireframe:false,gradient:true,points:'0, 0, 0, Origin\n1, 2, 3, A',connect:false,contours:false,levels:'-0.5, 0, 0.5',...overrides};
}
/** @returns {import('./types.ts').Workspace} */
export function initialWorkspace() {
  const parameter=()=>({value:1,min:-5,max:5,step:.1});
  return {version:1,graphs:[makeGraph()],parameters:{a:parameter(),b:parameter(),c:parameter(),k:parameter()},appearance:{grid:true,axes:true,labels:true,density:10,background:'#101624',projection:'perspective',scale:[1,1,1]}};
}
export function variables(mode) { return [...(mode==='surface'?['x','y']:mode==='parametric'?['u','v']:mode==='curve'?['t']:['x','y','z']),'a','b','c','k']; }
export function validateGraph(g, expressions=true) {
  if(!g||!Object.hasOwn(MODES,g.mode)) throw Error('Unknown graph type.');
  if(typeof g.id!=='string'||!/^[a-z0-9-]{1,50}$/.test(g.id)||typeof g.name!=='string'||g.name.length>60) throw Error('Invalid graph identity.');
  for(const key of ['x','y','z','points','levels']) if(typeof g[key]!=='string'||g[key].length>(key==='points'?16000:key==='levels'?150:300)) throw Error(`Invalid ${key} input length.`);
  for(const key of ['visible','wireframe','gradient','connect','contours']) if(typeof g[key]!=='boolean') throw Error(`Invalid ${key} setting.`);
  if(!/^#[\da-f]{6}$/i.test(g.color)||!Number.isFinite(g.opacity)||g.opacity<.1||g.opacity>1) throw Error('Use a hex color and opacity between 0.1 and 1.');
  const pairs=g.mode==='curve'?[['a','b']]:g.mode==='implicit'?[['a','b'],['c','d'],['zmin','zmax']]:g.mode==='points'?[]:[['a','b'],['c','d']];
  for(const key of ['a','b','c','d','zmin','zmax']) if(!Number.isFinite(g[key])||Math.abs(g[key])>1000) throw Error('Domain values must be finite and within ±1000.');
  for(const [lo,hi] of pairs) if(g[lo]>=g[hi]||g[hi]-g[lo]<1e-6) throw Error('Each domain maximum must exceed its minimum by at least 0.000001.');
  const [min,max]=limits(g.mode); if(!Number.isInteger(g.resolution)||g.resolution<min||g.resolution>max) throw Error(`Resolution for this type must be ${min}–${max}.`);
  if(g.contours) contourLevels(g.levels);
  if(expressions&&g.mode!=='points') for(const key of ['parametric','curve'].includes(g.mode)?['x','y','z']:['z']) compile(g[key],variables(g.mode));
  return g;
}
export function contourLevels(text) {
  const levels=text.split(',').map(s=>s.trim()?Number(s):NaN);
  if(!levels.length||levels.length>12||levels.some(v=>!Number.isFinite(v)||Math.abs(v)>10000)) throw Error('Enter 1–12 finite contour heights separated by commas (within ±10000).');
  return [...new Set(levels)];
}
export function validateWorkspace(value) {
  if(!value||value.version!==1||!Array.isArray(value.graphs)||value.graphs.length>MAX_GRAPHS) throw Error('Unsupported or oversized workspace; expected version 1 with at most 8 graphs.');
  const graphs=value.graphs.map(g=>{ validateGraph(g); const clean={}; for(const key of Object.keys(makeGraph())) clean[key]=g[key]; return clean; });
  if(new Set(graphs.map(g=>g.id)).size!==graphs.length) throw Error('Graph identities must be unique.');
  const parameters={};
  for(const key of ['a','b','c','k']) {
    const p=value.parameters?.[key];
    if(!p||!['value','min','max','step'].every(k=>Number.isFinite(p[k]))||p.min>=p.max||Math.max(Math.abs(p.min),Math.abs(p.max))>100||p.value<p.min||p.value>p.max||p.step<.001||p.step>p.max-p.min) throw Error(`Parameter ${key} needs increasing bounds within ±100 and a step of at least 0.001.`);
    parameters[key]={value:p.value,min:p.min,max:p.max,step:p.step};
  }
  const a=value.appearance;
  if(!a||!['grid','axes','labels'].every(k=>typeof a[k]==='boolean')||!Number.isInteger(a.density)||a.density<2||a.density>40||!/^#[\da-f]{6}$/i.test(a.background)||!['perspective','orthographic'].includes(a.projection)||!Array.isArray(a.scale)||a.scale.length!==3||a.scale.some(v=>!Number.isFinite(v)||v<.1||v>10)) throw Error('Invalid graph appearance settings.');
  const result={version:1,graphs,parameters,appearance:{grid:a.grid,axes:a.axes,labels:a.labels,density:a.density,background:a.background,projection:a.projection,scale:[...a.scale]}};
  if(value.camera) {
    const c=value.camera;
    if(!['position','target','up'].every(k=>Array.isArray(c[k])&&c[k].length===3&&c[k].every(v=>Number.isFinite(v)&&Math.abs(v)<1e7))||!Number.isFinite(c.zoom)||c.zoom<.001||c.zoom>10000||Math.hypot(...c.up)<.5||Math.hypot(...c.position.map((v,i)=>v-c.target[i]))<1e-6) throw Error('Invalid camera state.');
    result.camera={position:[...c.position],target:[...c.target],up:[...c.up],zoom:c.zoom};
  }
  return result;
}
export function encodeWorkspace(value) { const json=JSON.stringify(validateWorkspace(value)); const bytes=new TextEncoder().encode(json); let binary=''; for(const b of bytes) binary+=String.fromCharCode(b); const encoded=btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); if(encoded.length>MAX_PAYLOAD) throw Error('This workspace is too large for a share link. Remove some points or equations.'); return encoded; }
export function decodeWorkspace(encoded) { if(typeof encoded!=='string'||encoded.length>MAX_PAYLOAD||!/^[a-zA-Z0-9_-]+$/.test(encoded)) throw Error('Invalid or oversized shared graph link.'); try { return validateWorkspace(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))); } catch(e) { throw Error(`Cannot restore shared graph: ${e.message}`); } }
export function parameterValues(parameters) { return Object.fromEntries(Object.entries(parameters).map(([k,p])=>[k,p.value])); }
