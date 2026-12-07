import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mugGeometry} from './geometry.ts';
import {textureCanvas,type Artwork} from './artwork.ts';
import {defaults,finishes,type Config,type Side} from './config.ts';
export const views=['Front','Back','Left','Right','Perspective','Top','Hero'] as const;
export type View=typeof views[number];
const directions:Record<View,[number,number,number]>={Front:[0,.03,1],Back:[0,.03,-1],Left:[-1,.15,0],Right:[1,.15,0],Perspective:[.5,.3,1],Top:[0,1,.001],Hero:[.65,.48,1]};
export function createMugStudio(host:HTMLElement,onError:(message:string)=>void,onOrbit:()=>void){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,matchMedia('(max-width:768px)').matches?1.5:2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.8;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
  host.appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D mug preview. Use the camera buttons to rotate or zoom.');renderer.domElement.setAttribute('role','img');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,500),controls=new OrbitControls(camera,renderer.domElement),mug=new T.Group();scene.add(mug);mug.name='ThreeMelo ceramic mug';controls.enableDamping=true;controls.enablePan=false;controls.maxPolarAngle=Math.PI*.92;
  const key=new T.DirectionalLight(0xfff7ed,3.4);key.position.set(14,20,18);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-15;key.shadow.camera.right=15;key.shadow.camera.top=15;key.shadow.camera.bottom=-15;key.shadow.camera.far=100;key.shadow.normalBias=.04;
  const ambient=new T.HemisphereLight(0xffffff,0x8b8790,1),fill=new T.DirectionalLight(0xe0ebff,.3);fill.position.set(-15,8,-12);scene.add(key,ambient,fill);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;room.dispose();pmrem.dispose();
  const outer=new T.MeshPhysicalMaterial({color:0xffffff}),inner=new T.MeshPhysicalMaterial(),rim=new T.MeshPhysicalMaterial(),handleMaterial=new T.MeshPhysicalMaterial();
  const body=new T.Mesh(new T.BufferGeometry(),[outer,inner,rim]),handle=new T.Mesh(new T.BufferGeometry(),handleMaterial);body.name='Ceramic body';handle.name='Handle';body.castShadow=handle.castShadow=true;body.receiveShadow=handle.receiveShadow=false;mug.add(body,handle);
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshBasicMaterial({toneMapped:false})),shadow=new T.Mesh(new T.PlaneGeometry(200,200),new T.ShadowMaterial({opacity:.25}));floor.rotation.x=shadow.rotation.x=-Math.PI/2;shadow.receiveShadow=true;scene.add(floor,shadow);
  let disposed=false,contextLost=false,busy=false,frame=0,visible=true,geometryKey='',artKey='',map:T.CanvasTexture|null=null,artVersion=0,s:Config=structuredClone(defaults),currentView:View='Perspective';
  const art:Partial<Record<Side,Artwork>>={};const clock=new T.Clock();const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function invalidate(){if(!frame&&!disposed&&!document.hidden&&visible&&!contextLost)frame=requestAnimationFrame(tick);}
  function tick(){frame=0;if(disposed||busy||contextLost||document.hidden||!visible)return;controls.autoRotate=s.spin&&!reduced.matches;const moved=controls.update(Math.min(clock.getDelta(),.1));renderer.render(scene,camera);if(moved||controls.autoRotate)invalidate();}
  function resize(){if(disposed)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);const previous=camera.aspect;camera.aspect=w/h;if(geometryKey)camera.position.sub(controls.target).multiplyScalar(Math.min(1,previous)/Math.min(1,camera.aspect)).add(controls.target);camera.updateProjectionMatrix();invalidate();}
  function fit(view:View=currentView){currentView=view;const box=new T.Box3().setFromObject(mug),radius=box.getSize(new T.Vector3()).length()/2,half=Math.min(T.MathUtils.degToRad(camera.fov)/2,Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov)/2)*camera.aspect));controls.target.copy(box.getCenter(new T.Vector3()));camera.position.copy(new T.Vector3(...directions[view]).normalize().multiplyScalar(radius/Math.sin(half)*1.08).add(controls.target));controls.minDistance=radius*1.55;controls.maxDistance=radius*12;camera.near=.1;camera.far=radius*30;camera.updateProjectionMatrix();controls.update();invalidate();}
  function update(c:Config){if(disposed)return;s=c;const g=JSON.stringify([s.preset,s.diameter,s.height,s.base,s.wall,s.handleWidth,s.handleHeight,s.handleThickness]);if(g!==geometryKey){const next=mugGeometry(s);body.geometry.dispose();handle.geometry.dispose();body.geometry=next.body;handle.geometry=next.handle;geometryKey=g;floor.position.y=-s.height/2-.03;shadow.position.y=floor.position.y+.01;fit();}
    const a=JSON.stringify([artVersion,s.diameter,s.base,s.height,s.color,s.mode,s.sameBack,s.wrap,s.offset,s.front,s.back]);if(a!==artKey){const canvas=textureCanvas(s,art),next=new T.CanvasTexture(canvas);next.colorSpace=T.SRGBColorSpace;next.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());outer.map=next;outer.needsUpdate=true;map?.dispose();if(map)(map.image as HTMLCanvasElement).width=1;map=next;artKey=a;}
    const finish=finishes[s.finish];for(const m of [outer,inner,rim,handleMaterial]){m.roughness=finish.roughness;m.clearcoat=finish.clearcoat;m.clearcoatRoughness=.2;m.envMapIntensity=s.environment*.3;}
    inner.color.set(s.linked?s.color:s.inside);rim.color.set(s.rim);handleMaterial.color.set(s.handleColor);scene.background=s.transparent?null:new T.Color(s.background);floor.visible=s.ground&&!s.transparent;floor.material.color.set(s.background);shadow.visible=s.ground&&s.shadow;shadow.material.opacity=s.shadowOpacity;key.intensity=s.light*.55;ambient.intensity=s.ambient*.3;key.position.set(Math.sin(s.direction*Math.PI/180)*14,32,Math.cos(s.direction*Math.PI/180)*14);key.shadow.radius=s.softness;controls.autoRotateSpeed=s.speed;invalidate();
  }
  function setArtwork(side:Side,value:Artwork|undefined){art[side]=value;artVersion++;update(s);}
  function zoom(factor:number){camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update();invalidate();}
  function rotate(degrees:number){camera.position.sub(controls.target).applyAxisAngle(new T.Vector3(0,1,0),degrees*Math.PI/180).add(controls.target);controls.update();onOrbit();invalidate();}
  async function exportImage(w:number,h:number,format:'png'|'jpeg'|'webp',quality=.92,view?:View){
    const gl=renderer.getContext(),limit=Math.min(4096,renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    if(disposed||contextLost)throw Error('Preview is unavailable. Reload the preview before exporting.');
    if(busy)throw Error('Please wait for the current export.');
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<128||h<128||w>limit||h>limit||w*h>16777216)throw Error(`This device supports exports up to ${limit} pixels per edge. Choose a smaller size.`);
    busy=true;
    const oldPosition=camera.position.clone(),oldTarget=controls.target.clone(),oldAspect=camera.aspect;
    const background=scene.background,auto=controls.autoRotate,pixelRatio=renderer.getPixelRatio();
    const output=document.createElement('canvas');let restored=false;
    const restore=()=>{
      if(restored)return;restored=true;
      camera.aspect=oldAspect;camera.position.copy(oldPosition);controls.target.copy(oldTarget);
      camera.updateProjectionMatrix();camera.lookAt(oldTarget);scene.background=background;controls.autoRotate=auto;
      renderer.setPixelRatio(pixelRatio);resize();renderer.render(scene,camera);
    };
    try{
      controls.autoRotate=false;camera.aspect=w/h;camera.updateProjectionMatrix();
      if(view){const dir=new T.Vector3(...directions[view]),distance=oldPosition.distanceTo(oldTarget);camera.position.copy(dir.normalize().multiplyScalar(distance).add(oldTarget));}
      const oldHalf=Math.min(1,oldAspect),newHalf=Math.min(1,camera.aspect);
      camera.position.sub(controls.target).multiplyScalar(oldHalf/newHalf).add(controls.target);camera.lookAt(controls.target);
      if(format==='jpeg'&&!scene.background)scene.background=new T.Color('#ffffff');
      // Render at the requested pixel size through the default framebuffer. Three.js
      // disables display tone mapping for ordinary render targets; using the same
      // output path as the preview avoids clipped highlights and mismatched colors.
      renderer.setPixelRatio(1);renderer.setSize(w,h,false);renderer.render(scene,camera);
      if(gl.getError()!==gl.NO_ERROR)throw Error('The graphics device could not render this size. Choose a smaller resolution and try again.');
      output.width=w;output.height=h;const ctx=output.getContext('2d');
      if(!ctx)throw Error('Not enough image memory. Try 1024 pixels.');
      // Copy synchronously before the browser clears the non-preserved framebuffer.
      ctx.drawImage(renderer.domElement,0,0);restore();
      const blob=await new Promise<Blob>((resolve,reject)=>output.toBlob(b=>b?resolve(b):reject(Error('Image encoding failed. Try a smaller image.')),'image/'+format,quality));
      if(blob.type!=='image/'+format)throw Error(`${format.toUpperCase()} export is unavailable in this browser. Choose PNG.`);
      return blob;
    }finally{output.width=output.height=1;try{restore();}finally{busy=false;invalidate();}}
  }
  async function exportGLB(){if(contextLost||disposed)throw Error('Reload the preview before exporting.');if(busy)throw Error('An export is already running.');busy=true;try{const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');const clone=mug.clone();clone.scale.setScalar(.01);clone.updateMatrixWorld(true);const data=await new GLTFExporter().parseAsync(clone,{binary:true,onlyVisible:true});if(!(data instanceof ArrayBuffer))throw Error('Model encoding failed.');return new Blob([data],{type:'model/gltf-binary'});}finally{busy=false;invalidate();}}
  const observer=new ResizeObserver(resize),intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;invalidate();});observer.observe(host);intersection.observe(host);
  const visibility=()=>invalidate(),orbit=()=>onOrbit(),lost=(e:Event)=>{e.preventDefault();contextLost=true;onError('Graphics memory was interrupted. Reload the preview; your settings will be kept.');},restored=()=>{contextLost=false;onError('');invalidate();};
  controls.addEventListener('change',invalidate);controls.addEventListener('start',orbit);document.addEventListener('visibilitychange',visibility);renderer.domElement.addEventListener('webglcontextlost',lost);renderer.domElement.addEventListener('webglcontextrestored',restored);reduced.addEventListener('change',visibility);resize();update(s);
  return {update,setArtwork,fit,zoom,rotate,exportImage,exportGLB,flatPreview:()=>textureCanvas(s,art),dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();intersection.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',visibility);renderer.domElement.removeEventListener('webglcontextlost',lost);renderer.domElement.removeEventListener('webglcontextrestored',restored);controls.dispose();body.geometry.dispose();handle.geometry.dispose();[outer,inner,rim,handleMaterial,floor.material,shadow.material].forEach(m=>m.dispose());floor.geometry.dispose();shadow.geometry.dispose();map?.dispose();environment.dispose();key.shadow.map?.dispose();key.shadow.mapPass?.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}};
}
export type MugEngine=ReturnType<typeof createMugStudio>;
