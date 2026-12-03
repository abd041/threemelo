import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildLogo, geometryKey} from '../../lib/logo/geometry.mjs';
import {exportSize} from '../../lib/logo/config.ts';

export function animationFormats() {
  const formats = ['gif'];
  if (typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function') {
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9') || MediaRecorder.isTypeSupported('video/webm;codecs=vp8')) formats.push('webm');
    if (MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E')) formats.push('mp4');
  }
  return formats;
}
export async function createStudio(host, report) {
  const lowPower = (navigator.deviceMemory && navigator.deviceMemory <= 4) || navigator.hardwareConcurrency <= 4;
  const compressed = typeof DecompressionStream !== 'undefined';
  const response = await fetch('/environments/logo-studio.bin' + (compressed ? '.gz' : ''));
  if (!response.ok || !response.body) throw Error('The local studio lighting could not load. Reload the editor.');
  const packed = await response.arrayBuffer(), signature = new Uint8Array(packed);
  // Some static hosts decode .gz assets automatically; accept either delivery.
  const bytes = compressed && signature[0] === 31 && signature[1] === 139 ? await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : packed;
  if (bytes.byteLength !== 336 * 256 * 8) throw Error('The local studio environment is incomplete. Reload the page.');
  let renderer;
  try { renderer = new T.WebGLRenderer({alpha: true, antialias: true, powerPreference: 'default'}); }
  catch { throw Error('WebGL is unavailable. Enable hardware acceleration or try another browser to use the 3D editor.'); }
  await new Promise(resolve => setTimeout(resolve, 0));
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const canvas = renderer.domElement; canvas.setAttribute('aria-label', '3D logo. Use the labeled camera buttons to change the view.'); canvas.setAttribute('role', 'img'); host.appendChild(canvas);
  const scene = new T.Scene(), group = new T.Group(), motion = new T.Group(); motion.add(group); scene.add(motion);
  const perspective = new T.PerspectiveCamera(38, 1, .01, 200), ortho = new T.OrthographicCamera(-3, 3, 3, -3, .01, 200); let camera = perspective;
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.minDistance = .3; controls.maxDistance = 50; controls.maxZoom = 20; controls.minZoom = .1;
  const env = new T.DataTexture(new Uint16Array(bytes), 336, 256, T.RGBAFormat, T.HalfFloatType); env.mapping = T.CubeUVReflectionMapping; env.minFilter = env.magFilter = T.LinearFilter; env.generateMipmaps = false; env.needsUpdate = true; scene.environment = env;
  const ambient = new T.HemisphereLight(0xffffff, 0x504061, .8), key = new T.DirectionalLight(0xffffff, 3), fill = new T.DirectionalLight(0xcbd8ff, 1.4), rim = new T.DirectionalLight(0xffffff, 2);
  key.position.set(4, 5, 5); fill.position.set(-4, 1, 3); rim.position.set(1, 4, -4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -6; key.shadow.camera.right = key.shadow.camera.top = 6; key.shadow.bias = -.001;
  scene.add(ambient, key, fill, rim);
  const floor = new T.Mesh(new T.PlaneGeometry(50, 50), new T.MeshStandardMaterial({color: '#252633', roughness: .85})); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.65; floor.receiveShadow = true; scene.add(floor);
  const grid = new T.GridHelper(12, 24, '#77718d', '#484352'); grid.position.y = -1.64; scene.add(grid);
  let config, lastKey = '', revision = 0, disposed = false, lost = false, frame = 0, dirty = 20, visible = true, busy = false, compiling = false, playing = false, elapsed = 0, lastTime = 0, gradient, triangles = 0, encoder, orbitRadius = 8;
  const scratch = document.createElement('canvas'); scratch.width = 2; scratch.height = 256;
  function schedule() { dirty = Math.max(dirty, 20); if (!frame && !disposed && !lost && visible && !document.hidden && !busy && !compiling && config) frame = requestAnimationFrame(tick); }
  function animate(t) {
    motion.rotation.set(0, 0, 0); motion.position.set(0, 0, 0); motion.scale.setScalar(1);
    if (!config) return;
    const duration = config.duration / config.speed, fraction = config.loop ? (t % duration) / duration : Math.min(1, t / duration), a = fraction * Math.PI * 2 * (config.reverse ? -1 : 1);
    if (config.animation === 'turntable') motion.rotation.y = a;
    if (config.animation === 'horizontal') motion.rotation.y = Math.sin(a) * .65;
    if (config.animation === 'vertical') motion.rotation.x = Math.sin(a) * .65;
    if (config.animation === 'float') { motion.position.y = Math.sin(a) * .18; motion.rotation.z = Math.sin(a) * .04; }
    if (config.animation === 'bounce') motion.position.y = Math.abs(Math.sin(a)) * .35;
    if (config.animation === 'reveal') { const scale = Math.min(1, fraction * 3); motion.scale.setScalar(config.reverse ? 1 - .99 * scale : .01 + .99 * scale); }
    if (config.animation === 'orbit') { camera.position.copy(controls.target).add(new T.Vector3(Math.sin(a) * .95, .3, Math.cos(a) * .95).normalize().multiplyScalar(orbitRadius)); camera.lookAt(controls.target); }
    if (!config.loop && fraction >= 1) { playing = false; report({playing: false}); }
  }
  function tick(time) {
    frame = 0; if (disposed || busy || compiling || lost || !visible || document.hidden || !config) return;
    frame = -1; // Prevent control-change callbacks from starting a second frame chain.
    if (playing) { elapsed += lastTime ? Math.min(.1, (time - lastTime) / 1000) : 0; animate(elapsed); }
    lastTime = time; controls.update(); renderer.render(scene, camera); dirty--;
    if (playing || dirty > 0) frame = requestAnimationFrame(tick); else { frame = 0; lastTime = 0; }
  }
  controls.addEventListener('change', schedule);
  function resize() { if (busy) return; const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight); renderer.setSize(w, h, false); perspective.aspect = w / h; perspective.updateProjectionMatrix(); const span = (ortho.top - ortho.bottom) / 2 || 3; ortho.left = -span * w / h; ortho.right = span * w / h; ortho.updateProjectionMatrix(); schedule(); }
  const observer = new ResizeObserver(resize); observer.observe(host);
  const intersection = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) schedule(); else lastTime = 0; }); intersection.observe(host);
  const visibility = () => { lastTime = 0; if (!document.hidden) schedule(); }; document.addEventListener('visibilitychange', visibility);
  const contextLost = e => { e.preventDefault(); lost = true; playing = false; revision++; report({error: 'The graphics context was lost. Close other graphics tabs, then reload the editor.', playing: false}); };
  canvas.addEventListener('webglcontextlost', contextLost);
  function clear() { for (const mesh of [...group.children]) { mesh.geometry.dispose(); mesh.material.forEach(m => m.dispose()); group.remove(mesh); } }
  function bounds() { group.updateMatrixWorld(true); const box = new T.Box3(); group.children.filter(m => m.visible).forEach(m => box.expandByObject(m)); return box; }
  function fit(view = 'perspective') {
    const box = bounds(); if (box.isEmpty()) return;
    const center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()), radius = size.length() / 2, aspect = Math.max(.2, host.clientWidth / host.clientHeight);
    const distance = radius / Math.sin(T.MathUtils.degToRad(38 / 2)) * Math.max(1, 1 / aspect) * 1.2;
    const dirs = {front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, .0001], perspective: [.35, .22, 1]};
    camera.up.set(0, 1, 0); camera.position.copy(center).add(new T.Vector3(...(dirs[view] || dirs.perspective)).normalize().multiplyScalar(distance)); controls.target.copy(center); camera.zoom = 1;
    const span = radius * 1.3 * Math.max(1, 1 / aspect); ortho.top = span; ortho.bottom = -span; ortho.left = -span * aspect; ortho.right = span * aspect; camera.updateProjectionMatrix(); controls.update(); schedule();
  }
  function appearance(c) {
    if (config && config.animation !== c.animation) { elapsed = 0; motion.rotation.set(0, 0, 0); motion.position.set(0, 0, 0); motion.scale.setScalar(1); }
    config = c;
    group.rotation.set(...[c.rotationX, c.rotationY, c.rotationZ].map(T.MathUtils.degToRad)); group.position.set(c.positionX, c.positionY, c.positionZ); group.scale.set(c.scale * c.width, c.scale * c.height, c.scale);
    group.children.forEach(mesh => {
      mesh.visible = !c.hiddenShapes.includes(mesh.userData.index);
      mesh.material.forEach((m, i) => { const color = c.shapeColors[mesh.userData.index] || (c.preserveColors ? mesh.userData.color : [c.front, c.side, c.back][i]);
        m.color.set(color); m.metalness = c.metalness; m.roughness = c.roughness; m.opacity = c.opacity * (c.preserveColors ? mesh.userData.opacity : 1); m.transparent = m.opacity < 1; m.transmission = c.transmission; m.thickness = c.depth; m.clearcoat = c.clearcoat; m.emissive.set(c.emissive); m.emissiveIntensity = c.emissiveIntensity; m.wireframe = c.wireframe; m.needsUpdate = true;
      });
    });
    ambient.intensity = c.ambient; key.intensity = c.key; fill.intensity = c.fill; rim.intensity = c.rim; key.color.set(c.lightColor); key.position.set(Math.sin(c.direction * Math.PI / 180) * 6, 5, Math.cos(c.direction * Math.PI / 180) * 6); renderer.toneMappingExposure = c.exposure; scene.environmentIntensity = c.environment;
    floor.visible = c.floor; grid.visible = c.grid; floor.receiveShadow = c.shadows; key.castShadow = c.shadows && c.floor; renderer.shadowMap.enabled = c.shadows && c.floor; floor.material.color.set(c.background);
    const box = bounds(); if (!box.isEmpty()) { floor.position.y = box.min.y - .12; grid.position.y = floor.position.y + .01; }
    const nextCamera = c.projection === 'orthographic' ? ortho : perspective;
    if (camera !== nextCamera) { nextCamera.position.copy(camera.position); nextCamera.quaternion.copy(camera.quaternion); camera = nextCamera; controls.object = camera; camera.updateProjectionMatrix(); }
    const ctx = scratch.getContext('2d'); const g = ctx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, c.background); g.addColorStop(1, c.background2); ctx.fillStyle = g; ctx.fillRect(0, 0, 2, 256);
    if (!gradient) { gradient = new T.CanvasTexture(scratch); gradient.colorSpace = T.SRGBColorSpace; } gradient.needsUpdate = true;
    scene.background = c.backgroundMode === 'transparent' ? null : c.backgroundMode === 'gradient' ? gradient : new T.Color(c.background);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, c.quality === 'performance' || (lowPower && c.quality === 'balanced') ? 1 : c.quality === 'high' ? 2 : 1.5)); resize(); schedule();
  }
  async function update(c) {
    if (lost) throw Error('The graphics context was lost. Close other graphics tabs, then reload the editor.');
    const id = ++revision, nextKey = geometryKey(c); compiling = true; cancelAnimationFrame(frame); frame = 0;
    try {
      appearance(c);
      if (nextKey !== lastKey) {
        const data = await buildLogo(c);
        if (disposed || id !== revision) { data.parts.forEach(p => p.geometry.dispose()); return; }
        clear();
        data.parts.forEach(p => { const mats = ['front', 'sides', 'back'].map(name => { const m = new T.MeshPhysicalMaterial(); m.name = name; return m; }), mesh = new T.Mesh(p.geometry, mats); mesh.name = `Logo_shape_${p.index + 1}`; mesh.userData = {index: p.index, color: p.color, opacity: p.opacity}; mesh.castShadow = true; group.add(mesh); });
        triangles = data.triangles; lastKey = nextKey; appearance(c); fit(); report({shapes: data.parts.map(p => ({index: p.index, color: p.color})), triangles});
      }
      await renderer.compileAsync(scene, camera);
    } finally { if (id === revision) { compiling = false; schedule(); } }
  }
  async function model(format) {
    if (!group.children.some(m => m.visible)) throw Error('Show at least one shape before exporting.');
    const clone = group.clone(true); clone.rotation.copy(group.rotation); clone.updateMatrixWorld(true);
    // Exports use 1 studio unit = 10 mm. glTF has meters; OBJ/STL use mm.
    const factor = ['glb', 'gltf'].includes(format) ? .01 : 10;
    const root = new T.Group(); root.scale.setScalar(factor); root.add(clone); root.updateMatrixWorld(true);
    let blob;
    if (format === 'glb' || format === 'gltf') { const {GLTFExporter} = await import('three/addons/exporters/GLTFExporter.js'); const result = await new GLTFExporter().parseAsync(root, {binary: format === 'glb', onlyVisible: true}); blob = new Blob([format === 'glb' ? result : JSON.stringify(result)], {type: format === 'glb' ? 'model/gltf-binary' : 'model/gltf+json'}); }
    else if (format === 'obj') { const {OBJExporter} = await import('three/addons/exporters/OBJExporter.js'); clone.children.filter(m => !m.visible).forEach(m => clone.remove(m)); blob = new Blob([new OBJExporter().parse(root)], {type: 'text/plain'}); }
    else { const {STLExporter} = await import('three/addons/exporters/STLExporter.js'); clone.children.filter(m => !m.visible).forEach(m => clone.remove(m)); blob = new Blob([new STLExporter().parse(root, {binary: true})], {type: 'model/stl'}); }
    if (blob.size < 50) throw Error('The export was empty. Try simpler geometry.'); return blob;
  }
  async function inspect(signal) {
    if (triangles > 150000) throw Error('Reduce geometry below 150,000 triangles for the local topology check.');
    const clone = group.clone(true), root = new T.Group(); root.scale.setScalar(10); root.add(clone); root.updateMatrixWorld(true);
    const meshes = clone.children.filter(m => m.visible);
    if (!meshes.length) throw Error('Show at least one shape to inspect.');
    const positions = new Float32Array(meshes.reduce((n, m) => n + m.geometry.attributes.position.array.length, 0)), point = new T.Vector3(); let cursor = 0;
    for (const mesh of meshes) { const p = mesh.geometry.attributes.position; for (let i = 0; i < p.count; i++) { point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); positions.set(point.toArray(), cursor); cursor += 3; } }
    const worker = new Worker(new URL('./inspect-worker.js', import.meta.url));
    return await new Promise((resolve, reject) => {
      const done = () => { worker.terminate(); signal.removeEventListener('abort', abort); };
      const abort = () => { done(); reject(new DOMException('Inspection canceled.', 'AbortError')); };
      signal.addEventListener('abort', abort, {once: true});
      worker.onmessage = ({data}) => { done(); if (data.error) reject(Error(data.error)); else resolve(data.report); };
      worker.onerror = () => { done(); reject(Error('Mesh inspection failed. Try simpler geometry.')); };
      worker.postMessage({positions: positions.buffer}, [positions.buffer]);
    });
  }
  function snapshot(width, height, transparent) {
    if (lost || disposed) throw Error('The graphics context is unavailable. Reload the editor.');
    exportSize(width, height, Math.min(lowPower ? 2048 : 4096, renderer.capabilities.maxTextureSize));
    const old = {width: host.clientWidth, height: host.clientHeight, ratio: renderer.getPixelRatio(), background: scene.background, grid: grid.visible, floor: floor.visible, aspect: perspective.aspect, left: ortho.left, right: ortho.right, top: ortho.top, bottom: ortho.bottom, position: camera.position.clone(), quaternion: camera.quaternion.clone(), rotation: motion.rotation.clone(), motionPosition: motion.position.clone(), scale: motion.scale.clone(), orbitRadius};
    busy = true; cancelAnimationFrame(frame); frame = 0; renderer.setPixelRatio(1); renderer.setSize(width, height, false); grid.visible = false;
    if (transparent) { scene.background = null; floor.visible = false; }
    const framing = Math.max(1, old.aspect / (width / height));
    if (camera.isPerspectiveCamera) camera.position.sub(controls.target).multiplyScalar(framing).add(controls.target);
    orbitRadius = camera.position.distanceTo(controls.target);
    perspective.aspect = width / height; perspective.updateProjectionMatrix(); ortho.top *= framing; ortho.bottom *= framing; ortho.left = -ortho.top * width / height; ortho.right = ortho.top * width / height; ortho.updateProjectionMatrix();
    return () => { if (disposed) return; scene.background = old.background; grid.visible = old.grid; floor.visible = old.floor; perspective.aspect = old.aspect; perspective.updateProjectionMatrix(); ortho.left = old.left; ortho.right = old.right; ortho.top = old.top; ortho.bottom = old.bottom; ortho.updateProjectionMatrix(); camera.position.copy(old.position); camera.quaternion.copy(old.quaternion); motion.rotation.copy(old.rotation); motion.position.copy(old.motionPosition); motion.scale.copy(old.scale); orbitRadius = old.orbitRadius; renderer.setPixelRatio(old.ratio); busy = false; lastTime = 0; resize(); schedule(); };
  }
  async function image(format, options) {
    const restore = snapshot(options.width, options.height, options.transparent && format !== 'jpg');
    try {
      if (format === 'jpg' && !scene.background) scene.background = new T.Color(config.background);
      renderer.render(scene, camera);
      const mime = {png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp'}[format];
      const blob = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error('Image encoding failed. Try a smaller resolution.')), mime, options.quality));
      if (blob.type !== mime) throw Error('This browser does not support the selected image format. Use PNG.'); return blob;
    } finally { restore(); }
  }
  async function animation(format, options, signal, progress) {
    if (!animationFormats().includes(format)) throw Error('This browser does not support that animation format.');
    if (config.duration / config.speed > 12) throw Error('Animation duration divided by speed must be at most 12 seconds for export. Shorten the duration or increase the speed.');
    const size = format === 'gif' ? Math.min(384, options.width) : Math.min(1280, options.width), height = Math.max(64, Math.round(size * options.height / options.width));
    if (height > (format === 'gif' ? 384 : 1280)) throw Error('Animation height exceeds the format limit. Use a square or landscape aspect ratio.');
    const restore = snapshot(size, height, false); let stream, recorder, timer, aborted;
    try {
      if (!scene.background) scene.background = new T.Color(config.background);
      const duration = Math.min(12, config.duration / config.speed);
      if (format === 'gif') {
        const frames = [], count = Math.min(72, Math.ceil(duration * 10)), capture = document.createElement('canvas'); capture.width = size; capture.height = height; const ctx = capture.getContext('2d', {willReadFrequently: true});
        for (let i = 0; i < count; i++) { signal.throwIfAborted(); animate(i / count * config.duration / config.speed); renderer.render(scene, camera); ctx.drawImage(canvas, 0, 0); frames.push(ctx.getImageData(0, 0, size, height).data.buffer); progress(Math.round(i / count * 85)); await new Promise(r => setTimeout(r, 0)); }
        encoder = new Worker(new URL('./gif-worker.js', import.meta.url));
        return await new Promise((resolve, reject) => { aborted = () => { encoder?.terminate(); reject(new DOMException('Export canceled.', 'AbortError')); }; signal.addEventListener('abort', aborted, {once: true}); encoder.onmessage = ({data}) => { if (data.error) reject(Error(data.error)); else { progress(100); resolve(data.blob); } }; encoder.onerror = () => reject(Error('GIF encoding failed. Try a shorter animation.')); encoder.postMessage({frames, width: size, height, delay: Math.round(duration / count * 100), loop: config.loop}, frames); });
      }
      const mime = format === 'mp4' ? 'video/mp4;codecs=avc1.42E01E' : MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm;codecs=vp8';
      animate(0); renderer.render(scene, camera); stream = canvas.captureStream(30); recorder = new MediaRecorder(stream, {mimeType: mime, videoBitsPerSecond: 4000000});
      return await new Promise((resolve, reject) => {
        const chunks = []; let bytes = 0; const start = performance.now();
        aborted = () => { if (recorder.state !== 'inactive') recorder.stop(); reject(new DOMException('Export canceled.', 'AbortError')); }; signal.addEventListener('abort', aborted, {once: true});
        recorder.ondataavailable = e => { bytes += e.data.size; if (bytes > 64000000) { recorder.stop(); reject(Error('Recording exceeded the memory limit.')); } else if (e.data.size) chunks.push(e.data); };
        recorder.onerror = () => reject(Error('Video encoding failed. Try GIF or another browser.'));
        recorder.onstop = () => { const blob = new Blob(chunks, {type: format === 'mp4' ? 'video/mp4' : 'video/webm'}); if (!blob.size) reject(Error('Recording was empty.')); else resolve(blob); };
        recorder.start(250);
        const next = () => { if (signal.aborted) return; if (document.hidden) { reject(Error('Keep this tab visible while recording.')); recorder.stop(); return; } const t = (performance.now() - start) / 1000; animate(t); renderer.render(scene, camera); progress(Math.min(99, Math.round(t / duration * 100))); if (t >= duration) recorder.stop(); else timer = requestAnimationFrame(next); }; timer = requestAnimationFrame(next);
      });
    } finally { cancelAnimationFrame(timer); if (recorder && recorder.state !== 'inactive') recorder.stop(); stream?.getTracks().forEach(t => t.stop()); encoder?.terminate(); encoder = null; if (aborted) signal.removeEventListener('abort', aborted); restore(); }
  }
  resize();
  return {update, fit, inspect, formats: animationFormats(), get maxImageSize() { return Math.min(lowPower ? 2048 : 4096, renderer.capabilities.maxTextureSize); },
    zoom(factor) { if (camera.isOrthographicCamera) { camera.zoom = T.MathUtils.clamp(camera.zoom * factor, .1, 20); camera.updateProjectionMatrix(); } else camera.position.sub(controls.target).multiplyScalar(1 / factor).add(controls.target); controls.update(); schedule(); },
    pan(x, y) { const delta = new T.Vector3(x, y, 0).applyQuaternion(camera.quaternion); camera.position.add(delta); controls.target.add(delta); controls.update(); schedule(); },
    play(value, restart = false) { if (value && (!playing || restart)) orbitRadius = camera.position.distanceTo(controls.target); if (restart) { elapsed = 0; animate(0); } playing = value; lastTime = 0; schedule(); },
    async exportFile(format, options, signal, progress = () => {}) { if (!triangles || !group.children.some(m => m.visible)) throw Error('Create a visible logo before exporting.'); if (lost) throw Error('Reload the editor after graphics context loss.'); return ['png', 'jpg', 'webp'].includes(format) ? image(format, options) : ['gif', 'webm', 'mp4'].includes(format) ? animation(format, options, signal, progress) : model(format); },
    dispose() { disposed = true; revision++; cancelAnimationFrame(frame); encoder?.terminate(); observer.disconnect(); intersection.disconnect(); document.removeEventListener('visibilitychange', visibility); canvas.removeEventListener('webglcontextlost', contextLost); controls.dispose(); clear(); floor.geometry.dispose(); floor.material.dispose(); grid.geometry.dispose(); (Array.isArray(grid.material) ? grid.material : [grid.material]).forEach(m => m.dispose()); gradient?.dispose(); env.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); },
  };
}
