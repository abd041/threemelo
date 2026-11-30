import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {geometryFor,colorGeometry,disposeObject} from '../../lib/graph/render-geometry.mjs';

export function createGraphStudio(host,{onInspect,onFailure}={}) {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','3D graph. Use the camera buttons or enable touch interaction to explore.');
  const scene=new T.Scene(),graphs=new T.Group(),guides=new T.Group();scene.add(graphs,guides);
  const perspective=new T.PerspectiveCamera(42,1,.001,1000000),ortho=new T.OrthographicCamera(-5,5,5,-5,.001,1000000);
  let camera=perspective,controls,frame=0,dead=false,appearance,extent=6,entries=[],first=true;
  camera.up.set(0,0,1);camera.position.set(13,-16,12);
  const light=new T.DirectionalLight(0xffffff,2);light.position.set(5,-4,10);scene.add(light,new T.HemisphereLight(0xffffff,0x565775,2));
  const marker=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial({color:'#ffffff',depthTest:false}));marker.visible=false;marker.renderOrder=10;graphs.add(marker);
  const gizmo=document.createElement('canvas');gizmo.width=180;gizmo.height=180;gizmo.className='graph-gizmo';gizmo.setAttribute('aria-hidden','true');host.appendChild(gizmo);
  function drawGizmo() {
    const ctx=gizmo.getContext('2d');ctx.clearRect(0,0,180,180);const inverse=camera.quaternion.clone().invert();
    [['X','#fb7185',new T.Vector3(1,0,0)],['Y','#34d399',new T.Vector3(0,1,0)],['Z','#60a5fa',new T.Vector3(0,0,1)]].forEach(([label,color,axis])=>{
      axis.applyQuaternion(inverse);const x=90+axis.x*53,y=90-axis.y*53;ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(90,90);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=color;ctx.font='bold 23px sans-serif';ctx.textAlign='center';ctx.fillText(label,x+axis.x*17,y-axis.y*17+7);
    });
  }
  function render() {frame=0;if(dead)return;renderer.render(scene,camera);drawGizmo();}
  function invalidate() {if(!frame&&!dead)frame=requestAnimationFrame(render);}
  function setupControls() {
    controls?.dispose();controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.screenSpacePanning=true;
    controls.addEventListener('change',invalidate);controls.touches.ONE=T.TOUCH.ROTATE;controls.touches.TWO=T.TOUCH.DOLLY_PAN;
    renderer.domElement.style.touchAction='pan-y';
  }
  setupControls();
  let previousAspect=1;
  function resize() {
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),aspect=w/h;
    if(camera===perspective&&Math.abs(aspect-previousAspect)>.01){camera.position.sub(controls.target).multiplyScalar(Math.min(1,previousAspect)/Math.min(1,aspect)).add(controls.target);controls.update();}
    previousAspect=aspect;renderer.setSize(w,h,false);perspective.aspect=aspect;perspective.updateProjectionMatrix();
    const half=Math.max(1,extent)*1.3;ortho.left=-half*w/h;ortho.right=half*w/h;ortho.top=half;ortho.bottom=-half;ortho.updateProjectionMatrix();invalidate();
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  function sprite(text,color='#cbd5e1') {
    const canvas=document.createElement('canvas');const measure=canvas.getContext('2d');measure.font='bold 28px sans-serif';canvas.width=Math.ceil(measure.measureText(text).width)+20;canvas.height=48;const c=canvas.getContext('2d');c.font='bold 28px sans-serif';c.fillStyle=color;c.textAlign='center';c.fillText(text,canvas.width/2,34);
    const map=new T.CanvasTexture(canvas),s=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,transparent:true}));s.scale.set(extent*.13*canvas.width/48,extent*.13,1);s.renderOrder=9;return s;
  }
  function rebuildGuides() {
    disposeObject(guides);guides.clear();
    if(!appearance)return;
    const e=extent,lightTheme=new T.Color(appearance.background).getHSL({}).l>.5;
    if(appearance.grid) {const grid=new T.GridHelper(2*e,appearance.density,lightTheme?0x64748b:0x6b7280,lightTheme?0xcbd5e1:0x303d52);grid.rotation.x=Math.PI/2;guides.add(grid);}
    if(appearance.axes) {
      for(const [i,label,color]of [[0,'X','#fb7185'],[1,'Y','#34d399'],[2,'Z','#60a5fa']]) {
        const p=[0,0,0],q=[0,0,0];p[i]=-e;q[i]=e;
        const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(...p),new T.Vector3(...q)]),new T.LineBasicMaterial({color}));guides.add(line);
        if(appearance.labels){const s=sprite(label,color);s.position.set(...q).multiplyScalar(1.06);guides.add(s);}
      }
      if(appearance.labels){const origin=sprite('0',lightTheme?'#334155':'#cbd5e1');origin.position.set(0,0,-e*.05);guides.add(origin);}
    }
  }
  function bounds() {const box=new T.Box3();for(const child of graphs.children)if(child!==marker&&child.visible)box.expandByObject(child);return box;}
  function fit(view='isometric') {
    const box=bounds(),sphere=box.isEmpty()?new T.Sphere(new T.Vector3(),3):box.getBoundingSphere(new T.Sphere()),r=Math.max(.1,sphere.radius),aspect=Math.max(.1,host.clientWidth/host.clientHeight);
    const directions={top:[0,0,1],front:[0,-1,0],side:[1,0,0],isometric:[1,-1,.85]};
    const direction=new T.Vector3(...(directions[view]||directions.isometric)).normalize();
    controls.target.copy(sphere.center);camera.up.set(...(view==='top'?[0,1,0]:[0,0,1]));
    const angle=Math.atan(Math.tan(T.MathUtils.degToRad(21))*Math.min(1,aspect));camera.position.copy(sphere.center).addScaledVector(direction,r/Math.sin(angle)*1.15);
    camera.zoom=1;if(camera===ortho)camera.zoom=extent*1.3/(r*1.15)*Math.min(1,aspect);camera.updateProjectionMatrix();controls.update();invalidate();
  }
  const objects=new Map();
  function update(nextEntries,nextAppearance) {
    entries=nextEntries;appearance=nextAppearance;
    const keep=new Set(entries.map(e=>e.graph.id));
    for(const [id,item]of objects)if(!keep.has(id)){graphs.remove(item.group);disposeObject(item.group);objects.delete(id);}
    for(const {graph,result}of entries) {
      if(!result)continue;
      const signature=JSON.stringify([graph.color,graph.gradient,graph.opacity,graph.wireframe,graph.connect,appearance.labels]);let item=objects.get(graph.id);
      if(!item||item.result!==result||item.signature!==signature) {
        if(item){graphs.remove(item.group);disposeObject(item.group);}
        const group=new T.Group(),geometry=geometryFor(result);colorGeometry(geometry,result,graph);
        const options={vertexColors:true,transparent:graph.opacity<1,opacity:graph.opacity,depthWrite:graph.opacity===1};let object;
        if(result.kind==='mesh') object=new T.Mesh(geometry,new T.MeshLambertMaterial({...options,side:T.DoubleSide,wireframe:graph.wireframe}));
        else if(result.kind==='line') object=new T.LineSegments(geometry,new T.LineBasicMaterial(options));
        else {
          // Points require an unindexed geometry: line connectivity must not hide isolated points.
          geometry.setIndex(null);object=new T.Points(geometry,new T.PointsMaterial({...options,size:7,sizeAttenuation:false}));
          if(graph.connect&&result.indices.length){const lineGeometry=geometry.clone();lineGeometry.setIndex(new T.BufferAttribute(result.indices,1));group.add(new T.LineSegments(lineGeometry,new T.LineBasicMaterial(options)));}
          if(appearance.labels)result.labels.slice(0,50).forEach((label,i)=>{const s=sprite(label,graph.color);s.position.fromArray(result.positions,i*3);s.position.z+=extent*.04;group.add(s);});
        }
        object.userData.graphId=graph.id;group.add(object);
        if(result.contours.length){const cg=new T.BufferGeometry();cg.setAttribute('position',new T.BufferAttribute(result.contours,3));group.add(new T.LineSegments(cg,new T.LineBasicMaterial({color:graph.color,depthTest:false})));}
        graphs.add(group);item={group,result,signature};objects.set(graph.id,item);
      }
      item.group.visible=graph.visible;
    }
    graphs.scale.set(...appearance.scale);guides.scale.copy(graphs.scale);
    const visible=entries.filter(e=>e.graph.visible&&e.result);extent=visible.length?Math.max(1,...visible.flatMap(e=>[...e.result.min,...e.result.max].map(Math.abs))):6;extent=Math.min(10000,extent);
    scene.background=new T.Color(appearance.background);rebuildGuides();
    const nextCamera=appearance.projection==='orthographic'?ortho:perspective;
    if(nextCamera!==camera){const target=controls.target.clone();nextCamera.position.copy(camera.position);nextCamera.up.copy(camera.up);camera=nextCamera;setupControls();controls.target.copy(target);controls.update();}
    resize();if(first&&objects.size){fit();first=false;}invalidate();
  }
  function state() {return {position:camera.position.toArray(),target:controls.target.toArray(),up:camera.up.toArray(),zoom:camera.zoom};}
  function restore(s) {if(!s)return;camera.position.fromArray(s.position);camera.up.fromArray(s.up);camera.zoom=s.zoom;controls.target.fromArray(s.target);camera.updateProjectionMatrix();controls.update();first=false;invalidate();}
  function highlight(point) {marker.visible=!!point;if(point){marker.position.set(...point);marker.scale.setScalar(Math.max(.01,extent*.012));}invalidate();}
  let pointerStart;
  const down=e=>{pointerStart=[e.clientX,e.clientY];if(e.pointerType==='touch'&&renderer.domElement.style.touchAction!=='none')controls.enabled=false;};
  const up=e=>{
    const click=pointerStart&&Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])<5;controls.enabled=true;if(!click)return;
    const rect=renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.params.Points.threshold=extent*.03;ray.params.Line.threshold=extent*.02;
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);
    const candidates=[];graphs.traverse(o=>{if(o.userData.graphId&&o.parent.visible)candidates.push(o);});
    const hit=ray.intersectObjects(candidates,false)[0];if(hit){const p=graphs.worldToLocal(hit.point.clone()).toArray();highlight(p);onInspect?.({point:p,id:hit.object.userData.graphId,kind:'Approximate mesh intersection'});}
  };
  renderer.domElement.addEventListener('pointerdown',down,{capture:true});renderer.domElement.addEventListener('pointerup',up);
  const lost=e=>{e.preventDefault();onFailure?.('The graphics context was lost. Your equations are preserved. Retry with lower resolution.');};renderer.domElement.addEventListener('webglcontextlost',lost);
  async function png(options) {
    const {width=1920,height=1080,background='current',axes=true,label=''}=options;
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>8294400||width>renderer.capabilities.maxTextureSize||height>renderer.capabilities.maxTextureSize)throw Error('Image dimensions exceed this device’s export limit.');
    const oldSize=renderer.getSize(new T.Vector2()),pixelRatio=renderer.getPixelRatio(),oldBackground=scene.background,oldVisible=guides.visible;
    const exportCamera=camera.clone(),copy=document.createElement('canvas');copy.width=width;copy.height=height;
    if(exportCamera.isPerspectiveCamera)exportCamera.aspect=width/height;else{const half=(exportCamera.top-exportCamera.bottom)/2;exportCamera.left=-half*width/height;exportCamera.right=half*width/height;}exportCamera.updateProjectionMatrix();
    try {
      renderer.setPixelRatio(1);renderer.setSize(width,height,false);scene.background=background==='transparent'?null:background==='white'?new T.Color('#ffffff'):oldBackground;guides.visible=axes;
      renderer.render(scene,exportCamera);const ctx=copy.getContext('2d');ctx.drawImage(renderer.domElement,0,0);
      if(label){ctx.fillStyle='#101624';ctx.fillRect(0,height-70,width,70);ctx.fillStyle='#ffffff';ctx.font='24px sans-serif';ctx.fillText(label.slice(0,250),24,height-27,width-48);}
    } finally {scene.background=oldBackground;guides.visible=oldVisible;renderer.setPixelRatio(pixelRatio);renderer.setSize(oldSize.x,oldSize.y,false);invalidate();}
    return new Promise((resolve,reject)=>copy.toBlob(b=>b?resolve(b):reject(Error('PNG encoding failed.')),'image/png'));
  }
  return {update,fit,state,restore,highlight,png,
    touch(enabled){renderer.domElement.style.touchAction=enabled?'none':'pan-y';},
    diagnostics(){return {...renderer.info.memory,renderCalls:renderer.info.render.calls};},
    dispose(){dead=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();renderer.domElement.removeEventListener('pointerdown',down,true);renderer.domElement.removeEventListener('pointerup',up);renderer.domElement.removeEventListener('webglcontextlost',lost);disposeObject(scene);renderer.dispose();renderer.domElement.remove();gizmo.remove();},
  };
}
