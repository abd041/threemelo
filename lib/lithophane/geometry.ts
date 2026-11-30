import {artworkSize,qualityPlan,validateSettings,type Settings} from './config.ts';
import {makeSampler,thickness,type Raster} from './image.ts';
export type LithoMesh={positions:Float32Array;indices:Uint32Array;thicknesses:Float32Array;resolution:{cols:number;rows:number;angular:number;radial:number};minThickness:number;maxThickness:number;spacing:number[];imagePreview:Uint8ClampedArray;previewWidth:number;previewHeight:number};
export function buildLithophane(source:Raster,input:Settings,purpose:'interactive'|'preview'|'export'='preview',deviceMemory=8):LithoMesh{
 const c=validateSettings(input),plan=qualityPlan(c,purpose,deviceMemory),[width,height]=artworkSize(c),sample=makeSampler(source,c,width/height);
 const polar=plan.angular>0,closed=c.shape==='cylinder',curved=c.shape==='curved'||c.shape==='cylinder'||(c.shape==='nightlight'&&c.nightCurved),border=c.frame?c.frameWidth:0;
 const positions=new Float32Array(plan.vertices*3+96),thicknesses=new Float32Array(plan.vertices+32),faces=new Uint32Array(plan.triangles*3+192);let vertex=0,face=0,minThickness=Infinity,maxThickness=-Infinity;
 const add=(x:number,y:number,z:number,t:number)=>{if(![x,y,z,t].every(Number.isFinite))throw Error('Non-finite model coordinates.');const i=vertex++;positions.set([x,y,z],i*3);thicknesses[i]=t;return i;};
 const tri=(a:number,b:number,d:number)=>{faces.set([a,b,d],face);face+=3;};
 const quad=(a:number,b:number,d:number,e:number)=>{tri(a,b,d);tri(b,e,d);};
 const mappedThickness=(x:number,z:number,edge:boolean)=>{const t=edge?c.frameThickness:thickness(sample(x/width+.5,.5-z/height),c);minThickness=Math.min(minThickness,t);maxThickness=Math.max(maxThickness,t);return t;};
 if(!polar){
 const xs=Array.from({length:plan.cols},(_,i)=>(closed?i/plan.cols:i/(plan.cols-1))*width-width/2),zs=Array.from({length:plan.rows},(_,j)=>j/(plan.rows-1)*height-height/2);
 if(border){if(!closed){xs.unshift(-width/2-border);xs.push(width/2+border);}zs.unshift(-height/2-border);zs.push(height/2+border);}
 const cols=xs.length,rows=zs.length,n=cols*rows,angle=closed?Math.PI*2:c.angle*Math.PI/180,radius=closed?c.diameter/2:width/angle;
 for(let layer=0;layer<2;layer++)for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
 const x=xs[i],z=zs[j],edge=!!border&&(Math.abs(z)>=height/2-1e-9||(!closed&&Math.abs(x)>=width/2-1e-9)),t=mappedThickness(x,z,edge),d=layer===0?t:0,theta=x/radius;
 if(curved)add((radius+d)*Math.sin(theta),(closed?0:radius)-(radius+d)*Math.cos(theta),z+height/2+border,t);else add(x,-d,z+height/2+border,t);
 }
 for(let j=0;j<rows-1;j++)for(let i=0;i<(closed?cols:cols-1);i++){const a=j*cols+i,b=j*cols+(i+1)%cols,d=(j+1)*cols+i,e=(j+1)*cols+(i+1)%cols;quad(a,b,d,e);quad(a+n,d+n,b+n,e+n);}
 if(closed){for(let i=0;i<cols;i++){const next=(i+1)%cols,a=i,b=next,top=(rows-1)*cols;quad(a+n,b+n,a,b);quad(top+b+n,top+a+n,top+b,top+a);}}
 else{const edge:number[]=[];for(let i=0;i<cols;i++)edge.push(i);for(let j=1;j<rows;j++)edge.push(j*cols+cols-1);for(let i=cols-2;i>=0;i--)edge.push((rows-1)*cols+i);for(let j=rows-2;j>0;j--)edge.push(j*cols);for(let i=0;i<edge.length;i++){const a=edge[i],b=edge[(i+1)%edge.length];quad(a+n,b+n,a,b);}}
 }else{
 const angular=plan.angular,radial=plan.radial,rings=radial+(border?1:0),boundary:([number,number])[]=[];
 let heart:({angle:number;r:number})[]=[];
 if(c.shape==='heart'){
 const points=Array.from({length:4096},(_,i)=>{const a=i/4096*Math.PI*2;return [16*Math.sin(a)**3,13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)];});const bottom=Math.min(...points.map(p=>p[1])),top=Math.max(...points.map(p=>p[1]));
 heart=points.map(([x,z])=>{x/=32;z=(z-bottom)/(top-bottom)-.5;return {angle:(Math.atan2(z,x)+Math.PI*2)%(Math.PI*2),r:Math.hypot(x,z)};}).sort((a,b)=>a.angle-b.angle);heart=[{angle:heart.at(-1)!.angle-Math.PI*2,r:heart.at(-1)!.r},...heart,{angle:heart[0].angle+Math.PI*2,r:heart[0].r}];
 }
 for(let i=0;i<angular;i++){
 const a=i/angular*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);let r=.5;
 if(c.shape==='heart'){let lo=0,hi=heart.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(heart[mid].angle<a)lo=mid;else hi=mid;}const p=heart[lo],q=heart[hi];r=p.r+(q.r-p.r)*(a-p.angle)/(q.angle-p.angle);}
 if(c.shape==='flat'){const hw=width/2,hh=height/2,corner=c.cornerRadius;let distance=Math.min(hw/(Math.abs(dx)||1e-20),hh/(Math.abs(dz)||1e-20));if(Math.abs(dx*distance)>hw-corner&&Math.abs(dz*distance)>hh-corner){const cx=hw-corner,cz=hh-corner,dot=Math.abs(dx)*cx+Math.abs(dz)*cz;distance=dot+Math.sqrt(Math.max(0,dot*dot-cx*cx-cz*cz+corner*corner));}boundary.push([dx*distance/width,dz*distance/height]);}
 else boundary.push([dx*r,dz*r]);
 }
 const perLayer=1+angular*rings;
 for(let layer=0;layer<2;layer++){const centerT=mappedThickness(0,0,false);add(0,layer===0?-centerT:0,height/2+border,centerT);for(let ring=1;ring<=rings;ring++)for(let i=0;i<angular;i++){
 const [bx,bz]=boundary[i],outer=ring>radial,x=outer?bx*(width+2*border):bx*width*ring/radial,z=outer?bz*(height+2*border):bz*height*ring/radial,t=mappedThickness(x,z,!!border&&ring>=radial);add(x,layer===0?-t:0,z+height/2+border,t);
 }}
 for(let i=0;i<angular;i++){const next=(i+1)%angular;tri(0,1+i,1+next);tri(perLayer,perLayer+1+next,perLayer+1+i);}
 for(let ring=0;ring<rings-1;ring++)for(let i=0;i<angular;i++){const a=1+ring*angular+i,b=1+ring*angular+(i+1)%angular,d=a+angular,e=b+angular;quad(a,d,b,e);quad(a+perLayer,b+perLayer,d+perLayer,e+perLayer);}
 const start=1+(rings-1)*angular;for(let i=0;i<angular;i++){const a=start+i,b=start+(i+1)%angular;quad(a+perLayer,b+perLayer,a,b);}
 }
 if(vertex>positions.length/3||face>faces.length)throw Error('Mesh allocation exceeded its budget.');
 const previewWidth=Math.min(480,Math.max(32,Math.round(480*Math.min(1,width/height)))),previewHeight=Math.min(480,Math.max(32,Math.round(480*Math.min(1,height/width)))),imagePreview=new Uint8ClampedArray(previewWidth*previewHeight*4);
 for(let j=0;j<previewHeight;j++)for(let i=0;i<previewWidth;i++){const luminance=sample(i/(previewWidth-1),j/(previewHeight-1)),v=Math.round(255*(c.invert?1-luminance:luminance)),k=(j*previewWidth+i)*4;imagePreview.set([v,v,v,255],k);}
 return {positions:positions.slice(0,vertex*3),indices:faces.slice(0,face),thicknesses:thicknesses.slice(0,vertex),resolution:{cols:plan.cols,rows:plan.rows,angular:plan.angular,radial:plan.radial},minThickness,maxThickness,spacing:[plan.spacingX,plan.spacingY],imagePreview,previewWidth,previewHeight};
}
