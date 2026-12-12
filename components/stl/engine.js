import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { unitFactor } from '../../lib/stl/geometry.ts';
const directions = { Front: [0, 0, 1], Back: [0, 0, -1], Left: [-1, 0, 0], Right: [1, 0, 0], Top: [0, 1, .00001], Bottom: [0, -1, .00001], Isometric: [1, .7, 1] };
const format = n => Math.abs(n) > 0 && (Math.abs(n) < .0001 || Math.abs(n) > 1e9) ? n.toExponential(4) : Number(n.toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 6 });
function disposeTree(object) { object.traverse(o => { o.geometry?.dispose(); if (Array.isArray(o.material))
    o.material.forEach(m => m.dispose());
else
    o.material?.dispose(); }); object.clear(); }
export function createViewer(host, callbacks) {
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.localClippingEnabled = true;
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Interactive 3D model. Arrow keys orbit, plus and minus zoom. Use view buttons for exact orientations.');
    canvas.style.touchAction = 'none';
    host.appendChild(canvas);
    const labels = document.createElement('div');
    labels.className = 'sv-labels';
    labels.setAttribute('aria-hidden', 'true');
    host.appendChild(labels);
    const scene = new T.Scene(), perspective = new T.PerspectiveCamera(40, 1, .001, 1e6), ortho = new T.OrthographicCamera(-10, 10, 10, -10, .001, 1e6);
    let camera = perspective;
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = false;
    controls.touches.TWO = T.TOUCH.DOLLY_PAN;
    const group = new T.Group(), overlays = new T.Group();
    scene.add(group, overlays);
    const material = new T.MeshStandardMaterial({ color: '#a78bfa', side: T.DoubleSide, roughness: .65, flatShading: true });
    const pointsMaterial = new T.PointsMaterial({ color: '#a78bfa', size: 2, sizeAttenuation: false });
    const overhang = { enabled: { value: 0 }, threshold: { value: Math.cos(Math.PI / 4) } };
    material.onBeforeCompile = shader => { shader.uniforms.svOverhang = overhang.enabled; shader.uniforms.svThreshold = overhang.threshold; shader.fragmentShader = 'uniform float svOverhang;\nuniform float svThreshold;\n' + shader.fragmentShader; shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nvec3 svNormal = inverseTransformDirection(gl_FrontFacing ? normal : -normal, viewMatrix);\nif(svOverhang > 0.5 && dot(svNormal, vec3(0.0,-1.0,0.0)) > svThreshold) diffuseColor.rgb = vec3(1.0,0.27,0.12);'); };
    const grid = new T.GridHelper(10, 20, 0x65617c, 0x34384d), axes = new T.AxesHelper(3);
    scene.add(grid, axes, new T.HemisphereLight(0xffffff, 0x4e526b, 2));
    const key = new T.DirectionalLight(0xffffff, 3);
    key.position.set(5, 8, 7);
    scene.add(key);
    const fill = new T.DirectionalLight(0xffffff, 1);
    fill.position.set(-5, -2, -4);
    scene.add(fill);
    let currentMetrics = null;
    let geometry = null, smooth = null, mesh = null, points = null, edges = null, frame = 0, dead = false, lost = false, options = {}, picks = [], measurements = [], nextId = 1, labelItems = [], span = 10;
    const box = new T.Box3(), plane = new T.Plane();
    function invalidate() { if (!frame && !dead && !lost)
        frame = requestAnimationFrame(render); }
    function render() { frame = 0; if (dead || lost)
        return; grid.visible = options.grid !== false && camera.position.y >= grid.position.y; renderer.render(scene, camera); const occupied=[]; for (const item of labelItems) {
        const p = item.point.clone().project(camera);
        item.element.hidden = Math.abs(p.z) > 1;
        const half=Math.min(host.clientWidth/2-4,item.text.length*4+10);
        const x=Math.max(half,Math.min(host.clientWidth-half,(p.x*.5+.5)*host.clientWidth));
        let y=Math.max(16,Math.min(host.clientHeight-16,(-p.y*.5+.5)*host.clientHeight));
        for(let i=0;i<24&&occupied.some(r=>Math.abs(r.x-x)<r.half+half&&Math.abs(r.y-y)<26);i++)y=y+28<host.clientHeight-16?y+28:16+i*28;
        item.screenX=x;item.screenY=y;occupied.push({x,y,half});
        item.element.style.left = `${x}px`;
        item.element.style.top = `${y}px`;
    } const dir = camera.position.clone().sub(controls.target).normalize(); host.dataset.view = `${dir.x.toFixed(2)},${dir.y.toFixed(2)},${dir.z.toFixed(2)}`; }
    let syncingCamera = false; function getCamera(){return {position:camera.position.toArray(),target:controls.target.toArray(),projection:camera===ortho?'orthographic':'perspective',zoom:camera.zoom,top:ortho.top,bottom:ortho.bottom};} function setCamera(state){syncingCamera=true;try{projection(state.projection);camera.position.fromArray(state.position);controls.target.fromArray(state.target);camera.zoom=state.zoom;if(camera===ortho){ortho.top=state.top;ortho.bottom=state.bottom;ortho.left=-state.top*perspective.aspect;ortho.right=-ortho.left;}camera.updateProjectionMatrix();controls.update();invalidate();}finally{syncingCamera=false;}} function onCameraChange(){invalidate();if(!syncingCamera)callbacks.camera?.(getCamera());} controls.addEventListener('change', onCameraChange);
    function resize() { const width = Math.max(host.clientWidth, 1), height = Math.max(host.clientHeight, 1); renderer.setSize(width, height, false); perspective.aspect = width / height; perspective.updateProjectionMatrix(); const half = (ortho.top - ortho.bottom) / 2 || span; ortho.left = -half * width / height; ortho.right = -ortho.left; ortho.updateProjectionMatrix(); invalidate(); }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    function bounds() { if (!mesh)
        return; group.updateMatrixWorld(true); if (currentMetrics) {
        box.min.fromArray(currentMetrics.min);
        box.max.fromArray(currentMetrics.max);
    }
    else
        box.setFromObject(mesh); span = Math.max(box.getSize(new T.Vector3()).length() / 2, 1e-10); grid.scale.setScalar(span / 4); grid.position.copy(box.getCenter(new T.Vector3())); grid.position.y = box.min.y-span*.0001; axes.scale.setScalar(span / 4); axes.position.copy(box.min); }
    function fit(view = 'Isometric') { if (!mesh)
        return; bounds(); const frame = currentMetrics?.frame; const fitBox = frame ? new T.Box3(new T.Vector3(...frame.min),new T.Vector3(...frame.max)) : box; const fitRadius = Math.max(fitBox.getSize(new T.Vector3()).length()/2,1e-10); const center = fitBox.getCenter(new T.Vector3()), angle = Math.min(T.MathUtils.degToRad(20), Math.atan(Math.tan(T.MathUtils.degToRad(20)) * perspective.aspect)), distance = fitRadius / Math.sin(angle) * 1.22; camera.near = Math.max(fitRadius / 10000, 1e-12); camera.far = Math.max(distance * 100, fitRadius * 100); if (camera === ortho) {
        const half = fitRadius * 1.25 / Math.min(1, perspective.aspect);
        ortho.top = half;
        ortho.bottom = -half;
        ortho.left = -half * perspective.aspect;
        ortho.right = -ortho.left;
        ortho.zoom = 1;
    } camera.updateProjectionMatrix(); controls.target.copy(center); camera.position.copy(center).add(new T.Vector3(...(directions[view] || directions.Isometric)).normalize().multiplyScalar(distance)); camera.up.set(0, 1, 0); controls.minDistance = fitRadius * .01; controls.maxDistance = fitRadius * 1000; controls.update(); invalidate(); }
    function projection(value) { const next = value === 'orthographic' ? ortho : perspective; if (next === camera)
        return; const old = camera; next.position.copy(old.position); next.quaternion.copy(old.quaternion); next.near = old.near; next.far = old.far; if (next === ortho) {
        const half = old.position.distanceTo(controls.target) * Math.tan(T.MathUtils.degToRad(20));
        ortho.top = half;
        ortho.bottom = -half;
        ortho.left = -half * perspective.aspect;
        ortho.right = -ortho.left;
        ortho.zoom = 1;
    }
    else {
        const distance = (ortho.top / ortho.zoom) / Math.tan(T.MathUtils.degToRad(20));
        next.position.copy(controls.target).add(old.position.clone().sub(controls.target).normalize().multiplyScalar(distance));
    } camera = next; controls.object = camera; camera.updateProjectionMatrix(); controls.update(); invalidate(); }
    function line(a, b, color = '#f5c46b') { const l = new T.Line(new T.BufferGeometry().setFromPoints([a, b]), new T.LineBasicMaterial({ color, depthTest: false })); l.renderOrder = 10; overlays.add(l); }
    function label(text, point) { const element = document.createElement('span'); element.textContent = text; labels.appendChild(element); labelItems.push({ text, point, element }); }
    function mark(p) { const m = new T.Mesh(new T.SphereGeometry(span * .013, 10, 6), new T.MeshBasicMaterial({ color: '#ffd481', depthTest: false })); m.position.copy(p); m.renderOrder = 12; overlays.add(m); }
    function refreshOverlays() {
        disposeTree(overlays);
        labels.replaceChildren();
        labelItems = [];
        if (!mesh) {
            invalidate();
            return;
        }
        bounds();
        const factor = unitFactor(options.source || 'unitless', options.display || 'unitless'), unit = options.source === 'unitless' ? 'units' : options.display;
        if (options.dimensions) {
            const helper = new T.Box3Helper(box, 0x9c87cf);
            overlays.add(helper);if(currentMetrics?.frame){invalidate();return;}
            const min = box.min, max = box.max, gap = span * .12;
            const lines = [['W', new T.Vector3(min.x, min.y - gap, max.z + gap), new T.Vector3(max.x, min.y - gap, max.z + gap)], ['H', new T.Vector3(max.x + gap, min.y, max.z + gap), new T.Vector3(max.x + gap, max.y, max.z + gap)], ['D', new T.Vector3(min.x - gap, min.y - gap, min.z), new T.Vector3(min.x - gap, min.y - gap, max.z)]];
            for (const [name, a, b] of lines) {
                line(a, b, '#c4b5fd');
                const d = a.distanceTo(b);
                if (d > 0) {
                    const direction = b.clone().sub(a).normalize();
                    overlays.add(new T.ArrowHelper(direction, a, d, 0xc4b5fd, span * .05, span * .025), new T.ArrowHelper(direction.clone().negate(), b, d, 0xc4b5fd, span * .05, span * .025));
                }
                label(`${name} ${format(d * factor)} ${unit}`, a.clone().add(b).multiplyScalar(.5));
            }
        }
        for (const m of measurements) {
            const a = group.localToWorld(new T.Vector3(...m.a)), b = group.localToWorld(new T.Vector3(...m.b));
            line(a, b);
            mark(a);
            mark(b);
            label(`#${m.id} ${format(a.distanceTo(b) * factor)} ${unit}`, a.clone().add(b).multiplyScalar(.5));
        }
        for (const p of picks)
            mark(group.localToWorld(p.clone()));
        invalidate();
    }
    function clipping() { if (!mesh)
        return; const axis = 'xyz'.indexOf(options.clipAxis || 'y'), normal = new T.Vector3(); normal.setComponent(axis, options.clipInvert ? -1 : 1); const at = box.min.getComponent(axis) + (box.max.getComponent(axis) - box.min.getComponent(axis)) * (options.clipPosition ?? 50) / 100; plane.set(normal, -at * normal.getComponent(axis)); const planes = options.clip ? [plane] : []; material.clippingPlanes = planes; pointsMaterial.clippingPlanes = planes; if (edges)
        edges.material.clippingPlanes = planes; }
    function update(o) {
        const previous = options;
        options = o;
        if(previous.measure&&!o.measure){picks=[];refreshOverlays();}
        scene.background = o.transparent ? null : new T.Color(o.background || '#111827');
        material.color.set(o.color || '#a78bfa');
        pointsMaterial.color.copy(material.color);
        material.wireframe = o.mode === 'wireframe';
        material.metalness = o.material === 'metallic' ? .65 : 0;
        material.roughness = o.material === 'glossy' ? .18 : .65;
        material.opacity = o.opacity ?? 1;
        material.transparent = material.opacity < 1;
        material.depthWrite = material.opacity === 1;
        grid.visible = o.grid !== false;
        axes.visible = o.axes !== false;
        overhang.enabled.value = o.overhang ? 1 : 0;
        overhang.threshold.value = Math.cos((o.threshold ?? 45) * Math.PI / 180);
        if (mesh) {
            mesh.visible = o.mode !== 'points';
            points.visible = o.mode === 'points';
            if (o.shading === 'smooth' && !smooth && geometry.attributes.position.count <= 300000) {
                const copy = geometry.clone();
                copy.deleteAttribute('normal');
                smooth = mergeVertices(copy, Math.max(span * 1e-7, 1e-12));
                copy.dispose();
                smooth.computeVertexNormals();
            }
            mesh.geometry = o.shading === 'smooth' && smooth && !o.overhang ? smooth : geometry;
            const flat = (o.shading !== 'smooth' && o.shading !== 'exported') || !!o.overhang;
            if (material.flatShading !== flat) {
                material.flatShading = flat;
                material.needsUpdate = true;
            }
            if ((o.mode === 'edges' || o.mode === 'triangles') && !edges && geometry.attributes.position.count <= 150000) {
                edges = new T.LineSegments(o.mode === 'triangles' ? new T.WireframeGeometry(geometry) : new T.EdgesGeometry(geometry, 20), new T.LineBasicMaterial({ color: '#dcd2f7' }));
                group.add(edges);
            }
            if (edges)
                edges.visible = o.mode === 'edges' || o.mode === 'triangles';
            clipping();
        }
        projection(o.projection);
        if (previous.dimensions !== o.dimensions || previous.source !== o.source || previous.display !== o.display)
            refreshOverlays();
        invalidate();
    }
    function clearMeasurements(id) { measurements = id === undefined ? [] : measurements.filter(m => m.id !== id); picks = []; callbacks.measurements(measurements); refreshOverlays(); }
    function remove() { geometry?.dispose(); smooth?.dispose(); if (edges) {
        edges.geometry.dispose();
        edges.material.dispose();
    } group.clear(); geometry = smooth = mesh = points = edges = null; measurements = []; picks = []; callbacks.measurements([]); refreshOverlays(); }
    function setPositions(positions, normals, metrics) { remove(); currentMetrics = metrics; geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.BufferAttribute(positions, 3)); if (normals)
        geometry.setAttribute("normal", new T.BufferAttribute(normals, 3));
    else
        geometry.computeVertexNormals(); geometry.boundingBox = new T.Box3(new T.Vector3(...metrics.min), new T.Vector3(...metrics.max)); geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new T.Sphere()); mesh = new T.Mesh(geometry, material); points = new T.Points(geometry, pointsMaterial); group.add(mesh, points); group.position.set(0, 0, 0); group.rotation.set(0, 0, 0); group.scale.set(1, 1, 1); update(options); fit(); refreshOverlays(); }
    function sample(kind) { let g = kind === 'knot' ? new T.TorusKnotGeometry(12, 4, 96, 16) : new T.BoxGeometry(10, 10, 10); if (g.index) {
        const old = g;
        g = g.toNonIndexed();
        old.dispose();
    } const p = new Float32Array(g.attributes.position.array); g.dispose(); return p; }
    function transform(t, metrics) { if (!mesh)
        return; currentMetrics = metrics; group.position.fromArray(t.translation); group.rotation.set(...t.rotation.map(T.MathUtils.degToRad)); group.scale.fromArray(t.scale); group.updateMatrixWorld(true); bounds(); clipping(); refreshOverlays(); invalidate(); }
    let down = null;
    const activePointers=new Set();
    function pointerDown(e) { activePointers.add(e.pointerId);down = activePointers.size===1&&e.button === 0 ? [e.clientX, e.clientY] : null; }
    function pointerCancel(e){activePointers.delete(e.pointerId);down=null;}
    function pointerUp(e) { activePointers.delete(e.pointerId);if (!options.measure || !mesh || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5)
        return; down = null; const r = canvas.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera); const hit = ray.intersectObject(mesh).find(h => !options.clip || plane.distanceToPoint(h.point) >= 0); if (!hit)
        return; let selected = group.worldToLocal(hit.point.clone()); if (options.snap && hit.face) {
        const pos = mesh.geometry.attributes.position;
        selected = [hit.face.a, hit.face.b, hit.face.c].map(i => new T.Vector3().fromBufferAttribute(pos, i)).sort((a, b) => group.localToWorld(a.clone()).distanceToSquared(hit.point) - group.localToWorld(b.clone()).distanceToSquared(hit.point))[0];
    } picks.push(selected); if (picks.length === 2) {
        if (measurements.length >= 20)
            measurements.shift();
        measurements.push({ id: nextId++, a: picks[0].toArray(), b: picks[1].toArray() });
        picks = [];
        callbacks.measurements([...measurements], true);
        callbacks.status('Measurement added. Select another pair or turn measurement off.');
    }
    else
        callbacks.status('First point selected. Select the second point.'); refreshOverlays(); }
    function zoom(factor) { if (camera === ortho) {
        camera.zoom = Math.max(.01, Math.min(1000, camera.zoom * factor));
        camera.updateProjectionMatrix();
    }
    else
        camera.position.sub(controls.target).multiplyScalar(1 / factor).add(controls.target); controls.update(); onCameraChange(); }
    function keyboard(e) { if (['+', '=', '-'].includes(e.key)) {
        e.preventDefault();
        zoom(e.key === '-' ? .8 : 1.25);
    }
    else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const v = camera.position.clone().sub(controls.target), s = new T.Spherical().setFromVector3(v);
        s.theta += e.key === 'ArrowLeft' ? .12 : e.key === 'ArrowRight' ? -.12 : 0;
        s.phi += e.key === 'ArrowUp' ? -.12 : e.key === 'ArrowDown' ? .12 : 0;
        s.makeSafe();
        camera.position.copy(controls.target).add(v.setFromSpherical(s));
        controls.update();
        invalidate();
    } }
    function contextLost(e) { e.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0; callbacks.status('Graphics context lost. Waiting for recovery; your model remains in memory.'); }
    function contextRestored() { lost = false; callbacks.status('Graphics restored.'); invalidate(); }
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerCancel);
    canvas.addEventListener('keydown', keyboard);
    canvas.addEventListener('webglcontextlost', contextLost);
    canvas.addEventListener('webglcontextrestored', contextRestored);
    async function screenshot(includeOverlays = true) { if (!mesh)
        throw Error('Load a model first.'); const visible = overlays.visible; try {
        overlays.visible = includeOverlays;
        renderer.render(scene, camera);
        const out = document.createElement('canvas');
        out.width = canvas.width;
        out.height = canvas.height;
        const ctx = out.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        if (includeOverlays) {
            const ratio = renderer.getPixelRatio();
            ctx.font = `${14 * ratio}px sans-serif`;
            ctx.textAlign = 'center';
            for (const item of labelItems) {
                const p = item.point.clone().project(camera);
                if (Math.abs(p.z) > 1)
                    continue;
                const x = item.screenX*ratio, y = item.screenY*ratio, w = ctx.measureText(item.text).width;
                ctx.fillStyle = '#111827';
                ctx.fillRect(x - w / 2 - 6 * ratio, y - 12 * ratio, w + 12 * ratio, 24 * ratio);
                ctx.fillStyle = '#fff';
                ctx.fillText(item.text, x, y + 5 * ratio);
            }
        }
        return await new Promise((resolve, reject) => out.toBlob(b => b ? resolve(b) : reject(Error('Screenshot failed.')), 'image/png'));
    }
    finally {
        overlays.visible = visible;
        invalidate();
    } }
    async function glb(source) { if (!mesh)
        throw Error('Load a model first.'); if (source === 'unitless')
        throw Error('Choose source units before exporting GLB (meters).'); const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'); const g = geometry.clone(); group.updateMatrixWorld(true); g.applyMatrix4(mesh.matrixWorld); g.scale(...Array(3).fill(unitFactor(source, 'm'))); const mat = new T.MeshStandardMaterial({ color: material.color, roughness: material.roughness, metalness: material.metalness }); try {
        const data = await new GLTFExporter().parseAsync(new T.Mesh(g, mat), { binary: true });
        return new Blob([data], { type: 'model/gltf-binary' });
    }
    finally {
        g.dispose();
        mat.dispose();
    } }
    resize();
    update({});
    return { getCamera, setCamera, setPositions, sample, update, fit, transform, remove, zoom, clearMeasurements, screenshot, glb, dispose() { dead = true; cancelAnimationFrame(frame); observer.disconnect(); controls.removeEventListener('change', onCameraChange); controls.dispose(); canvas.removeEventListener('pointerdown', pointerDown); canvas.removeEventListener('pointerup', pointerUp); canvas.removeEventListener('pointercancel', pointerCancel); canvas.removeEventListener('keydown', keyboard); canvas.removeEventListener('webglcontextlost', contextLost); canvas.removeEventListener('webglcontextrestored', contextRestored); geometry?.dispose(); smooth?.dispose(); if (edges) {
            edges.geometry.dispose();
            edges.material.dispose();
        } material.dispose(); pointsMaterial.dispose(); disposeTree(overlays); grid.geometry.dispose(); grid.material.dispose(); axes.geometry.dispose(); axes.material.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); labels.remove(); } };
}
