export type V3 = [number, number, number];
type V2 = [number, number];
export const cross = (a: V3, b: V3, c: V3): V3 => {
  const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]);
  return [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
};
const orient = (a: V2, b: V2, c: V2) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const EPS = 1e-12;
function intersects(a: V2, b: V2, c: V2, d: V2) {
  const abC=orient(a,b,c), abD=orient(a,b,d), cdA=orient(c,d,a), cdB=orient(c,d,b);
  const on = (p: V2, q: V2, r: V2, area: number) => Math.abs(area)<=EPS && r.every((x,i)=>x>=Math.min(p[i],q[i])-EPS&&x<=Math.max(p[i],q[i])+EPS);
  return (abC*abD<0&&cdA*cdB<0) || on(a,b,c,abC)||on(a,b,d,abD)||on(c,d,a,cdA)||on(c,d,b,cdB);
}
// Normalize predicates by face extent, project on the strongest normal axis,
// then ear-clip preserving winding. Reject ambiguous predicates rather than guess.
export function triangulate(points: V3[], warn: (s: string)=>void): number[][] {
  const origin=points[0], extent=Math.max(...points.flatMap(p=>p.map((x,i)=>Math.abs(x-origin[i]))));
  if (!Number.isFinite(extent)||extent===0) throw Error('Degenerate face has no measurable area.');
  const p=points.map(a=>a.map((x,i)=>(x-origin[i])/extent) as V3);
  let ids=p.map((_,i)=>i).filter((id,i)=>p[id].some((x,k)=>x!==p[(i+p.length-1)%p.length][k]));
  if(ids.length!==p.length) warn('Repeated adjacent face vertices were omitted during triangulation; the polygon boundary is unchanged.');
  if(ids.length<3) throw Error('Degenerate face after repeated vertices.');
  let n: V3=[0,0,0];
  for(let i=1;i<ids.length-1;i++){const c=cross(p[ids[0]],p[ids[i]],p[ids[i+1]]);if(Math.hypot(...c)>Math.hypot(...n))n=c;}
  const length=Math.hypot(...n);
  if(length<=EPS)throw Error('Degenerate or numerically ambiguous face.');
  n=n.map(x=>x/length) as V3;
  if(p.some(a=>Math.abs(a.reduce((s,x,i)=>s+x*n[i],0))>1e-7))throw Error('Non-planar face: triangulate it in your modeling application first.');
  const axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
  const q=p.map(a=>a.filter((_,i)=>i!==axis) as V2);
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
    if(j===i+1||(i===0&&j===ids.length-1))continue;
    if(intersects(q[ids[i]],q[ids[(i+1)%ids.length]],q[ids[j]],q[ids[(j+1)%ids.length]]))throw Error('Self-intersecting or repeated polygon boundary. Repair this face before conversion.');
  }
  let changed=true;
  while(changed&&ids.length>3){changed=false;for(let i=0;i<ids.length;i++){
    const a=q[ids[(i+ids.length-1)%ids.length]], b=q[ids[i]], c=q[ids[(i+1)%ids.length]];
    if(Math.abs(orient(a,b,c))<=EPS){
      if((b[0]-a[0])*(b[0]-c[0])+(b[1]-a[1])*(b[1]-c[1])>EPS)throw Error('Polygon boundary doubles back on itself.');
      ids.splice(i,1);changed=true;warn('Collinear boundary vertices were omitted during triangulation; no surface area was removed.');break;
    }
  }}
  let area=0;for(let i=0;i<ids.length;i++){const a=q[ids[i]],b=q[ids[(i+1)%ids.length]];area+=a[0]*b[1]-b[0]*a[1];}
  if(Math.abs(area)<=EPS)throw Error('Degenerate polygon area.');
  const sign=Math.sign(area), out: number[][]=[];
  while(ids.length>3){let ear=false;for(let i=0;i<ids.length;i++){
    const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];
    if(sign*orient(q[a],q[b],q[c])<=EPS)continue;
    if(ids.some(id=>id!==a&&id!==b&&id!==c&&sign*orient(q[a],q[b],q[id])>=-EPS&&sign*orient(q[b],q[c],q[id])>=-EPS&&sign*orient(q[c],q[a],q[id])>=-EPS))continue;
    out.push([a,b,c]);ids.splice(i,1);ear=true;break;
  }if(!ear)throw Error('Polygon could not be triangulated safely. Triangulate it in your modeling application.');}
  if(sign*orient(q[ids[0]],q[ids[1]],q[ids[2]])<=EPS)throw Error('Degenerate final triangle.');
  out.push(ids);
  const triangleArea=out.reduce((s,[a,b,c])=>s+orient(q[a],q[b],q[c]),0);
  if(Math.abs(triangleArea-area)>Math.max(1,Math.abs(area))*1e-9)throw Error('Triangulation area validation failed.');
  return out;
}
