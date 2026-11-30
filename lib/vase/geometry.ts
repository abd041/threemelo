import {parseConfig,type Config,type Quality} from './config.ts';
import {outerRadius} from './profile.ts';
export type Mesh={positions:Float32Array;indices:Uint32Array;capacity:number;opening:number;baseWidth:number;quality:Quality};
export function generateMesh(input:Config,quality:Quality='standard'):Mesh{
 const c=parseConfig(input);if(!['draft','standard','high'].includes(quality))throw Error('Unknown mesh quality.');
 const sizes={draft:[64,32],standard:[128,64],high:[256,128]} as const;
 let n=Math.max(sizes[quality][0],c.pattern==='smooth'?0:c.ribs*(quality==='draft'?3:6));
 const sides=c.section==='hexagon'?6:c.section==='octagon'?8:c.section==='rounded-triangle'?3:c.sides;
 n=Math.ceil(n/sides)*sides;const m=sizes[quality][1],hollow=c.mode==='hollow',rings=hollow?m+2:m+1;
 const coords:number[]=[],faces:number[]=[];let minInner=Infinity,baseWidth=0;
 const add=(x:number,y:number,z:number)=>{coords.push(x,y,z);return coords.length/3-1;};
 const tri=(a:number,b:number,d:number)=>faces.push(a,b,d);
 const ring=(z:number,inner:boolean)=>{for(let i=0;i<n;i++){const a=2*Math.PI*i/n,t=z/c.height,outer=outerRadius(c,t,a),r=outer-(inner?c.wall:0);if(!Number.isFinite(r)||r<.5)throw Error('The inner radius collapses. Increase the narrowest diameter or reduce pattern depth and wall thickness.');if(inner&&z===c.height)minInner=Math.min(minInner,r);if(!inner&&z===0)baseWidth=Math.max(baseWidth,2*r);add(r*Math.cos(a),r*Math.sin(a),z);}};
 if(hollow){ring(0,false);for(let j=0;j<=m;j++)ring(c.bottom+(c.height-c.bottom)*j/m,false);}else for(let j=0;j<=m;j++)ring(c.height*j/m,false);
 const connect=(offset:number,count:number,reverse:boolean)=>{for(let j=0;j<count-1;j++)for(let i=0;i<n;i++){const a=offset+j*n+i,b=offset+j*n+(i+1)%n,d=offset+(j+1)*n+i,e=offset+(j+1)*n+(i+1)%n;if(reverse){tri(a,d,b);tri(b,d,e);}else{tri(a,b,d);tri(b,e,d);}}};
 connect(0,rings,false);
 const bottom=add(0,0,0);for(let i=0;i<n;i++)tri(bottom,(i+1)%n,i);
 const top=(rings-1)*n;
 let capacity=0;
 if(hollow){const inner=coords.length/3;for(let j=0;j<=m;j++)ring(c.bottom+(c.height-c.bottom)*j/m,true);connect(inner,m+1,true);
 const floor=add(0,0,c.bottom);for(let i=0;i<n;i++)tri(floor,inner+i,inner+(i+1)%n);
 const lip=inner+m*n;for(let i=0;i<n;i++){const next=(i+1)%n;tri(top+i,top+next,lip+i);tri(top+next,lip+next,lip+i);}
 // Integrate the actual piecewise planar cavity, closed with a temporary top fan.
 const volumeTri=(a:number,b:number,d:number)=>{const ax=coords[a*3],ay=coords[a*3+1],az=coords[a*3+2]-c.bottom,bx=coords[b*3],by=coords[b*3+1],bz=coords[b*3+2]-c.bottom,dx=coords[d*3],dy=coords[d*3+1],dz=coords[d*3+2]-c.bottom;return (ax*(by*dz-bz*dy)+ay*(bz*dx-bx*dz)+az*(bx*dy-by*dx))/6;};
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=inner+j*n+i,b=inner+j*n+(i+1)%n,d=inner+(j+1)*n+i,e=inner+(j+1)*n+(i+1)%n;capacity+=volumeTri(a,b,d)+volumeTri(b,e,d);}
 for(let i=0;i<n;i++){const a=lip+i,b=lip+(i+1)%n;capacity+=(coords[a*3]*coords[b*3+1]-coords[a*3+1]*coords[b*3])*(c.height-c.bottom)/6;}
 }else{const cap=add(0,0,c.height);for(let i=0;i<n;i++)tri(cap,top+i,top+(i+1)%n);}
 return {positions:new Float32Array(coords),indices:new Uint32Array(faces),capacity,opening:hollow?minInner*2:0,baseWidth,quality};
}
