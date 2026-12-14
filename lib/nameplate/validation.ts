import {analyze} from '../stl/geometry.ts';
export function validateMesh(p:Float32Array){
 if(p.length/9>95000)throw Error('Geometry exceeds 95,000 triangles. Shorten text or simplify the logo.');
 const metrics=analyze(p),faces=new Set<string>();let duplicates=0,signedVolume=0;const tolerance=metrics.diagnostics?.tolerance||1e-7;
 for(let i=0;i<p.length;i+=9){const vertices=[];for(let j=0;j<9;j+=3)vertices.push([0,1,2].map(k=>Math.round((p[i+j+k]-metrics.min[k])/tolerance)).join(','));const key=vertices.sort().join('|');if(faces.has(key))duplicates++;faces.add(key);
 const [ax,ay,az,bx,by,bz,cx,cy,cz]=Array.from(p.slice(i,i+9));signedVolume+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;}
 const passed=!!metrics.diagnostics?.closed&&!duplicates&&signedVolume>1e-6&&metrics.dimensions.every(d=>d>0&&d<=1000);
 return {...metrics,duplicates,signedVolume,passed};
}
export type Validation=ReturnType<typeof validateMesh>;
