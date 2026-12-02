import * as T from 'three';
import {DEFAULT_CAMERA, PROJECTIONS, PanoramaError, clamp, exportSize, sanitizeCamera, type CameraState, type PanoramaMetadata} from '../../lib/panorama/model';

type Callbacks = {camera: (state: CameraState) => void; context: (lost: boolean) => void; fullscreen: () => void};
export function createPanorama(host: HTMLDivElement, callbacks: Callbacks) {
  const renderer = new T.WebGLRenderer({antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power'});
  const canvas = renderer.domElement;
  canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Interactive panorama. Drag to look around. Arrow keys rotate, plus and minus zoom, R resets, F toggles fullscreen.');
  canvas.setAttribute('aria-describedby', 'panorama-keyboard-help');
  host.append(canvas);
  const gl = renderer.getContext(), viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
  const capabilities = {textureEdge: Math.min(renderer.capabilities.maxTextureSize, 8192), exportEdge: Math.min(4096, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, viewport[0], viewport[1]), texturePixels: navigator.maxTouchPoints > 0 ? 4000000 : 16000000};
  const uniforms = {image: {value: null as T.Texture | null}, aspect: {value: 1}, yaw: {value: 0}, pitch: {value: 0}, fov: {value: 75}, mode: {value: 0}, crop: {value: new T.Vector4(0, 0, 1, 1)}};
  const scene = new T.Scene(), camera = new T.Camera();
  const geometry = new T.PlaneGeometry(2, 2);
  const material = new T.ShaderMaterial({uniforms, vertexShader: `varying vec2 p;
    void main(){p=uv*2.0-1.0;gl_Position=vec4(position.xy,0.0,1.0);}`,
    fragmentShader: `uniform sampler2D image; uniform float aspect,yaw,pitch,fov; uniform int mode; uniform vec4 crop;
    varying vec2 p; const float PI=3.14159265359;
    void main(){
      vec2 q=vec2(p.x*aspect,p.y); vec3 d;
      if(mode==0){d=normalize(vec3(q*tan(radians(fov)*0.5),1.0));}
      else {float r=length(q); float a=mode==1?min(r*radians(fov)*0.5,PI):2.0*atan(r*tan(radians(fov)*0.5));
        vec2 n=r>0.00001?q/r:vec2(0.0);d=vec3(n*sin(a),cos(a));}
      float t=radians(pitch)+(mode==2?-PI*0.5:0.0);
      d=vec3(d.x,cos(t)*d.y+sin(t)*d.z,-sin(t)*d.y+cos(t)*d.z);
      vec2 uv=vec2(fract((atan(d.x,d.z)+radians(yaw))/(2.0*PI)+0.5),asin(clamp(d.y,-1.0,1.0))/PI+0.5);
      uv=(uv-crop.xy)/crop.zw;
      if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0||(mode==1&&length(q)*radians(fov)*0.5>PI))gl_FragColor=vec4(0.025,0.03,0.045,1.0);
      else gl_FragColor=texture2D(image,uv);
      #include <colorspace_fragment>
    }`});
  scene.add(new T.Mesh(geometry, material));
  let state = {...DEFAULT_CAMERA}, texture: T.Texture | null = null, bitmap: ImageBitmap | null = null;
  let frame = 0, dead = false, lost = false, exporting = false, last = 0, notified = 0, resumeAt = 0;
  let motionOn = false, motionOffset: number | null = null, motionBase = 0;
  const pointers = new Map<number, [number, number]>(), events = new AbortController();
  const signal = events.signal;
  function notify(force = false) {const now = performance.now(); if (force || now - notified > 100) {notified = now; callbacks.camera({...state});}}
  function sync() {
    uniforms.yaw.value = state.yaw; uniforms.pitch.value = state.pitch; uniforms.fov.value = state.fov;
    uniforms.mode.value = {perspective: 0, fisheye: 1, planet: 2}[state.mode];
  }
  function invalidate() {if (!dead && !lost && !exporting && !document.hidden && !frame) frame = requestAnimationFrame(tick);}
  function tick(now: number) {
    frame = 0; if (dead || lost || exporting || document.hidden) return;
    const dt = last ? Math.min((now - last) / 1000, .05) : 0; last = now;
    if (state.auto && !pointers.size && !motionOn && now > resumeAt) {state.yaw = sanitizeCamera({...state, yaw: state.yaw + dt * state.speed}).yaw; sync(); notify();}
    if (texture) renderer.render(scene, camera); else renderer.clear();
    if (texture && state.auto && !motionOn) invalidate();
  }
  function resize() {
    if (dead || exporting || lost) return;
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(4000000 / (width * height)), capabilities.exportEdge / width, capabilities.exportEdge / height);
    renderer.setPixelRatio(dpr); renderer.setSize(width, height, false); uniforms.aspect.value = width / height; invalidate();
  }
  const observer = new ResizeObserver(resize); observer.observe(host); resize();
  function update(next: CameraState) {state = sanitizeCamera(next); sync(); invalidate();}
  function reset() {update({...state, yaw: 0, pitch: 0, fov: PROJECTIONS[state.mode].initial, auto: false}); notify(true);}
  function manual() {resumeAt = performance.now() + 1200;}
  function zoom(amount: number) {manual(); update({...state, fov: state.fov + amount}); notify(true);}
  function move(dx: number, dy: number) {manual(); update({...state, yaw: state.yaw - dx * .18, pitch: state.pitch + dy * .18}); notify();}
  canvas.addEventListener('pointerdown', e => {if (!texture) return; canvas.focus(); canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); manual();}, {signal});
  canvas.addEventListener('pointermove', e => {
    const old = pointers.get(e.pointerId); if (!old) return;
    const before = [...pointers.values()]; pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {const after = [...pointers.values()]; zoom((Math.hypot(before[0][0] - before[1][0], before[0][1] - before[1][1]) - Math.hypot(after[0][0] - after[1][0], after[0][1] - after[1][1])) * .15);}
    else if (pointers.size === 1) move(e.clientX - old[0], e.clientY - old[1]);
  }, {signal});
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(name, e => {pointers.delete(e.pointerId); manual(); notify(true);}, {signal});
  canvas.addEventListener('wheel', e => {if (!texture) return; e.preventDefault(); zoom(clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -150, 150) * .04);}, {passive: false, signal});
  canvas.addEventListener('keydown', e => {
    if (e.target !== canvas || e.ctrlKey || e.metaKey || e.altKey || !texture) return;
    const directions: Record<string, [number, number]> = {ArrowLeft: [24, 0], ArrowRight: [-24, 0], ArrowUp: [0, 24], ArrowDown: [0, -24]};
    if (directions[e.key]) {e.preventDefault(); move(...directions[e.key]); notify(true);}
    else if (['+', '=', '-'].includes(e.key)) {e.preventDefault(); zoom(e.key === '-' ? 5 : -5);}
    else if (e.key.toLowerCase() === 'r') {e.preventDefault(); reset();}
    else if (e.key.toLowerCase() === 'f') {e.preventDefault(); callbacks.fullscreen();}
  }, {signal});
  function orientation(e: DeviceOrientationEvent) {
    if (!motionOn || e.alpha === null || e.beta === null || e.gamma === null || pointers.size) return;
    // Device Euler angles -> camera quaternion, corrected for camera axis and screen rotation.
    const quaternion = new T.Quaternion().setFromEuler(new T.Euler(T.MathUtils.degToRad(e.beta), T.MathUtils.degToRad(e.alpha), -T.MathUtils.degToRad(e.gamma), 'YXZ'));
    quaternion.multiply(new T.Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5)));
    quaternion.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -T.MathUtils.degToRad(screen.orientation?.angle || 0)));
    const forward = new T.Vector3(0, 0, -1).applyQuaternion(quaternion);
    const heading = T.MathUtils.radToDeg(Math.atan2(forward.x, forward.z));
    if (motionOffset === null) {motionOffset = heading; motionBase = state.yaw;}
    update({...state, yaw: motionBase + heading - motionOffset, pitch: T.MathUtils.radToDeg(Math.asin(clamp(forward.y, -1, 1)))}); notify();
  }
  function motion(enabled: boolean) {motionOn = enabled; motionOffset = null; window.removeEventListener('deviceorientation', orientation); if (enabled) window.addEventListener('deviceorientation', orientation); invalidate();}
  canvas.addEventListener('webglcontextlost', e => {e.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0; callbacks.context(true);}, {signal});
  canvas.addEventListener('webglcontextrestored', () => {lost = false; if (texture) texture.needsUpdate = true; callbacks.context(false); resize();}, {signal});
  document.addEventListener('visibilitychange', () => {last = 0; if (document.hidden) {cancelAnimationFrame(frame); frame = 0; pointers.clear();} else invalidate();}, {signal});
  function clear() {texture?.dispose(); texture = null; bitmap?.close(); bitmap = null; uniforms.image.value = null; motion(false); update({...DEFAULT_CAMERA}); notify(true); invalidate();}
  function load(next: ImageBitmap, metadata: PanoramaMetadata | null) {
    if (dead || lost) throw new PanoramaError('The graphics context is unavailable. Wait for recovery or reload this page, then choose the image again.');
    const nextTexture = new T.Texture(next); nextTexture.colorSpace = T.SRGBColorSpace; nextTexture.flipY = false;
    nextTexture.wrapS = metadata && metadata.cropWidth !== metadata.fullWidth ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    nextTexture.minFilter = T.LinearFilter; nextTexture.magFilter = T.LinearFilter; nextTexture.generateMipmaps = false; nextTexture.needsUpdate = true;
    texture?.dispose(); bitmap?.close(); texture = nextTexture; bitmap = next;
    uniforms.image.value = texture;
    uniforms.crop.value.set(metadata ? metadata.left / metadata.fullWidth : 0, metadata ? 1 - (metadata.top + metadata.cropHeight) / metadata.fullHeight : 0, metadata ? metadata.cropWidth / metadata.fullWidth : 1, metadata ? metadata.cropHeight / metadata.fullHeight : 1);
    motion(false); update({...DEFAULT_CAMERA, yaw: metadata?.heading || 0, pitch: metadata?.pitch || 0}); notify(true);
  }
  async function capture(width: number, height: number, format: 'png' | 'jpeg', quality: number): Promise<Blob> {
    exportSize(width, height, capabilities.exportEdge);
    if (!texture || lost || dead || exporting) throw new PanoramaError('The view is not ready to export. Load an image and wait for graphics recovery, then try again.');
    const ratio = renderer.getPixelRatio(), size = renderer.getSize(new T.Vector2());
    exporting = true;
    try {
      renderer.setPixelRatio(1); renderer.setSize(width, height, false); uniforms.aspect.value = width / height;
      renderer.render(scene, camera);
      return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob && !lost && !dead ? resolve(blob) : reject(new PanoramaError('Screenshot could not be created. Try a smaller resolution and export again.')), `image/${format}`, clamp(quality, .1, 1, .92)));
    } finally {
      exporting = false;
      if (!dead) {renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false); resize();}
    }
  }
  return {capabilities, load, clear, update, reset, zoom, motion, capture, getState: () => ({...state}), getViewport: () => ({width: canvas.width, height: canvas.height}),
    dispose() {dead = true; cancelAnimationFrame(frame); events.abort(); observer.disconnect(); motion(false); texture?.dispose(); bitmap?.close(); material.dispose(); geometry.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();},
  };
}
export type PanoramaEngine = ReturnType<typeof createPanorama>;
