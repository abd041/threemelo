// Earcut can bridge collinear holes with a cap edge that spans several side-wall
// vertices. Split only unmatched triangle edges at existing vertices to eliminate
// these T-junctions without moving the outline or adding/removing surface area.
export function conformEdges(input:Float32Array):Float32Array {
  let p=input,checks=0;
  const tol=1e-6;
  for(let pass=0;pass<8;pass++) {
    const vertices:number[][]=[],ids=new Map<string,number>(),faces:number[][]=[],edges=new Map<string,{a:number;b:number;count:number}>();
    for(let i=0;i<p.length;i+=9){const f:number[]=[];for(let j=0;j<9;j+=3){const v=[p[i+j],p[i+j+1],p[i+j+2]],key=v.map(x=>Math.round(x/tol)).join(',');let id=ids.get(key);if(id===undefined){id=vertices.length;ids.set(key,id);vertices.push(v);}f.push(id);}faces.push(f);for(let j=0;j<3;j++){const a=f[j],b=f[(j+1)%3],key=a<b?`${a}:${b}`:`${b}:${a}`;const e=edges.get(key);if(e)e.count++;else edges.set(key,{a,b,count:1});}}
    const boundary=[...edges.values()].filter(e=>e.count===1),candidates=[...new Set(boundary.flatMap(e=>[e.a,e.b]))];
    if(!boundary.length)return p;
    const splits=new Map<string,number[]>();
    for(const e of boundary){const a=vertices[e.a],b=vertices[e.b],d=b.map((v,k)=>v-a[k]),len2=d.reduce((n,v)=>n+v*v,0);if(len2<tol*tol)continue;const interior:{id:number;t:number}[]=[];
      for(const id of candidates){if(++checks>2000000)throw Error('Too many touching boundaries to resolve safely. Simplify or separate the outlines.');if(id===e.a||id===e.b)continue;const v=vertices[id],t=v.reduce((n,x,k)=>n+(x-a[k])*d[k],0)/len2;if(t<=1e-7||t>=1-1e-7)continue;if(Math.hypot(...v.map((x,k)=>x-a[k]-t*d[k]))<tol)interior.push({id,t});}
      if(interior.length)splits.set(`${e.a}:${e.b}`,interior.sort((a,b)=>a.t-b.t).map(v=>v.id));
    }
    if(!splits.size)return p;
    const out:number[]=[];
    for(const f of faces){let divided=false;for(let j=0;j<3;j++){const a=f[j],b=f[(j+1)%3],c=f[(j+2)%3],split=splits.get(`${a}:${b}`)||splits.get(`${b}:${a}`)?.slice().reverse();if(!split)continue;const chain=[a,...split,b];for(let k=0;k<chain.length-1;k++)out.push(...vertices[chain[k]],...vertices[chain[k+1]],...vertices[c]);divided=true;break;}if(!divided)for(const id of f)out.push(...vertices[id]);}
    p=new Float32Array(out);
  }
  return p;
}
