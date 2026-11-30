import {compile} from './parser.mjs';
import {validateGraph,variables,contourLevels} from './config.mjs';
const finite=p=>p.every(v=>Number.isFinite(v)&&Math.abs(v)<=10000);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
/** @param {import('./types.ts').GraphResult['kind']} kind */
function builder(kind='mesh') {
  const points=[],indices=[]; let skipped=0;
  // Validate triangles in the same Float32 coordinate precision used by WebGL.
  const vertex=p=>{if(!finite(p)) return -1; points.push(p.map(Math.fround)); return points.length-1;};
  function triangle(a,b,c,direction) {
    if(a<0||b<0||c<0){skipped++;return;}
    const ab=sub(points[b],points[a]),ac=sub(points[c],points[a]),normal=cross(ab,ac);
    const bc=sub(points[c],points[b]),edgeSquared=Math.max(dot(ab,ab),dot(ac,ac),dot(bc,bc));
    if(dot(normal,normal)<=1e-20*edgeSquared*edgeSquared){skipped++;return;}
    if(direction&&dot(normal,direction)<0) [b,c]=[c,b];
    indices.push(a,b,c); if(indices.length>720000) throw Error('Surface exceeds 240,000 triangles. Reduce resolution.');
  }
  function finish(labels=[]) {
    if(!points.length||(kind!=='points'&&!indices.length)) throw Error('No valid geometry in this domain. Try wider bounds or a real-valued expression.');
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    points.forEach(p=>p.forEach((v,i)=>{min[i]=Math.min(min[i],v);max[i]=Math.max(max[i],v);}));
    return {kind,positions:new Float32Array(points.flat()),indices:new Uint32Array(indices),contours:new Float32Array(),labels,triangles:kind==='mesh'?indices.length/3:0,valid:points.length,skipped,min,max};
  }
  return {points,indices,vertex,triangle,finish,skip(){skipped++;}};
}
function evaluate(g,params) {
  const vars=variables(g.mode),fz=compile(g.z,vars),param=['parametric','curve'].includes(g.mode),fx=param?compile(g.x,vars):null,fy=param?compile(g.y,vars):null;
  return (s,t)=>{const env={...params,...(g.mode==='curve'?{t:s}:param?{u:s,v:t}:{x:s,y:t})};return [param?fx(env):s,param?fy(env):t,fz(env)];};
}
// Mid-edge tests are a bounded numerical heuristic, not a proof of continuity.
function continuous(a,b,sample) {
  for(const t of [.25,.5,.75]) {
    const p=sample(t); if(!finite(p)) return false;
    for(let k=0;k<3;k++) {
      const expected=a[k]+t*(b[k]-a[k]),scale=Math.max(1,Math.abs(a[k]),Math.abs(b[k]));
      if(Math.abs(p[k]-expected)>2*scale) return false;
    }
  }
  return true;
}
export function sampleSurface(g,params={}) {
  const out=builder(),n=g.resolution,stride=n+1,ids=new Int32Array(stride*stride),sample=evaluate(g,params);
  const coordinate=k=>[g.a+(g.b-g.a)*(k%stride)/n,g.c+(g.d-g.c)*Math.floor(k/stride)/n];
  for(let k=0;k<ids.length;k++) ids[k]=out.vertex(sample(...coordinate(k)));
  const edges=new Map();
  function edge(a,b) {
    const key=Math.min(a,b)*ids.length+Math.max(a,b); if(edges.has(key)) return edges.get(key);
    let ok=false;
    if(ids[a]>=0&&ids[b]>=0) {
      const p=coordinate(a),q=coordinate(b);
      ok=continuous(out.points[ids[a]],out.points[ids[b]],t=>sample(p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])));
    }
    edges.set(key,ok);return ok;
  }
  function tri(a,b,c) { if(edge(a,b)&&edge(b,c)&&edge(c,a)) out.triangle(ids[a],ids[b],ids[c]); else out.skip(); }
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {const k=j*stride+i;tri(k,k+1,k+stride);tri(k+1,k+stride+1,k+stride);}
  const result=out.finish();
  if(g.mode==='surface'&&g.contours) result.contours=extractContours(result,contourLevels(g.levels));
  return result;
}
export function sampleCurve(g,params={}) {
  const out=builder('line'),sample=evaluate(g,params),n=g.resolution; let previous=-1;
  for(let i=0;i<=n;i++) {
    const t=g.a+(g.b-g.a)*i/n,id=out.vertex(sample(t));
    if(id>=0&&previous>=0&&continuous(out.points[previous],out.points[id],f=>sample(t-(1-f)*(g.b-g.a)/n))) out.indices.push(previous,id);
    else if(i) out.skip(); previous=id;
  }
  return out.finish();
}
export function samplePoints(g) {
  const lines=g.points.trim().split('\n'); if(lines.length>500) throw Error('Use at most 500 points.');
  const out=builder('points'),labels=[];
  lines.forEach((line,i)=>{
    const parts=line.split(',').map(s=>s.trim());
    if(parts.length<3||parts.length>4||parts.slice(0,3).some(s=>!s)) throw Error(`Point ${i+1}: use x, y, z, optional label.`);
    const p=parts.slice(0,3).map(Number); if(!finite(p)) throw Error(`Point ${i+1}: coordinates must be finite and within ±10000.`);
    if((parts[3]||'').length>40) throw Error(`Point ${i+1}: label is limited to 40 characters.`);
    out.vertex(p);labels.push(parts[3]||`P${i+1}`);if(g.connect&&i) out.indices.push(i-1,i);
  }); return out.finish(labels);
}
// Six conforming tetrahedra around the cube's 0–6 diagonal. Shared face
// diagonals match; edge intersections are cached by lattice vertex IDs.
const CUBE=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const TETS=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
export function sampleImplicit(g,params={}) {
  const n=g.resolution,s=n+1,count=s*s*s,values=new Float64Array(count),out=builder(),cache=new Map(),f=compile(g.z,variables('implicit'));
  const position=id=>[g.a+(g.b-g.a)*(id%s)/n,g.c+(g.d-g.c)*(Math.floor(id/s)%s)/n,g.zmin+(g.zmax-g.zmin)*Math.floor(id/(s*s))/n];
  for(let id=0;id<count;id++){const [x,y,z]=position(id);values[id]=f({...params,x,y,z});}
  function intersection(a,b) {
    const key=Math.min(a,b)*count+Math.max(a,b); if(cache.has(key)) return cache.get(key);
    const va=values[a],vb=values[b],scale=Math.max(Math.abs(va),Math.abs(vb)),t=scale===0?0:(va/scale)/(va/scale-vb/scale),p=position(a),q=position(b);
    const id=out.vertex(p.map((v,i)=>v+t*(q[i]-v)));cache.set(key,id);return id;
  }
  for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++) {
    const cube=CUBE.map(([dx,dy,dz])=>(z+dz)*s*s+(y+dy)*s+x+dx);
    if(cube.some(id=>!Number.isFinite(values[id]))) {out.skip();continue;}
    for(const tet of TETS) {
      const ids=tet.map(i=>cube[i]),inside=ids.filter(id=>values[id]<=0),outside=ids.filter(id=>values[id]>0);
      if(!inside.length||!outside.length) continue;
      const average=list=>list.map(position).reduce((a,p)=>a.map((v,i)=>v+p[i]/list.length),[0,0,0]);
      const direction=sub(average(outside),average(inside));
      if(inside.length===1||outside.length===1) {
        const one=inside.length===1?inside:outside,many=inside.length===1?outside:inside;
        const p=many.map(id=>intersection(one[0],id));out.triangle(...p,direction);
      } else {
        const a=intersection(inside[0],outside[0]),b=intersection(inside[0],outside[1]),c=intersection(inside[1],outside[0]),d=intersection(inside[1],outside[1]);
        out.triangle(a,b,c,direction);out.triangle(b,d,c,direction);
      }
    }
  }
  return out.finish();
}
/** Piecewise-linear contours on valid triangles, projected onto XY. */
export function extractContours(mesh,levels) {
  const result=[],{positions:p,indices}=mesh;
  for(const level of levels) for(let i=0;i<indices.length;i+=3) {
    const ids=[indices[i],indices[i+1],indices[i+2]],hits=[];
    for(let j=0;j<3;j++) {
      const a=ids[j]*3,b=ids[(j+1)%3]*3,za=p[a+2],zb=p[b+2];
      if((za<level&&zb>=level)||(zb<level&&za>=level)) {const t=(level-za)/(zb-za);hits.push([p[a]+t*(p[b]-p[a]),p[a+1]+t*(p[b+1]-p[a+1]),0]);}
    }
    if(hits.length===2) result.push(...hits[0],...hits[1]);
  }
  return new Float32Array(result);
}
/** @param {import('./types.ts').GraphEntry} g
 * @param {Record<string,number>} params
 * @returns {import('./types.ts').GraphResult} */
export function generateGraph(g,params={}) {
  validateGraph(g);
  return g.mode==='implicit'?sampleImplicit(g,params):g.mode==='curve'?sampleCurve(g,params):g.mode==='points'?samplePoints(g):sampleSurface(g,params);
}
export const mathToRender=([x,y,z])=>[x,y,z];
export const renderToMath=([x,y,z])=>[x,y,z];
