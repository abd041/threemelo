import {validateLithophane,type Metrics} from './validation.ts';
type Mesh={positions:Float32Array;indices:Uint32Array};
export function exportSTL(mesh:Mesh,binary=true,checked?:Metrics):ArrayBuffer|string{
 const report=checked??validateLithophane(mesh);if(!report.valid)throw Error(report.errors.join(' '));
 const {positions:p,indices:f}=mesh,count=f.length/3;
 if(!binary&&count>300000)throw Error('ASCII text exceeds the safe text budget. Choose binary STL or a lower resolution.');
 const buffer=binary?new ArrayBuffer(84+50*count):new ArrayBuffer(0),view=new DataView(buffer);let offset=84;const lines:string[]=[];
 if(binary){new Uint8Array(buffer,0,80).set(new TextEncoder().encode('ThreeMelo lithophane | millimeters | Z up'));view.setUint32(80,count,true);}else lines.push('solid ThreeMelo_lithophane_mm');
 for(let i=0;i<f.length;i+=3){const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const length=Math.hypot(nx,ny,nz);nx/=length;ny/=length;nz/=length;
 if(binary){for(const n of [nx,ny,nz,p[a],p[a+1],p[a+2],p[b],p[b+1],p[b+2],p[c],p[c+1],p[c+2]]){view.setFloat32(offset,n,true);offset+=4;}view.setUint16(offset,0,true);offset+=2;}
 else lines.push(`facet normal ${nx} ${ny} ${nz}\n outer loop\n  vertex ${p[a]} ${p[a+1]} ${p[a+2]}\n  vertex ${p[b]} ${p[b+1]} ${p[b+2]}\n  vertex ${p[c]} ${p[c+1]} ${p[c+2]}\n endloop\nendfacet`);
 }
 return binary?buffer:lines.join('\n')+'\nendsolid ThreeMelo_lithophane_mm\n';
}
export function exportName(shape:string){return `threemelo-lithophane-${shape.replace(/[^a-z0-9-]/gi,'').slice(0,30)||'model'}.stl`;}
