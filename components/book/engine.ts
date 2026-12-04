import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildScene,disposeGroup} from '../../lib/book/geometry.ts';
import {defaults,exportSize,lights,type Config,type Side} from '../../lib/book/config.ts';
import {canvas,fitArtwork,spineArtwork,wrapPanel,paintBackground,type Artworks} from '../../lib/book/artwork.ts';
export type View='angle'|'front'|'back'|'left'|'right'|'top';
export function createBookStudio(host:HTMLElement,onError:(message:string)=>void){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  const gl=renderer.getContext(),mem=(navigator as Navigator & {deviceMemory?:number}).deviceMemory;
  const maxExport=Math.min(4096,renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),((mem&&mem<=4)||matchMedia('(max-width:767px)').matches)?2048:4096);
  const maxTexture=Math.min(maxExport,2048),scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.02,100);
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,matchMedia('(pointer:coarse)').matches?1.5:2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.setClearColor(0,0);renderer.domElement.setAttribute('aria-hidden','true');host.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.autoRotateSpeed=.65;controls.screenSpacePanning=true;controls.maxPolarAngle=Math.PI*.95;
  const key=new T.DirectionalLight('#fff8f1',3),fill=new T.DirectionalLight('#e8efff',.8),ambient=new T.HemisphereLight('#ffffff','#9b9eae',1.8);
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.025;key.shadow.bias=-.0001;key.shadow.camera.left=-8;key.shadow.camera.right=8;key.shadow.camera.top=8;key.shadow.camera.bottom=-8;key.shadow.camera.far=30;
  fill.position.set(5,3,-5);scene.add(key,fill,ambient);
  const pageCanvas=canvas(64,512),pc=pageCanvas.getContext('2d')!;pc.fillStyle='#ffffff';pc.fillRect(0,0,64,512);for(let i=0;i<512;i+=3){pc.fillStyle=i%9===0?'#cecac0':'#e6e3dc';pc.fillRect(0,i,64,1);}
  const pageTexture=new T.CanvasTexture(pageCanvas);pageTexture.colorSpace=T.SRGBColorSpace;pageTexture.wrapS=pageTexture.wrapT=T.RepeatWrapping;
  const contactCanvas=canvas(128,128),cx=contactCanvas.getContext('2d')!,gradient=cx.createRadialGradient(64,64,3,64,64,63);gradient.addColorStop(0,'rgba(0,0,0,.65)');gradient.addColorStop(.4,'rgba(0,0,0,.3)');gradient.addColorStop(1,'rgba(0,0,0,0)');cx.fillStyle=gradient;cx.fillRect(0,0,128,128);
  const contactTexture=new T.CanvasTexture(contactCanvas),contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,opacity:.3}));contact.rotation.x=-Math.PI/2;
  const shadow=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({opacity:.22}));shadow.rotation.x=-Math.PI/2;shadow.receiveShadow=true;
  const floorCanvas=canvas(128,128),fc=floorCanvas.getContext('2d')!,fg=fc.createRadialGradient(64,64,0,64,64,64);fg.addColorStop(0,'#ffffff');fg.addColorStop(.45,'#bbbbbb');fg.addColorStop(1,'#000000');fc.fillStyle=fg;fc.fillRect(0,0,128,128);const floorTexture=new T.CanvasTexture(floorCanvas);
  const floor=new T.Mesh(new T.PlaneGeometry(22,22),new T.MeshStandardMaterial({color:'#e7e8e8',roughness:1,transparent:true,alphaMap:floorTexture,opacity:.65,depthWrite:false}));floor.rotation.x=-Math.PI/2;scene.add(contact,shadow,floor);
  let model=new T.Group(),textures:Partial<Record<Side,T.CanvasTexture>>={},settings={...defaults},artworks:Artworks={},disposed=false,busy=false,lost=false,frame=0,visible=true,geometryKey='',textureKey='',artVersion=0;
  let radius=2,view:View='angle';const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(){frame=0;if(disposed||busy||lost||document.hidden||!visible)return;controls.update();renderer.render(scene,camera);if(controls.autoRotate)invalidate();}
  function invalidate(){if(!frame&&!disposed&&!busy&&!lost&&!document.hidden&&visible)frame=requestAnimationFrame(draw);}
  controls.addEventListener('change',invalidate);
  function fit(next:View=view){view=next;const box=new T.Box3().setFromObject(model);if(box.isEmpty())return;const size=box.getSize(new T.Vector3());radius=size.length()/2;
    const angle=Math.min(T.MathUtils.degToRad(camera.fov)/2,Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov)/2)*camera.aspect));
    const directions:Record<View,number[]>={angle:[-.85,['flat','stack'].includes(settings.preset)?1.5:.65,1.35],front:[0,0,1],back:[0,0,-1],left:[-1,0,0],right:[1,0,0],top:[0,1,.001]};
    controls.target.copy(box.getCenter(new T.Vector3()));camera.position.copy(controls.target).add(new T.Vector3(...directions[next]).normalize().multiplyScalar(radius/Math.sin(angle)*1.04));
    controls.minDistance=radius*1.1;controls.maxDistance=radius*12;camera.near=Math.max(.01,radius/100);camera.far=radius*50;camera.updateProjectionMatrix();controls.update();invalidate();
  }
  function resize(){if(busy||disposed)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),old=camera.aspect;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(geometryKey&&Math.abs(old-camera.aspect)>.05)fit();invalidate();}
  const observer=new ResizeObserver(resize);observer.observe(host);
  const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible){cancelAnimationFrame(frame);frame=0;}else invalidate();},{rootMargin:'100px'});intersection.observe(host);
  function visibility(){if(document.hidden){cancelAnimationFrame(frame);frame=0;}else invalidate();}document.addEventListener('visibilitychange',visibility);
  function makeTexture(source:HTMLCanvasElement){const t=new T.CanvasTexture(source);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
  function update(c:Config,art:Artworks=artworks){
    if(disposed)return;const previous=settings;settings=c;if(art!==artworks){artVersion++;artworks=art;}
    const tk=JSON.stringify([artVersion,c.width,c.height,c.spineWidth,c.frontFit,c.backFit,c.spineFit,c.wrap,c.wrapBack,c.wrapFront,c.cover,c.spine,c.title,c.author,c.publisher,c.font,c.fontSize,c.bold,c.textColor,c.alignment,c.direction,c.textPosition]);
    if(tk!==textureKey){const old=textures;textures={};
      for(const side of ['front','back','spine'] as const){const source=c.wrap&&art.wrap?wrapPanel(art.wrap.canvas,side,c):art[side]?.canvas;
        if(source){const ratio=(side==='spine'?c.spineWidth:c.width)/c.height;const target=fitArtwork(source,Math.max(64,maxTexture*Math.min(1,ratio)),maxTexture*Math.min(1,1/ratio),c[`${side}Fit`],side==='spine'?c.spine:c.cover);textures[side]=makeTexture(target);}
        else if(side==='spine')textures.spine=makeTexture(spineArtwork(c,maxTexture));
      }
      Object.values(old).forEach(t=>{t.dispose();const image=t.image as HTMLCanvasElement;image.width=image.height=1;});textureKey=tk;
    }
    const gk=JSON.stringify([textureKey,c.preset,c.binding,c.depth,c.coverThickness,c.overhang,c.finish,c.roughness,c.reflectivity,c.paper]);
    if(gk!==geometryKey){scene.remove(model);disposeGroup(model);model=buildScene(c,textures,pageTexture);scene.add(model);const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3());
      const bottom=bounds.min.y-(c.preset==='floating'?.5:.012);floor.position.y=bottom-.008;shadow.position.y=bottom-.004;contact.position.y=bottom;contact.scale.set(size.x*1.7,Math.max(.6,size.z*2.2),1);
      const refit=!geometryKey||previous.preset!==c.preset||previous.width!==c.width||previous.height!==c.height||previous.spineWidth!==c.spineWidth;
      geometryKey=gk;if(refit)fit(c.preset==='front'?'front':c.preset==='back'?'back':c.preset==='spine'?'left':c.preset==='flat'||c.preset==='stack'?'angle':'angle');
    }
    const angle=T.MathUtils.degToRad(c.lightDirection);key.position.set(Math.sin(angle)*7,7,Math.cos(angle)*7);key.color.set(lights[c.lighting].warmth);key.intensity=c.intensity;ambient.intensity=c.ambient;key.shadow.radius=c.shadowSoftness;renderer.toneMappingExposure=c.exposure;
    shadow.material.opacity=c.shadowOpacity;contact.material.opacity=c.shadowOpacity;contact.material.map=contactTexture;
    floor.material.color.set(c.background==='white'?'#ffffff':c.background==='black'?'#111111':c.backgroundColor);
    floor.visible=c.floor&&c.background!=='transparent';shadow.visible=c.shadows;contact.visible=c.shadows;
    controls.autoRotate=c.spin&&!reduced.matches;invalidate();
  }
  function motion(){controls.autoRotate=settings.spin&&!reduced.matches;invalidate();}reduced.addEventListener('change',motion);
  function contextLost(e:Event){e.preventDefault();lost=true;cancelAnimationFrame(frame);frame=0;onError('The graphics context was lost. Your settings are intact. Retry 3D to recover, or download the flat front cover.');}
  renderer.domElement.addEventListener('webglcontextlost',contextLost);
  async function exportImage(w:number,h:number,format:'png'|'jpeg'|'webp',quality:number,transparent:boolean){
    if(busy)throw Error('An export is already running.');if(lost)throw Error('Retry 3D before exporting a mockup.');exportSize(w,h,maxExport);
    const ratio=renderer.getPixelRatio(),aspect=camera.aspect,pos=camera.position.clone(),oldFloor=floor.visible;
    busy=true;cancelAnimationFrame(frame);frame=0;
    try{
      renderer.setPixelRatio(1);renderer.setSize(w,h,false);camera.aspect=w/h;
      // Preserve orbit/pan while widening the framing for narrower export aspect ratios.
      const oldAngle=Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov)/2)*Math.min(1,aspect)),newAngle=Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov)/2)*Math.min(1,camera.aspect));
      camera.position.sub(controls.target).multiplyScalar(Math.sin(oldAngle)/Math.sin(newAngle)).add(controls.target);camera.updateProjectionMatrix();
      if(transparent)floor.visible=false;renderer.render(scene,camera);
      const out=canvas(w,h),x=out.getContext('2d');if(!x)throw Error('Insufficient image memory. Try a smaller export.');
      if(format==='jpeg'){x.fillStyle=settings.background==='transparent'?'#ffffff':settings.backgroundColor;x.fillRect(0,0,w,h);}
      if(!transparent)paintBackground(x,w,h,settings,artworks.background);x.drawImage(renderer.domElement,0,0);
      const blob=await new Promise<Blob>((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(Error('Image encoding failed. Try a smaller size.')),`image/${format}`,quality));out.width=out.height=1;
      if(blob.type!==`image/${format}`)throw Error(`${format.toUpperCase()} is not supported here. Choose PNG.`);return blob;
    }finally{floor.visible=oldFloor;camera.position.copy(pos);camera.aspect=aspect;camera.updateProjectionMatrix();renderer.setPixelRatio(ratio);busy=false;resize();invalidate();}
  }
  resize();
  return {update,fit,exportImage,maxExport,maxTexture,zoom(factor:number){camera.position.sub(controls.target).multiplyScalar(factor).clampLength(controls.minDistance,controls.maxDistance).add(controls.target);controls.update();invalidate();},pan(dx:number,dy:number){const move=new T.Vector3(dx,dy,0).applyQuaternion(camera.quaternion).multiplyScalar(radius*.15);controls.target.add(move);camera.position.add(move);controls.update();invalidate();},dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();intersection.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',motion);renderer.domElement.removeEventListener('webglcontextlost',contextLost);controls.dispose();disposeGroup(model);Object.values(textures).forEach(t=>t.dispose());pageTexture.dispose();contactTexture.dispose();floorTexture.dispose();[floor,shadow,contact].forEach(m=>{m.geometry.dispose();m.material.dispose();});key.shadow.map?.dispose();renderer.dispose();renderer.domElement.remove();}};
}
export type BookEngine=ReturnType<typeof createBookStudio>;

