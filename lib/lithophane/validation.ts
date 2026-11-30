export type Metrics={valid:boolean;errors:string[];dimensions:number[];min:number[];max:number[];area:number;volume:number;triangles:number;vertices:number;boundaryEdges:number;nonManifoldEdges:number;orientationErrors:number;components:number;degenerate:number;duplicateFaces:number;weldTolerance:number;selfIntersection:string};
type Mesh={positions:Float32Array;indices:Uint32Array};
const capacity=(n:number)=>2**Math.ceil(Math.log2(Math.max(2,n*2)));
const hash=(a:number,b:number,c:number)=>((Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))>>>0);
/** Typed hash tables and sorted integer edge keys keep million-face checks bounded.
 * Welding uses quantized cells, not a nearest-neighbour distance search. */
export function validateLithophane({positions:p,indices:f}:Mesh):Metrics{
 const vertices=p.length/3,triangles=f.length/3,errors:string[]=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 if(!Number.isInteger(vertices)||!Number.isInteger(triangles)||vertices<4||vertices>1400000||triangles>2800000)throw Error('Invalid mesh size.');
 for(let i=0;i<p.length;i++){if(!Number.isFinite(p[i]))throw Error('Non-finite mesh coordinate.');const k=i%3;min[k]=Math.min(min[k],p[i]);max[k]=Math.max(max[k],p[i]);}
 for(const i of f)if(!Number.isInteger(i)||i<0||i>=vertices)throw Error('Invalid mesh index.');
 const dimensions=max.map((v,i)=>v-min[i]),weldTolerance=Math.max(1e-7,Math.max(...dimensions)*1e-8),ids=new Uint32Array(vertices),weld=new Uint32Array(capacity(vertices)),wm=weld.length-1;
 const q=(i:number,k:number)=>Math.round((p[i*3+k]-min[k])/weldTolerance);
 for(let i=0;i<vertices;i++){const x=q(i,0),y=q(i,1),z=q(i,2);let h=hash(x,y,z)&wm;while(weld[h]){const j=weld[h]-1;if(q(j,0)===x&&q(j,1)===y&&q(j,2)===z)break;h=(h+1)&wm;}if(!weld[h])weld[h]=i+1;ids[i]=weld[h]-1;}
 const parent=new Uint32Array(vertices),used=new Uint8Array(vertices),edges=new Float64Array(f.length),faces=new Uint32Array(capacity(triangles)),fm=faces.length-1;
 for(let i=0;i<vertices;i++)parent[i]=i;
 const root=(x:number)=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
 let area=0,volume=0,degenerate=0,duplicateFaces=0;
 for(let i=0;i<f.length;i+=3){const a=ids[f[i]],b=ids[f[i+1]],c=ids[f[i+2]],low=Math.min(a,b,c),high=Math.max(a,b,c),mid=a+b+c-low-high;let h=hash(low,mid,high)&fm;
 while(faces[h]){const j=(faces[h]-1)*3,x=ids[f[j]],y=ids[f[j+1]],z=ids[f[j+2]];if(Math.min(x,y,z)===low&&Math.max(x,y,z)===high&&x+y+z-low-high===mid){duplicateFaces++;break;}h=(h+1)&fm;}if(!faces[h])faces[h]=i/3+1;
 parent[root(b)]=root(a);parent[root(c)]=root(a);used[a]=used[b]=used[c]=1;
 edges[i]=(Math.min(a,b)*vertices+Math.max(a,b))*2+(a<b?0:1);edges[i+1]=(Math.min(b,c)*vertices+Math.max(b,c))*2+(b<c?0:1);edges[i+2]=(Math.min(c,a)*vertices+Math.max(c,a))*2+(c<a?0:1);
 const ax=p[a*3],ay=p[a*3+1],az=p[a*3+2],bx=p[b*3],by=p[b*3+1],bz=p[b*3+2],cx=p[c*3],cy=p[c*3+1],cz=p[c*3+2],nx=(by-ay)*(cz-az)-(bz-az)*(cy-ay),ny=(bz-az)*(cx-ax)-(bx-ax)*(cz-az),nz=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax),length=Math.hypot(nx,ny,nz);
 if(a===b||b===c||a===c||length<=weldTolerance*weldTolerance)degenerate++;
 area+=length/2;volume+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;
 }
 edges.sort();let boundaryEdges=0,nonManifoldEdges=0,orientationErrors=0,components=0;
 for(let i=0;i<edges.length;){let j=i+1;const key=Math.floor(edges[i]/2);while(j<edges.length&&Math.floor(edges[j]/2)===key)j++;if(j-i===1)boundaryEdges++;else if(j-i>2)nonManifoldEdges++;else if(edges[i]===edges[i+1])orientationErrors++;i=j;}
 for(let i=0;i<vertices;i++)if(used[i]&&root(i)===i)components++;
 if(degenerate)errors.push(`${degenerate} degenerate triangles.`);if(duplicateFaces)errors.push(`${duplicateFaces} duplicate faces.`);if(boundaryEdges)errors.push(`${boundaryEdges} open edges.`);if(nonManifoldEdges)errors.push(`${nonManifoldEdges} non-manifold edges.`);if(orientationErrors)errors.push(`${orientationErrors} inconsistent edges.`);if(components!==1)errors.push('Mesh must be one connected component.');if(!Number.isFinite(volume)||volume<=0)errors.push('Signed volume must be positive.');
 return {valid:!errors.length,errors,dimensions,min,max,area,volume,triangles,vertices,boundaryEdges,nonManifoldEdges,orientationErrors,components,degenerate,duplicateFaces,weldTolerance,selfIntersection:'Not checked; inspect the model in your slicer.'};
}
