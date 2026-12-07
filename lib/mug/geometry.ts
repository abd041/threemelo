import {LatheGeometry,Vector2,Vector3,TubeGeometry,CatmullRomCurve3} from 'three';
import {normalize,type Config} from './config.ts';
/** Centimeters in the editor; GLB root is scaled by .01 to standard meters. */
export function mugGeometry(input:Config){
  const c=normalize(input),r=c.diameter/2,b=c.base/2,h=c.height,w=c.wall,lip=c.preset==='camp'?w*1.65:w/2;
  const p:Vector2[]=[new Vector2(0,-h/2),new Vector2(b-w,-h/2),new Vector2(b-w*.25,-h/2+w*.2),new Vector2(b,-h/2+w)];
  // A rounded lip connects the outer wall to the cavity without a floating decal.
  p.push(new Vector2(r,h/2-lip));const rimStart=p.length-1;
  for(let i=1;i<=12;i++){const a=i*Math.PI/12;p.push(new Vector2(r-lip+Math.cos(a)*lip,h/2-lip+Math.sin(a)*lip));}
  const innerStart=p.length-1;p.push(new Vector2(b-w,-h/2+w*1.6),new Vector2(b-w*1.4,-h/2+w),new Vector2(0,-h/2+w));
  const body=new LatheGeometry(p,128,Math.PI/2),uv=body.getAttribute('uv'),pos=body.getAttribute('position');
  for(let i=0;i<uv.count;i++)uv.setY(i,(pos.getY(i)+h/2)/h);
  // Copy the seam exactly, avoiding floating-point gaps in exported meshes.
  for(let j=0;j<p.length;j++)pos.setXYZ(128*p.length+j,pos.getX(j),pos.getY(j),pos.getZ(j));
  // Regroup indices by material to retain a continuous shell in only three draw calls.
  const groups:number[][]=[[],[],[]],index=body.getIndex()!;
  const a=new Vector3(),bPoint=new Vector3(),cPoint=new Vector3();
  for(let i=0;i<128;i++)for(let j=0;j<p.length-1;j++){const group=j>=innerStart?1:j>=rimStart?2:0,at=(i*(p.length-1)+j)*6;for(let k=0;k<6;k+=3){const ids=[index.getX(at+k),index.getX(at+k+1),index.getX(at+k+2)];a.fromBufferAttribute(pos,ids[0]);bPoint.fromBufferAttribute(pos,ids[1]);cPoint.fromBufferAttribute(pos,ids[2]);if(bPoint.sub(a).cross(cPoint.sub(a)).lengthSq()>1e-16)groups[group].push(...ids);}}
  body.setIndex(groups.flat());let start=0;groups.forEach((g,i)=>{body.addGroup(start,g.length,i);start+=g.length;});body.computeBoundingSphere();
  const points:Vector3[]=[];const cy=c.handleHeight/2;
  for(let i=0;i<=48;i++){const a=-Math.PI/2+Math.PI*i/48,y=Math.sin(a)*cy,t=(y+h/2)/h,rad=b+(r-b)*t;points.push(new Vector3(rad-w*.45+Math.cos(a)*c.handleWidth,y,0));}
  const handle=new TubeGeometry(new CatmullRomCurve3(points),64,c.handleThickness/2,16,false);
  return {body,handle};
}
