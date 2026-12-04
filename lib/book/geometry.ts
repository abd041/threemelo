import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {Config,Side} from './config.ts';
export function buildScene(c:Config,maps:Partial<Record<Side,T.Texture>>={},pages?:T.Texture){
  const root=new T.Group(),scale=3/c.height,w=c.width*scale,h=3,d=c.spineWidth*scale,board=c.coverThickness*scale,overhang=c.overhang*scale;
  const roughness=c.roughness,coat=c.finish==='glossy'?1:c.finish==='satin'?.35:c.finish==='soft'?.05:0;
  const cover=new T.MeshPhysicalMaterial({color:c.cover,roughness,metalness:0,clearcoat:coat,clearcoatRoughness:.15,reflectivity:c.reflectivity});
  const spine=cover.clone();spine.color.set(c.spine);
  const paper=new T.MeshStandardMaterial({color:c.paper,roughness:1,map:pages??null});
  const artwork=(side:Side)=>new T.MeshPhysicalMaterial({color:maps[side]?0xffffff:side==='spine'?c.spine:c.cover,map:maps[side]??null,roughness,clearcoat:coat,reflectivity:c.reflectivity,polygonOffset:true,polygonOffsetFactor:-1});
  const art={front:artwork('front'),back:artwork('back'),spine:artwork('spine')};
  function box(parent:T.Group,width:number,height:number,depth:number,material:T.Material,r=.015){const mesh=new T.Mesh(new RoundedBoxGeometry(width,height,depth,2,Math.min(r,width/4,height/4,depth/4)),material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  function face(parent:T.Group,width:number,height:number,z:number,side:'front'|'back'){const mesh=new T.Mesh(new T.PlaneGeometry(width,height),art[side]);mesh.position.z=z;mesh.rotation.y=side==='back'?Math.PI:0;parent.add(mesh);}
  function book(){const g=new T.Group();
    const pw=Math.max(.1,w-2*overhang-.02),ph=h-2*overhang;
    box(g,pw,ph,c.depth*scale,paper,.018).position.x=.01;
    for(const sign of [-1,1]){box(g,w,h,board,cover).position.z=sign*(d/2-board/2);face(g,w-.006,h-.006,sign*(d/2+.001),sign>0?'front':'back');}
    box(g,Math.max(board,.022),h,d,spine,.02).position.x=-w/2;
    const curved=new T.PlaneGeometry(d,h,16,1),positions=curved.attributes.position;
    for(let i=0;i<positions.count;i++){const z=positions.getX(i),u=z/d+.5;positions.setXYZ(i,-w/2-Math.max(board,.022)/2-.001-Math.sin(u*Math.PI)*(c.binding==='hardcover'?.018:.01),positions.getY(i),z);}
    curved.computeVertexNormals();g.add(new T.Mesh(curved,art.spine));
    return g;
  }
  function device(phone=false){const g=new T.Group(),dh=phone?2.65:3,dw=phone?1.3:2.12;
    const frame=new T.MeshPhysicalMaterial({color:'#252b34',roughness:.26,metalness:.65});box(g,dw,dh,.105,frame,.08);
    const glass=new T.MeshStandardMaterial({color:'#0b0c10',roughness:.2});box(g,dw-.055,dh-.055,.012,glass,.06).position.z=.056;
    // Letterbox the cover within generic device screens instead of distorting its trim ratio.
    const screenWidth=Math.min(dw-.15,(dh-.22)*c.width/c.height),screenHeight=screenWidth*c.height/c.width;
    const screen=new T.Mesh(new T.PlaneGeometry(screenWidth,screenHeight),new T.MeshBasicMaterial({map:maps.front??null,color:maps.front?'#ffffff':c.cover}));screen.position.z=.065;g.add(screen);
    const dot=new T.Mesh(new T.CircleGeometry(.016,12),new T.MeshBasicMaterial({color:'#687483'}));dot.position.set(0,dh/2-.055,.066);g.add(dot);return g;
  }
  function add(g:T.Group,x=0,y=0,z=0,rx=0,ry=0,rz=0){g.position.set(x,y,z);g.rotation.set(rx,ry,rz);root.add(g);}
  switch(c.preset){
    case 'flat':add(book(),0,0,0,-Math.PI/2,0,-.15);break;
    case 'floating':add(book(),0,.3,0,-.12,-.13,-.13);break;
    case 'stack':for(let i=0;i<3;i++)add(book(),(i-1)*.08,i*(d+.025),0,-Math.PI/2,0,(i-1)*.12);break;
    case 'pair':add(book(),-w*.59,0,.08,0,-.12);add(book(),w*.59,0,0,0,Math.PI+.12);break;
    case 'multiple':for(let i=0;i<3;i++)add(book(),(i-1)*w*.85,0,(i-1)*-.3,0,-.25);break;
    case 'tablet':add(device());break;
    case 'phone':add(device(true));break;
    case 'combo':add(book(),-w*.58,0,.12,0,-.1);add(device(),w*.57,0,-.12,0,.1);break;
    default:add(book());
  }
  root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(root),center=bounds.getCenter(new T.Vector3());root.position.sub(center);root.updateMatrixWorld(true);
  // Materials can be shared by all books in a stack. Dispose each resource once.
  return root;
}
export function disposeGroup(group:T.Object3D){const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>();group.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>ms.add(m));}});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());group.clear();}
