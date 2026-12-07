import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
export type View='Isometric'|'Front'|'Back'|'Top'|'Bottom'|'Left'|'Right';
export function createViewer(host:HTMLElement,onError:(message:string)=>void) {
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));host.append(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color('#171b29');
  const perspective=new T.PerspectiveCamera(40,1,.01,10000),ortho=new T.OrthographicCamera(-50,50,50,-50,.01,10000);
  let camera:T.PerspectiveCamera|T.OrthographicCamera=perspective;
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.screenSpacePanning=true;
  const material=new T.MeshStandardMaterial({color:'#bda7fb',roughness:.7,side:T.FrontSide});
  const mesh=new T.Mesh(new T.BufferGeometry(),material);scene.add(mesh);
  const light=new T.DirectionalLight(0xffffff,2.8);light.position.set(100,-130,200);scene.add(light,new T.HemisphereLight(0xffffff,0x586078,2));
  const grid=new T.GridHelper(400,40,0x596078,0x303749);grid.rotation.x=Math.PI/2;grid.position.z=-.02;scene.add(grid);
  const axes=new T.AxesHelper(30);scene.add(axes);
  let frame=0,disposed=false,visible=true,current:View='Isometric',up:'z'|'y'='z';const center=new T.Vector3();let radius=50;
  function draw(){frame=0;if(!disposed&&visible&&!document.hidden)renderer.render(scene,camera);}
  function invalidate(){if(!frame&&!disposed)frame=requestAnimationFrame(draw);}
  function size(){const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);perspective.aspect=w/h;perspective.updateProjectionMatrix();const span=radius*1.25;ortho.left=-span*w/h;ortho.right=span*w/h;ortho.top=span;ortho.bottom=-span;ortho.updateProjectionMatrix();invalidate();}
  function fit(view:View=current){current=view;camera.up.set(0,up==='y'?1:0,up==='z'?1:0);const vectors:Record<View,[number,number,number]>={Isometric:[1,-1,1],Front:[0,-1,0],Back:[0,1,0],Top:[0,0,1],Bottom:[0,0,-1],Left:[-1,0,0],Right:[1,0,0]};const v=new T.Vector3(...vectors[view]);if(up==='y')v.set(v.x,v.z,-v.y);if(view==='Top'||view==='Bottom')camera.up.set(0,up==='z'?1:0,up==='y'?-1:0);const aspect=Math.max(.2,host.clientWidth/Math.max(1,host.clientHeight)),distance=radius/Math.sin(T.MathUtils.degToRad(20))*Math.max(1,1/aspect)*1.15;camera.position.copy(center).add(v.normalize().multiplyScalar(distance));camera.near=.01;camera.far=Math.max(10000,distance*10);camera.updateProjectionMatrix();controls.target.copy(center);controls.update();if(camera===ortho)camera.zoom=1;size();}
  const resize=new ResizeObserver(size);resize.observe(host);const intersect=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)invalidate();});intersect.observe(host);
  const loss=(e:Event)=>{e.preventDefault();onError('3D preview lost its graphics context. STL conversion and downloads still work. Reload the preview to inspect the model.');};
  renderer.domElement.addEventListener('webglcontextlost',loss);controls.addEventListener('change',invalidate);document.addEventListener('visibilitychange',invalidate);size();
  return {
    update(p:Float32Array,orientation:'z'|'y'){up=orientation;const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();mesh.geometry.dispose();mesh.geometry=g;g.boundingBox!.getCenter(center);radius=Math.max(1,g.boundingSphere!.radius);grid.rotation.x=up==='z'?Math.PI/2:0;grid.position.set(0,up==='y'?-.02:0,up==='z'?-.02:0);fit();},
    fit,zoom(factor:number){if(camera===ortho){camera.zoom=T.MathUtils.clamp(camera.zoom/factor,.1,20);camera.updateProjectionMatrix();}else camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update();invalidate();},
    projection(orthographic:boolean){camera=orthographic?ortho:perspective;controls.object=camera;fit();},
    appearance(color:string,wire:boolean,showGrid:boolean,showAxes:boolean){material.color.set(color);material.wireframe=wire;grid.visible=showGrid;axes.visible=showAxes;invalidate();},
    dispose(){disposed=true;cancelAnimationFrame(frame);resize.disconnect();intersect.disconnect();document.removeEventListener('visibilitychange',invalidate);renderer.domElement.removeEventListener('webglcontextlost',loss);controls.dispose();mesh.geometry.dispose();material.dispose();grid.geometry.dispose();(Array.isArray(grid.material)?grid.material:[grid.material]).forEach(m=>m.dispose());axes.geometry.dispose();(Array.isArray(axes.material)?axes.material:[axes.material]).forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();}
  };
}
export type Viewer=ReturnType<typeof createViewer>;
