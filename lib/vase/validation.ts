import type {Mesh} from './geometry.ts';
import type {Config} from './config.ts';
export type Metrics={valid:boolean;errors:string[];warnings:string[];dimensions:number[];min:number[];max:number[];area:number;volume:number;triangles:number;vertices:number;boundaryEdges:number;nonManifoldEdges:number;orientationErrors:number;components:number;degenerate:number;duplicateFaces:number;selfIntersection:'Not checked';overhang:number};
export function validateMesh(mesh:Mesh):Metrics{
 const p=mesh.positions,f=mesh.indices,errors:string[]=[],warnings:string[]=[];
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 const vertices=p.length/3,triangles=f.length/3,parent=Array.from({length:vertices},(_,i)=>i);
 const root=(x:number):number=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
 const edges=new Map<string,{count:number;direction:number}>(),uniqueFaces=new Set<string>(),weld=new Map<string,number>(),ids:number[]=[];
 let finite=p.length%3===0,indicesValid=f.length%3===0,area=0,volume=0,degenerate=0,duplicateFaces=0,overhang=0;
 for(let i=0;i<vertices;i++){const key=`${p[i*3]},${p[i*3+1]},${p[i*3+2]}`;if(!weld.has(key))weld.set(key,i);ids[i]=weld.get(key)!;for(let k=0;k<3;k++){const value=p[i*3+k];finite&&=Number.isFinite(value);min[k]=Math.min(min[k],value);max[k]=Math.max(max[k],value);}}
 for(let i=0;i<f.length;i+=3){const v=[f[i],f[i+1],f[i+2]];if(v.some(x=>!Number.isInteger(x)||x<0||x>=vertices)){indicesValid=false;continue;}const [a,b,c]=v.map(x=>ids[x]),key=[a,b,c].sort((x,y)=>x-y).join(',');if(uniqueFaces.has(key))duplicateFaces++;uniqueFaces.add(key);
 parent[root(b)]=root(a);parent[root(c)]=root(a);
 for(const [x,y] of [[a,b],[b,c],[c,a]]){const key=x<y?`${x},${y}`:`${y},${x}`,e=edges.get(key)||{count:0,direction:0};e.count++;e.direction+=x<y?1:-1;edges.set(key,e);}
 const ax=p[a*3],ay=p[a*3+1],az=p[a*3+2],bx=p[b*3],by=p[b*3+1],bz=p[b*3+2],cx=p[c*3],cy=p[c*3+1],cz=p[c*3+2];
 const nx=(by-ay)*(cz-az)-(bz-az)*(cy-ay),ny=(bz-az)*(cx-ax)-(bx-ax)*(cz-az),nz=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax),length=Math.hypot(nx,ny,nz);
 if(length<1e-8)degenerate++;area+=length/2;volume+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;
 // Exclude horizontal floors and bottom caps; measure downward sloping surface normals.
 if(length>0&&nz<0&&Math.abs(nz/length)<.999)overhang=Math.max(overhang,Math.asin(-nz/length)*180/Math.PI);
 }
 let boundaryEdges=0,nonManifoldEdges=0,orientationErrors=0;for(const e of edges.values()){if(e.count===1)boundaryEdges++;if(e.count>2)nonManifoldEdges++;if(e.count===2&&e.direction!==0)orientationErrors++;}
 const used=new Set(f),components=new Set([...used].filter(x=>x<vertices).map(x=>root(ids[x]))).size;
 if(!finite)errors.push('Coordinates must be finite triplets.');if(!indicesValid)errors.push('Triangle indices are invalid.');if(degenerate)errors.push(`${degenerate} degenerate triangles.`);if(duplicateFaces)errors.push(`${duplicateFaces} duplicate faces.`);if(boundaryEdges)errors.push(`${boundaryEdges} boundary edges.`);if(nonManifoldEdges)errors.push(`${nonManifoldEdges} non-manifold edges.`);if(orientationErrors)errors.push(`${orientationErrors} inconsistent edges.`);if(components!==1)errors.push('Mesh must be one connected component.');if(!Number.isFinite(volume)||volume<=0)errors.push('Signed volume must be positive.');
 return {valid:errors.length===0,errors,warnings,dimensions:max.map((v,i)=>v-min[i]),min,max,area,volume,triangles,vertices,boundaryEdges,nonManifoldEdges,orientationErrors,components,degenerate,duplicateFaces,selfIntersection:'Not checked',overhang};
}
export function printWarnings(c:Config,m:Metrics):string[]{const w:string[]=[];if(c.mode==='hollow'&&c.wall<c.nozzle*2)w.push('Radial wall is thinner than two nozzle widths. Inspect extrusion paths; normal wall thickness may be smaller.');if(c.mode==='hollow'&&c.bottom<c.nozzle*3)w.push('Thin base: check the actual bottom layers in your slicer.');if(c.height/Math.min(m.dimensions[0],m.dimensions[1])>3)w.push('Tall, narrow design: consider a brim and a slower print.');if(c.baseDiameter<c.diameter*.5&&c.profile!=='straight')w.push('The base is narrow relative to the body. Check stability and bed adhesion.');if(m.overhang>45)w.push(`Sampled downward wall slope reaches ${m.overhang.toFixed(0)}° from vertical. Inspect overhangs in your slicer.`);if(m.dimensions.some((d,i)=>d>[c.printerX,c.printerY,c.printerZ][i]+.01))w.push('Model exceeds the selected printer volume. Resize or scale to fit before slicing.');if(m.triangles>100000)w.push('High triangle count may slow older devices and slicers.');if(c.mode==='spiral')w.push('Spiral envelope: choose spiral/vase mode, zero top layers and a suitable bottom thickness in your slicer. Inspect continuous perimeter paths; no compatibility guarantee.');return w;}
