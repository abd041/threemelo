import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {FURNITURE, edges, footprint, placementIssues, roomPoints} from '../lib/room-planner.mjs';
import {orthographicBounds, signedArea, wallPieces} from '../lib/room-geometry.ts';

const LIGHT = {
  daylight: [0xfff4e5, 0xc5d4e8, 1.15],
  warm: [0xffe0b8, 0x8d7968, 0.85],
  cool: [0xe7f1ff, 0x9eb0c4, 0.9],
  studio: [0xffffff, 0xb7b7c4, 1],
};

export function createRoomStudio(host, handlers = {}) {
  const renderer = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color('#d9d4cc');
  const camera = new T.PerspectiveCamera(42, 1, 0.05, 80);
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 0.5;
  controls.maxDistance = 100;
  controls.minZoom = 0.15;
  controls.maxZoom = 20;
  const hemi = new T.HemisphereLight(0xfff4e5, 0xc5d4e8, 1.1);
  const sun = new T.DirectionalLight(0xffffff, 1.3);
  sun.position.set(4, 8, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0002;
  sun.shadow.radius = 2;
  scene.add(hemi, sun);
  const group = new T.Group();
  scene.add(group);
  const grid = new T.GridHelper(12, 24, 0x9aa0a8, 0xd5d0c8);
  grid.position.y = 0.004;
  scene.add(grid);
  let project = null;
  let selected = new Set();
  let view = 'perspective';
  let mode = 'move';
  let drag = null;
  let measure = [];
  let frame = 0;
  let disposed = false;
  let measuring = false;
  let wallMode = 'auto';
  let orthoSpan = 8;
  let walls = [];
  let signature = '';
  const models = new Map(), outlines = new Map();
  const materials = new Map();
  const material = color => {
    const key = String(color);
    if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({color: key, roughness: 0.72, side: T.DoubleSide}));
    return materials.get(key);
  };
  const box = (parent, w, h, d, x, y, z, color) => {
    const mesh = new T.Mesh(new T.BoxGeometry(Math.max(w, 0.02), Math.max(h, 0.02), Math.max(d, 0.02)), material(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  function clearGroup() {
    group.traverse(object => { object.geometry?.dispose(); if (object.isLine) object.material.dispose(); });
    group.clear();
    walls = [];
    models.clear(); outlines.clear();
  }
  function activeCamera() { return view === 'perspective' ? camera : ortho; }
  function mark() { if (!disposed && !frame) frame = requestAnimationFrame(tick); }
  function wallVisibility() {
    const eye = activeCamera().position;
    for (const wall of walls) {
      const facing = wall.userData.normal.dot(new T.Vector2(eye.x-wall.position.x, eye.z-wall.position.z));
      if (facing > 0.12) wall.userData.foreground = true;
      else if (facing < -0.12) wall.userData.foreground = false;
      wall.visible = wallMode !== 'hidden' && !(wallMode === 'auto' && view !== 'top' && wall.userData.foreground);
      wall.scale.y = view === 'top' ? 0.025 : wallMode === 'half' ? 0.45 : 1;
    }
  }
  controls.addEventListener('change', mark);
  function applyQuality(level) {
    const mobile = window.matchMedia('(max-width: 760px)').matches;
    const choice = level === 'auto' || !level ? (mobile || navigator.hardwareConcurrency <= 4 ? 'performance' : 'balanced') : level;
    const ratio = choice === 'high' ? 1.75 : choice === 'performance' ? 1 : 1.35;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
    renderer.shadowMap.enabled = choice !== 'performance';
    sun.castShadow = choice !== 'performance';
    const size = choice === 'high' ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== size) { sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(size,size); }
    mark();
  }
  function furnish(item) {
    const g = new T.Group();
    g.userData.id = item.id;
    g.position.set(item.x, item.elevation || 0, item.z);
    g.rotation.y = -item.rotation * Math.PI / 180;
    const {width: w, depth: d, height: h, color: c} = item;
    const kind = FURNITURE[item.type]?.kind || 'storage';
    if (kind === 'sofa' || kind === 'chair' || kind === 'sectional') {
      box(g, w, h * 0.42, d, 0, h * 0.21, 0, c);
      box(g, w, h * 0.5, d * 0.18, 0, h * 0.62, -d * 0.4, c);
      if (kind !== 'chair') { box(g, w * 0.1, h * 0.35, d, -w * 0.45, h * 0.5, 0, c); box(g, w * 0.1, h * 0.35, d, w * 0.45, h * 0.5, 0, c); }
      if (kind === 'sectional') box(g, w * 0.42, h * 0.42, d * 0.7, w * 0.28, h * 0.21, d * 0.15, c);
    } else if (kind === 'bed') {
      box(g, w, 0.18, d, 0, 0.09, 0, '#6d5a4b');
      box(g, w * 0.94, 0.18, d * 0.9, 0, 0.27, 0.02, '#f4f1ec');
      box(g, w, h, 0.08, 0, h / 2, -d / 2 + 0.04, c);
    } else if (kind === 'table') {
      box(g, w, 0.06, d, 0, h - 0.03, 0, c);
      for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, 0.06, h - 0.06, 0.06, x * (w / 2 - 0.08), (h - 0.06) / 2, z * (d / 2 - 0.08), '#5c4636');
    } else if (kind === 'rug') box(g, w, h, d, 0, h / 2, 0, c);
    else if (kind === 'lamp') { box(g, 0.08, h * 0.75, 0.08, 0, h * 0.38, 0, '#444'); box(g, Math.min(w, 0.4), h * 0.22, Math.min(d, 0.4), 0, h * 0.82, 0, c); }
    else if (kind === 'plant') { box(g, w * 0.45, h * 0.25, d * 0.45, 0, h * 0.12, 0, '#6b4b32'); box(g, w, h * 0.7, d, 0, h * 0.55, 0, '#4f7a45'); }
    else if (kind === 'screen' || kind === 'art') box(g, w, h, Math.max(d, 0.04), 0, h / 2, 0, c);
    else {
      box(g, w, h, d, 0, h / 2, 0, c);
      if(kind === 'storage') {
        const panel=Math.min(0.025,d*0.15);
        for(const side of [-1,1]) {
          box(g,w*0.475,h*0.88,panel,side*w*0.25,h*0.5,d/2+panel/2,'#b39b80');
          box(g,Math.min(0.025,w*0.03),h*0.12,panel*1.5,side*w*0.07,h*0.55,d/2+panel*1.5,'#393b40');
        }
      }
      if(item.type === 'refrigerator') {
        box(g,w*0.9,0.025,0.025,0,h*0.7,d/2,'#474b50');
        box(g,0.035,h*0.24,0.035,w*0.32,h*0.45,d/2+0.015,'#474b50');
      }
      if(item.type === 'stove') {
        box(g,w*0.8,h*0.42,0.025,0,h*0.4,d/2,'#252b32');
        for(const x of [-1,1])for(const z of [-1,1])box(g,w*0.25,0.02,d*0.25,x*w*0.25,h,z*d*0.25,'#252b32');
      }
      if(item.type === 'kitchen-sink')box(g,w*0.7,0.02,d*0.65,0,h,0,'#4e6066');
    }
    if(kind === 'bed') for(const side of [-1,1])box(g,w*0.38,0.08,d*0.17,side*w*0.23,0.39,-d*0.28,'#fcfaf5');
    // Fit procedural components to the declared physical bounds, with a floor pivot.
    g.position.set(0,0,0);g.rotation.set(0,0,0);
    const bounds=new T.Box3().setFromObject(g),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    for(const child of g.children)child.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
    g.scale.set(w/size.x,h/size.y,d/size.z);
    g.position.set(item.x,item.elevation||0,item.z);g.rotation.y=-item.rotation*Math.PI/180;
    group.add(g);
    models.set(item.id,g);
    if (selected.has(item.id)) {
      const issues = placementIssues(project, item);
      const loop = new T.LineLoop(new T.BufferGeometry().setFromPoints(footprint(item).map(point => new T.Vector3(point.x, 0.03, point.z))), new T.LineBasicMaterial({color: issues.length ? 0xb45309 : 0x6d28d9}));
      group.add(loop);
      outlines.set(item.id,loop);
    }
  }
  function update(next, ids = []) {
    project = next;
    selected = new Set(ids);
    const nextSignature=JSON.stringify({...next,items:next.items.map(({x,z,rotation,elevation,...rest})=>rest),selected:ids,view,measure});
    if(signature===nextSignature) {
      for(const item of next.items) {
        const model=models.get(item.id); model?.position.set(item.x,item.elevation||0,item.z);
        if(model)model.rotation.y=-item.rotation*Math.PI/180;
        const outline=outlines.get(item.id);
        if(outline) { outline.geometry.setFromPoints(footprint(item).map(p=>new T.Vector3(p.x,0.03,p.z))); outline.material.color.set(placementIssues(project,item).length?0xb45309:0x6d28d9); }
      }
      mark();return;
    }
    signature=nextSignature;
    clearGroup();
    const points = roomPoints(project);
    const shape = new T.Shape();
    points.forEach((point, index) => index ? shape.lineTo(point.x, -point.z) : shape.moveTo(point.x, -point.z));
    const floor = new T.Mesh(new T.ShapeGeometry(shape), material(project.floor));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    const [sky, ground] = LIGHT[project.lighting] || LIGHT.daylight;
    hemi.color.setHex(sky);
    hemi.groundColor.setHex(ground);
    hemi.intensity = 0.8 * (project.lightLevel || 1);
    sun.intensity = 1.25 * (project.lightLevel || 1);
    for (const edge of edges(points)) {
      const openings = (project.openings || []).filter(opening => opening.wall === edge.index).sort((a, b) => a.offset - b.offset);
      const pieces = wallPieces(edge.length, project.height, openings);
      const angle = Math.atan2(edge.b.z - edge.a.z, edge.b.x - edge.a.x);
      const winding = Math.sign(signedArea(points));
      const normal = new T.Vector2(Math.sin(angle)*winding, -Math.cos(angle)*winding);
      const wall = new T.Group();
      wall.position.set((edge.a.x+edge.b.x)/2+normal.x*project.wallThickness/2, 0, (edge.a.z+edge.b.z)/2+normal.y*project.wallThickness/2);
      wall.userData.normal = normal;
      walls.push(wall); group.add(wall);
      for (const {from, to, bottom:y, height:h} of pieces) {
        const mid = (from + to) / 2;
        const mesh = box(wall, to - from, h, project.wallThickness, Math.cos(angle) * (mid-edge.length/2), y + h / 2, Math.sin(angle) * (mid-edge.length/2), project.wallColors?.[edge.index] || project.wall);
        mesh.rotation.y = -angle;
      }
      // Frames stay attached to their wall and follow visualization cutaways.
      for (const opening of openings) {
        const frame = new T.Group();
        frame.userData.id = opening.id;
        frame.position.set(Math.cos(angle)*(opening.offset+opening.width/2-edge.length/2),opening.sill,Math.sin(angle)*(opening.offset+opening.width/2-edge.length/2));
        frame.rotation.y = -angle; wall.add(frame);
        const color = selected.has(opening.id) ? '#7c3aed' : '#ece5d9';
        for(const side of [-1,1]) box(frame,0.045,opening.height,project.wallThickness+0.025,side*(opening.width/2-0.0225),opening.height/2,0,color);
        box(frame,opening.width,0.045,project.wallThickness+0.025,0,opening.height-0.0225,0,color);
        if(opening.kind === 'window') {
          box(frame,opening.width,0.045,project.wallThickness+0.025,0,0.0225,0,color);
          box(frame,0.025,opening.height,0.035,0,opening.height/2,0,color);
        }
      }
      if (view === 'top') {
        for (const opening of openings.filter(item => item.kind === 'door')) {
          const start = opening.offset / edge.length;
          const a = {x: edge.a.x + (edge.b.x - edge.a.x) * start, z: edge.a.z + (edge.b.z - edge.a.z) * start};
          const swing = angle + winding*(opening.flip ? -1 : 1)*Math.PI/2;
          const tip = {x: a.x + Math.cos(swing) * opening.width, z: a.z + Math.sin(swing) * opening.width};
          const line = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(a.x, 0.05, a.z), new T.Vector3(tip.x, 0.05, tip.z)]), new T.LineBasicMaterial({color: 0x9a6b32}));
          group.add(line);
          if(opening.type !== 'door-sliding') {
            const arc = Array.from({length:25},(_,i)=>{const t=angle+(swing-angle)*i/24;return new T.Vector3(a.x+Math.cos(t)*opening.width,0.055,a.z+Math.sin(t)*opening.width);});
            group.add(new T.Line(new T.BufferGeometry().setFromPoints(arc),new T.LineBasicMaterial({color:0x9a6b32})));
          }
        }
      }
    }
    for (const item of project.items) furnish(item);
    if (measure.length === 2) {
      const line = new T.Line(new T.BufferGeometry().setFromPoints(measure.map(point => new T.Vector3(point.x, 0.06, point.z))), new T.LineBasicMaterial({color: 0x0f766e}));
      group.add(line);
    }
    grid.visible = project.showGrid !== false;
    const span = Math.max(...points.map(point => Math.hypot(point.x, point.z)), 2);
    const size = Math.ceil(span*2/project.grid)*project.grid;
    const replacement = new T.GridHelper(size,Math.min(500,Math.round(size/project.grid)),0x9aa0a8,0xc5beb4);
    grid.geometry.dispose(); grid.geometry=replacement.geometry;
    replacement.material.dispose();
    sun.shadow.camera.left=-span; sun.shadow.camera.right=span; sun.shadow.camera.top=span; sun.shadow.camera.bottom=-span; sun.shadow.camera.updateProjectionMatrix();
    const used=new Set();group.traverse(object=>{if(object.isMesh)used.add(object.material);});
    for(const [key,value] of materials) if(!used.has(value)){value.dispose();materials.delete(key);}
    mark();
  }
  function fit(nextView = view, focus = false) {
    view = nextView;
    if (!project) return;
    const items=focus ? project.items.filter(item=>selected.has(item.id)) : project.items;
    const points=[...(focus && items.length ? [] : roomPoints(project)),...items.flatMap(footprint)];
    const xs=points.map(p=>p.x), zs=points.map(p=>p.z);
    const cx=(Math.min(...xs)+Math.max(...xs))/2, cz=(Math.min(...zs)+Math.max(...zs))/2;
    const height=focus && items.length ? Math.max(...items.map(i=>i.height+(i.elevation||0))) : project.height;
    const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs),height,1);
    const size=renderer.getSize(new T.Vector2());
    const aspect=size.x/Math.max(size.y,1);
    controls.target.set(cx,view==='top'?0:height/2,cz);
    const direction=view==='top'?[0,1,0]:view==='front'?[0,0,1]:view==='back'?[0,0,-1]:view==='left'?[-1,0,0]:view==='right'||view==='side'?[1,0,0]:[1,0.85,1];
    const active=activeCamera(); active.up.set(0,view==='top'?0:1,view==='top'?-1:0);
    const distance=span*1.6/Math.min(1,aspect);
    active.position.copy(controls.target).add(new T.Vector3(...direction).normalize().multiplyScalar(distance));
    orthoSpan=span*1.6; ortho.zoom=1;
    Object.assign(ortho,orthographicBounds(orthoSpan,aspect)); ortho.updateProjectionMatrix();
    controls.object=active; controls.enableRotate=view==='perspective'||view==='isometric';
    controls.maxPolarAngle=view==='top'?Math.PI:Math.PI*0.5;
    active.lookAt(controls.target);
    controls.update();
    mark();
  }
  function resize() {
    if(!host.clientWidth || !host.clientHeight) return;
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    Object.assign(ortho,orthographicBounds(orthoSpan,w/h)); ortho.updateProjectionMatrix();
    mark();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  applyQuality('auto');
  const ray = new T.Raycaster();
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const pointer = new T.Vector2();
  function cast(event) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
    ray.setFromCamera(pointer, activeCamera());
  }
  function floorPoint(event) {
    cast(event);
    return ray.ray.intersectPlane(plane, new T.Vector3());
  }
  function down(event) {
    if (event.button != null && event.button !== 0) return;
    const point = floorPoint(event);
    cast(event);
    let id = null;
    for (const hit of ray.intersectObjects(group.children, true)) {
      let object = hit.object;
      while (object && !object.userData.id) object = object.parent;
      if (object?.userData.id) { id = object.userData.id; break; }
    }
    if (measuring && point) {
      event.stopImmediatePropagation();
      measure = measure.length >= 2 ? [point] : [...measure, point];
      if (measure.length === 2) handlers.onMeasure?.(Math.hypot(measure[0].x - measure[1].x, measure[0].z - measure[1].z));
      update(project, [...selected]);
      return;
    }
    if (!id || !selected.has(id) || event.shiftKey) handlers.onSelect?.(id, event.shiftKey);
    const item = project?.items.find(entry => entry.id === id);
    if (item && !item.locked && point) {
      drag = {id, mode, x: point.x, z: point.z, item: {...item}};
      controls.enabled = false;
      event.stopImmediatePropagation();
      renderer.domElement.setPointerCapture?.(event.pointerId);
    }
  }
  function move(event) {
    if (!drag || !project) return;
    const point = floorPoint(event);
    if (!point) return;
    handlers.onDrag?.(drag.id, {mode: drag.mode, dx: point.x - drag.x, dz: point.z - drag.z, origin: drag.item, shift: event.shiftKey});
  }
  function up(event) { if (!drag) return; const done = drag; drag = null; controls.enabled = true; if(event?.pointerId !== undefined && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId); handlers.onDragEnd?.(done.id, event?.type === 'pointercancel'); }
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', down, true);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  window.addEventListener('pointerup',up);
  function lost(event) { event.preventDefault(); up({type:'pointercancel'}); handlers.onLost?.(); }
  function restored() { applyQuality('auto'); handlers.onRestored?.(); mark(); }
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  function tick() {
    frame = 0;
    if(disposed) return;
    controls.update();
    wallVisibility();
    renderer.render(scene, activeCamera());
  }
  mark();
  return {
    update, fit, mark,
    setMode(next) { mode = next; },
    setMeasuring(value) { measuring=value; if (!value) measure = []; if(project) update(project,[...selected]); },
    setWalls(value) { wallMode=value; mark(); },
    zoom(factor) { const active=activeCamera(); if(active.isOrthographicCamera) { active.zoom=T.MathUtils.clamp(active.zoom*factor,0.15,20); active.updateProjectionMatrix(); } else active.position.sub(controls.target).multiplyScalar(1/factor).add(controls.target); mark(); },
    quality: applyQuality,
    capture(w, h) {
      const previous = renderer.getSize(new T.Vector2());
      const ratio=renderer.getPixelRatio();
      try {
        renderer.setPixelRatio(1); renderer.setSize(w,h,false);
        camera.aspect=w/h; camera.updateProjectionMatrix();
        Object.assign(ortho,orthographicBounds(orthoSpan,w/h)); ortho.updateProjectionMatrix();
        wallVisibility(); renderer.render(scene,activeCamera());
        return canvas.toDataURL('image/png');
      } finally { renderer.setPixelRatio(ratio); renderer.setSize(previous.x,previous.y,false); resize(); }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      controls.removeEventListener('change',mark);
      window.removeEventListener('pointerup',up);
      canvas.removeEventListener('pointerdown',down,true); canvas.removeEventListener('pointermove',move); canvas.removeEventListener('pointerup',up); canvas.removeEventListener('pointercancel',up);
      canvas.removeEventListener('webglcontextlost',lost); canvas.removeEventListener('webglcontextrestored',restored);
      clearGroup();
      grid.geometry.dispose(); grid.material.dispose(); sun.shadow.dispose();
      materials.forEach(entry => entry.dispose());
      renderer.dispose();
      canvas.remove();
    },
  };
}
