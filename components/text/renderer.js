import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { lights } from '../../lib/text/presets.ts';
import { validateImageOptions } from '../../lib/text/config.ts';
export function createRenderer(host, onFailure) {
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('role', 'img');
    renderer.domElement.setAttribute('aria-label', '3D typography preview. Use named camera views and zoom buttons for keyboard navigation.');
    const scene = new T.Scene(), perspective = new T.PerspectiveCamera(35, 1, .1, 100000), orthographic = new T.OrthographicCamera(-100, 100, 100, -100, .1, 100000);
    let camera = perspective, controls;
    const group = new T.Group(), materials = [new T.MeshStandardMaterial(), new T.MeshStandardMaterial()], mesh = new T.Mesh(new T.BufferGeometry(), materials);
    mesh.castShadow = true;
    group.add(mesh);
    scene.add(group);
    const ambient = new T.HemisphereLight(0xffffff, 0x57617c, 1), key = new T.DirectionalLight(0xffffff, 3), fill = new T.DirectionalLight(0xb8caff, 1.4), rim = new T.DirectionalLight(0xffffff, 2);
    key.position.set(180, 220, 250);
    fill.position.set(-250, 60, 180);
    rim.position.set(80, 120, -220);
    scene.add(ambient, key, fill, rim);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -.0001;
    const pmrem = new T.PMREMGenerator(renderer), room = new RoomEnvironment(), environment = pmrem.fromScene(room, .04, .1, 100, {size:128});
    scene.environment = environment.texture;
    room.dispose();
    pmrem.dispose();
    const ground = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ color: 0x121827, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    let grid = new T.GridHelper(500, 20, 0x8792a8, 0x8792a8);
    grid.material.transparent = true;
    grid.material.opacity = .2;
    scene.add(grid);
    let disposed = false, frame = 0, visible = true, capturing = false, config = null, interaction = false, userCamera = false, bounds = null, orthoSpan = 150, lastProjection = 'perspective', lastView = '', lastPose = '', first = true;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function installControls() { controls?.dispose(); controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = false; controls.minDistance = 1; controls.maxDistance = 20000; controls.addEventListener('start', () => { userCamera = true; }); controls.addEventListener('change', invalidate); controls.enabled = interaction; renderer.domElement.style.touchAction = interaction ? 'none' : 'pan-y'; }
    installControls();
    function draw() { frame = 0; if (disposed || capturing || !visible || document.hidden)
        return; if (config?.spin && !reduced.matches) {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 1.2;
        controls.update();
        controls.autoRotate = false;
        if (!frame)
            frame = requestAnimationFrame(draw);
    } renderer.render(scene, camera); }
    function invalidate() { if (!disposed && !frame && visible && !document.hidden)
        frame = requestAnimationFrame(draw); }
    const observation = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; if (visible)
        invalidate();
    else {
        cancelAnimationFrame(frame);
        frame = 0;
    } });
    observation.observe(host);
    const visibility = () => { if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
    }
    else
        invalidate(); };
    document.addEventListener('visibilitychange', visibility);
    reduced.addEventListener('change', invalidate);
    function resize() { if (disposed || capturing)
        return; const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight), size = renderer.getSize(new T.Vector2()); if (size.x !== width || size.y !== height) renderer.setSize(width, height, false); const aspect = width / height; perspective.aspect = aspect; perspective.updateProjectionMatrix(); orthographic.left = -orthoSpan * aspect / 2; orthographic.right = orthoSpan *aspect / 2; orthographic.top = orthoSpan / 2; orthographic.bottom = -orthoSpan / 2; orthographic.updateProjectionMatrix(); invalidate(); }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    function fitted(targetCamera, aspect, direction) {
        if (!bounds)
            return;
        const center = bounds.getCenter(new T.Vector3()), size = bounds.getSize(new T.Vector3()), sphere = bounds.getBoundingSphere(new T.Sphere()), vector = direction ? new T.Vector3(...({ front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, 0], iso: [.28, .18, 1] }[direction] || [.28, .18, 1])) : camera.position.clone().sub(controls.target).normalize();
        if (direction)
            targetCamera.up.set(0, direction === 'top' ? 0 : 1, direction === 'top' ? -1 : 0);
        else
            targetCamera.up.copy(camera.up);
        // Project all box corners onto camera axes; fit the requested aspect without
        // changing the text or inheriting the live viewport's aspect ratio.
        vector.normalize();
        const right = new T.Vector3().crossVectors(targetCamera.up, vector).normalize(), up = new T.Vector3().crossVectors(vector, right).normalize();
        let extentX = 0, extentY = 0, extentZ = 0;
        for (const x of [bounds.min.x, bounds.max.x])
            for (const y of [bounds.min.y, bounds.max.y])
                for (const z of [bounds.min.z, bounds.max.z]) {
                    const point = new T.Vector3(x, y, z).sub(center);
                    extentX = Math.max(extentX, Math.abs(point.dot(right)));
                    extentY = Math.max(extentY, Math.abs(point.dot(up)));
                    extentZ = Math.max(extentZ, Math.abs(point.dot(vector)));
                }
        const halfHeight = Math.max(extentY, extentX / aspect, .5) * 1.2;
        if (targetCamera.isPerspectiveCamera) {
            const distance = halfHeight / Math.tan(T.MathUtils.degToRad(targetCamera.fov / 2)) + extentZ;
            targetCamera.aspect = aspect;
            targetCamera.position.copy(center).addScaledVector(vector, distance);
            targetCamera.near = Math.max(.01, distance / 10000);
            targetCamera.far = distance + Math.max(sphere.radius * 10, 1000);
        }
        else {
            const span = halfHeight * 2;
            targetCamera.left = -span * aspect / 2;
            targetCamera.right = span * aspect / 2;
            targetCamera.top = span / 2;
            targetCamera.bottom = -span / 2;
            targetCamera.position.copy(center).addScaledVector(vector, Math.max(size.length() * 2, 100));
            targetCamera.near = .01;
            targetCamera.far = Math.max(1000, size.length() * 10);
            targetCamera.zoom = 1;
            if (targetCamera === orthographic)
                orthoSpan = span;
        }
        targetCamera.lookAt(center);
        targetCamera.updateProjectionMatrix();
        targetCamera.updateMatrixWorld();
        return center;
    }
    function fit(view = config?.view || 'iso') { if (!bounds)
        return; const center = fitted(camera, Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight), view); controls.target.copy(center); controls.update(); userCamera = false; invalidate(); }
    function appearance(c, options = {}) {
        config = c;
        interaction = options.interaction ?? interaction;
        controls.enabled = interaction;
        renderer.domElement.style.touchAction = interaction ? 'none' : 'pan-y';
        const color = lights.find(l => l.id === c.lighting) || lights[0];
        key.color.set(color.keyColor);
        fill.color.set(color.fillColor);
        rim.color.set(color.rimColor);
        ambient.intensity = c.ambient;
        key.intensity = c.key;
        fill.intensity = c.fill;
        rim.intensity = c.rim;
        scene.environmentIntensity = c.environment;
        scene.background = c.transparent ? null : new T.Color(c.background);
        ground.visible = c.ground && !c.transparent;
        ground.material.color.set(c.background);
        grid.visible = c.grid;
        renderer.shadowMap.enabled = c.shadows;
        key.shadow.needsUpdate = true;
        materials[0].color.set(c.front);
        materials[1].color.set(c.side);
        for (const material of materials) {
            material.metalness = c.metalness;
            material.roughness = c.roughness;
            material.emissive.set(c.emissive);
            material.emissiveIntensity = c.emissiveIntensity;
            material.wireframe = !!options.wire;
        }
        const pose = [c.rotationX, c.rotationY, c.rotationZ].join();
        group.rotation.set(...[c.rotationX, c.rotationY, c.rotationZ].map(T.MathUtils.degToRad));
        group.updateMatrixWorld(true);
        if (bounds && pose !== lastPose) {
            bounds = new T.Box3().setFromObject(group);
            placeGround();
            lastPose = pose;
        }
        if (c.projection !== lastProjection) {
            const target = controls.target.clone(), position = camera.position.clone(), up = camera.up.clone();
            camera = c.projection === 'orthographic' ? orthographic : perspective;
            camera.position.copy(position);
            camera.up.copy(up);
            installControls();
            controls.target.copy(target);
            lastProjection = c.projection;
            resize();
            fit(c.view);
        }
        if (c.view !== lastView) {
            lastView = c.view;
            fit(c.view);
        }
        const ratio = Math.min(devicePixelRatio || 1, c.quality === 'performance' ? 1 : c.quality === 'high' ? 2 : 1.5);
        if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
        resize();
        invalidate();
    }
    function placeGround() { if (!bounds)
        return; const size = bounds.getSize(new T.Vector3()), side = Math.max(size.x, size.y, size.z, 10) * 5; ground.scale.set(side, side, 1); ground.position.set(0, bounds.min.y - .2, 0); scene.remove(grid); grid.geometry.dispose(); grid.material.dispose(); grid = new T.GridHelper(side, 30, 0x8792a8, 0x8792a8); grid.position.y = bounds.min.y - .1; grid.material.transparent = true; grid.material.opacity = .18; grid.visible = !!config?.grid; scene.add(grid); const radius = Math.max(size.length(), 50); Object.assign(key.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: .1, far: radius * 10 + 1000 }); key.shadow.camera.updateProjectionMatrix(); }
    function setMesh(data) { const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.BufferAttribute(data.positions, 3)); geometry.setAttribute('normal', new T.BufferAttribute(data.normals, 3)); geometry.setIndex(new T.BufferAttribute(data.indices, 1)); for (const group of data.groups)
        geometry.addGroup(group.start, group.count, group.materialIndex); mesh.geometry.dispose(); mesh.geometry = geometry; if (data.empty) {
        bounds = null;
        invalidate();
        return;
    } bounds = new T.Box3().setFromObject(group); placeGround(); if (first || !userCamera) {
        fit();
        first = false;
    } invalidate(); }
    function cameraState() { return { position: camera.position.toArray(), target: controls.target.toArray(), up: camera.up.toArray(), zoom: camera.zoom }; }
    function restoreCamera(state) { if (!state)
        return; camera.position.fromArray(state.position); camera.up.fromArray(state.up); camera.zoom = state.zoom; controls.target.fromArray(state.target); camera.lookAt(controls.target); camera.updateProjectionMatrix(); controls.update(); userCamera = true; invalidate(); }
    async function imageExport(input) {
        const exportConfig = config;
        if (!bounds)
            throw Error('Enter supported text before exporting.');
        const max = Math.min(renderer.capabilities.maxTextureSize, renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE)), options = validateImageOptions(input, max, navigator.deviceMemory || 8), oldSize = renderer.getSize(new T.Vector2()), oldRatio = renderer.getPixelRatio(), background = scene.background, groundVisible = ground.visible, gridVisible = grid.visible, exportCamera = camera.clone();
        capturing = true;
        cancelAnimationFrame(frame);
        frame = 0;
        try {
            const aspect = options.width / options.height;
            if (options.framing === 'fit')
                fitted(exportCamera, aspect);
            else if (exportCamera.isPerspectiveCamera) {
                exportCamera.aspect = aspect;
                exportCamera.updateProjectionMatrix();
            }
            else {
                const span = exportCamera.top - exportCamera.bottom;
                exportCamera.left = -span * aspect / 2;
                exportCamera.right = span * aspect / 2;
                exportCamera.updateProjectionMatrix();
            }
            scene.background = options.transparent ? null : new T.Color(options.background);
            ground.visible = config.ground && !options.transparent;
            grid.visible = false;
            renderer.setPixelRatio(1);
            renderer.setSize(options.width, options.height, false);
            renderer.render(scene, exportCamera);
            const mime = options.format === 'jpg' ? 'image/jpeg' : `image/${options.format}`, blob = await new Promise((resolve, reject) => renderer.domElement.toBlob(b => b ? resolve(b) : reject(Error('Image encoding failed. Try a smaller resolution.')), mime, options.quality));
            if (blob.type !== mime)
                throw Error('This browser does not support that image encoder. Choose PNG or JPEG.');
            return blob;
        }
        finally {
            if (!disposed) {
            scene.background = background;
            ground.visible = groundVisible;
            grid.visible = gridVisible;
            renderer.setSize(oldSize.x, oldSize.y, false);
            renderer.setPixelRatio(oldRatio);
            capturing = false;
            if (config !== exportConfig) appearance(config, {interaction, wire: materials[0].wireframe});
            resize();
            invalidate();
            }
        }
    }
    function lost(event) { event.preventDefault(); onFailure('The graphics context was lost. Projects and STL generation remain available. Reload the preview to restore image exports.'); }
    renderer.domElement.addEventListener('webglcontextlost', lost);
    return { setMesh, appearance, fit, cameraState, restoreCamera, imageExport, zoom(factor) { if (camera.isOrthographicCamera) {
            camera.zoom = Math.max(.05, Math.min(40, camera.zoom / factor));
            camera.updateProjectionMatrix();
        }
        else
            camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target); controls.update(); userCamera = true; invalidate(); }, stats() { return { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs.length }; }, dispose() { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); observation.disconnect(); document.removeEventListener('visibilitychange', visibility); reduced.removeEventListener('change', invalidate); renderer.domElement.removeEventListener('webglcontextlost', lost); controls.dispose(); mesh.geometry.dispose(); materials.forEach(m => m.dispose()); ground.geometry.dispose(); ground.material.dispose(); grid.geometry.dispose(); grid.material.dispose(); key.shadow.map?.dispose(); environment.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); } };
}
