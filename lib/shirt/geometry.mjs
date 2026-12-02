import * as T from 'three';
export const garmentProfiles={classic:{width:.78,length:1.25,sleeve:.59,cuff:.235},oversized:{width:.91,length:1.38,sleeve:.76,cuff:.29},slim:{width:.69,length:1.25,sleeve:.48,cuff:.21}};
export function surface(u,v,back=false,style='classic') {
  const p=garmentProfiles[style],a=Math.abs(u),width=p.width,x=u*width,neck=.31;
  const top=a<neck/width ? (back?1.035:.79)+(back?.055:.30)*(a*width/neck)**2 : 1.09-.15*(a-neck/width)/(1-neck/width);
  const y=-p.length+v*(top+p.length),envelope=Math.pow(Math.max(0,1-u*u),.42);
  const folds=(.024*Math.sin(u*22+y*4)*Math.pow(a,1.7)+.012*Math.sin(y*16+u*5)*Math.pow(1-v,3))*Math.sin(a*Math.PI);
  const armDepth=y>.40?.2106*Math.sqrt(Math.max(0,1-((y-.67)/.27)**2)):0;
  return [x,y,(.235*envelope*(.93+.07*Math.cos(y*2))+armDepth*Math.pow(a,8)+folds+.003)*(back?-1:1)];
}
function grid(n,m,fn,flip=false){const pos=[],uv=[],idx=[];for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const {point,tex}=fn(i/n,j/m);pos.push(...point);uv.push(...tex);}for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;idx.push(...(flip?[a,c,b,b,c,d]:[a,b,c,b,d,c]));}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
export function garmentGeometry(style='classic') {
  if(!garmentProfiles[style])throw Error('Unknown garment style');
  const parts=[],p=garmentProfiles[style];
  for(const back of [false,true]){
    const geometry=grid(64,64,(u,v)=>{const point=surface(u*2-1,v,back,style);return {point,tex:[.5+(back?-point[0]:point[0])/3.6,.5+point[1]/3.2]};},back);
    parts.push({name:back?'Back panel':'Front panel',geometry,side:back?'back':'front'});
  }
  for(const sign of [-1,1]){
    parts.push({name:'Shoulder seam',side:'cloth',geometry:grid(24,8,(u,v)=>{const x=sign*(.31/p.width+(1-.31/p.width)*u),f=surface(x,1,false,style),b=surface(x,1,true,style);return {point:[f[0],T.MathUtils.lerp(f[1],b[1],v)+.018*Math.sin(v*Math.PI),T.MathUtils.lerp(f[2],b[2],v)],tex:[u,v]};},sign===1)});
    const axis=new T.Vector3(sign*.9,-.435,0).normalize(),cross=new T.Vector3(sign*.435,.9,0).normalize();
    const sleevePoint=(t,v,extra=0)=>{const a=v*Math.PI*2,r=T.MathUtils.lerp(.27,p.cuff,t)+extra,center=new T.Vector3(sign*(p.width-.002),.67,0).addScaledVector(axis,t*p.sleeve);center.x+=cross.x*t*Math.cos(a)*r;center.y+=(1-.1*t)*Math.cos(a)*r;center.z=Math.sin(a)*(r*.78+.003)+.008*Math.sin(a*9+t*8)*Math.sin(Math.PI*t);return center.toArray();};
    parts.push({name:'Sleeve',side:'cloth',geometry:grid(24,48,(t,v)=>({point:sleevePoint(t,v),tex:[t*2,v]}),sign===-1)});
    const cuff=new T.CatmullRomCurve3(Array.from({length:65},(_,i)=>new T.Vector3(...sleevePoint(1,i/64,.001))));parts.push({name:'Cuff stitching',side:'seam',geometry:new T.TubeGeometry(cuff,64,.006,5,false)});
  }
  const neck=[];for(let i=0;i<=48;i++)neck.push(new T.Vector3(...surface((-.31+.62*i/48)/p.width,1,false,style)));for(let i=0;i<=48;i++)neck.push(new T.Vector3(...surface((.31-.62*i/48)/p.width,1,true,style)));
  parts.push({name:'Ribbed crew collar',side:'seam',geometry:new T.TubeGeometry(new T.CatmullRomCurve3(neck,true),128,.019,8,true)});
  for(const back of [false,true]){const hem=new T.CatmullRomCurve3(Array.from({length:65},(_,i)=>new T.Vector3(...surface(i/32-1,.016,back,style))));parts.push({name:'Hem stitching',side:'seam',geometry:new T.TubeGeometry(hem,64,.004,4,false)});}
  return parts;
}
