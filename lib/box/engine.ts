import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { defaults, faces, type Config, type Face, type View } from './config.ts';
import { paintFace, canvas, type Assets } from './artwork.ts';
import { packaging, disposeGeometry } from './geometry.ts';
const directions: Record<View, [
    number,
    number,
    number
]> = { perspective: [.75, .4, 1], isometric: [1, 1, 1], front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, .00001], bottom: [0, -1, .00001] };
export function createBoxStudio(host: HTMLElement, onError: (s: string) => void, onCamera: (position: number[], target: number[], zoom: number) => void) {
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .9;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.VSMShadowMap;
    host.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('role', 'img');
    renderer.domElement.setAttribute('aria-label', 'Live packaging preview. Camera buttons provide keyboard alternatives to dragging.');
    const scene = new T.Scene(), perspective = new T.PerspectiveCamera(35, 1, .01, 1000), ortho = new T.OrthographicCamera(-3, 3, 3, -3, .01, 1000);
    let camera: T.PerspectiveCamera | T.OrthographicCamera = perspective, controls = new OrbitControls(camera, renderer.domElement);
    const key = new T.DirectionalLight(0xffffff, 3), fill = new T.DirectionalLight(0xffffff, 1.5), rim = new T.DirectionalLight(0xffffff, 2), ambient = new T.HemisphereLight(0xffffff, 0x84808a, 1);
    scene.add(key, fill, rim, ambient);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -.00015;
    key.shadow.normalBias = .005;
    const pmrem = new T.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, .04);
    scene.environment = env.texture;
    room.dispose();
    pmrem.dispose();
    const stock = new T.MeshPhysicalMaterial(), panels = Object.fromEntries(faces.map(f => [f, new T.MeshPhysicalMaterial()])) as Record<Face, T.MeshPhysicalMaterial>;
    const bumpCanvas = canvas(128, 128), bx = bumpCanvas.getContext('2d')!, pixels = bx.createImageData(128, 128);
    let seed = 12345;
    for (let i = 0; i < pixels.data.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const v = 100 + (seed % 55);
        pixels.data.set([v, v, v, 255], i);
    }
    bx.putImageData(pixels, 0, 0);
    const bump = new T.CanvasTexture(bumpCanvas);
    bump.wrapS = bump.wrapT = T.RepeatWrapping;
    bump.repeat.set(12, 12);
    const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ opacity: .25 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const pedestal = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 64), new T.MeshStandardMaterial({ color: '#dadbd7', roughness: .8 }));
    pedestal.castShadow = pedestal.receiveShadow = true;
    scene.add(pedestal);
    let config = defaults(), assets: Assets = new Map(), model = new T.Group(), geometryKey = '', backgroundKey = '', frame = 0, visible = true, lost = false, disposed = false, busy = false;
    const artKeys: Partial<Record<Face, string>> = {}, artSources: Partial<Record<Face, HTMLCanvasElement>> = {}, reduced = matchMedia('(prefers-reduced-motion: reduce)'), clock = new T.Clock();
    scene.add(model);
    function invalidate() { if (!frame && !disposed && !lost && visible && !document.hidden && !busy)
        frame = requestAnimationFrame(tick); }
    function tick() { frame = 0; if (disposed || lost || busy || !visible || document.hidden)
        return; controls.autoRotate = config.camera.spin && !reduced.matches;
        controls.enableDamping = !reduced.matches; const moved = controls.update(Math.min(clock.getDelta(), .1)); renderer.render(scene, camera); if (moved || controls.autoRotate)
        invalidate(); }
    function bounds() { const box = new T.Box3().setFromObject(model); return { center: box.getCenter(new T.Vector3()), radius: box.getSize(new T.Vector3()).length() / 2 }; }
    function aspect() { return Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight); }
    function projection(a: number, radius: number) { if (camera instanceof T.PerspectiveCamera)
        camera.aspect = a;
    else {
        const extent = radius * 1.18;
        camera.left = -extent * Math.max(1, a);
        camera.right = -camera.left;
        camera.top = extent / Math.min(1, a);
        camera.bottom = -camera.top;
    } camera.updateProjectionMatrix(); }
    function fit(view: View = config.camera.view) { const { center, radius } = bounds(), a = aspect(), half = Math.min(T.MathUtils.degToRad(35) / 2, Math.atan(Math.tan(T.MathUtils.degToRad(35) / 2) * a)); projection(a, radius); camera.zoom = 1; camera.position.copy(new T.Vector3(...directions[view]).normalize().multiplyScalar(radius / Math.sin(half) * 1.12).add(center)); controls.target.copy(center); controls.minDistance = radius * 1.1; controls.maxDistance = radius * 18; camera.near = Math.max(.001, radius / 1000); camera.far = radius * 60; camera.updateProjectionMatrix(); controls.update(); invalidate(); }
    function orbit() { onCamera(camera.position.toArray(), controls.target.toArray(), camera.zoom); }
    function setupControls() { controls.enableDamping = true; controls.enableZoom = false; controls.enableRotate = !matchMedia('(pointer:coarse)').matches; controls.addEventListener('change', invalidate); controls.addEventListener('end', orbit); }
    setupControls();
    function update(c: Config, a: Assets, _revision = 0) {
        if (disposed)
            return;
        const previous = config;
        config = c;
        assets = a;
        if (c.camera.orthographic !== (camera instanceof T.OrthographicCamera)) {
            controls.dispose();
            camera = c.camera.orthographic ? ortho : perspective;
            controls = new OrbitControls(camera, renderer.domElement);
            setupControls();
            geometryKey = '';
        }
        const geometry = JSON.stringify([c.template, c.dimensions]), geometryChanged = geometry !== geometryKey, oldDirection = camera.position.clone().sub(controls.target).normalize(), preserveDirection = !!geometryKey && previous.template === c.template && !!previous.camera.position;
        if (geometryChanged) {
            disposeGeometry(model);
            scene.remove(model);
            model = packaging(c, panels, stock);
            scene.add(model);
            geometryKey = geometry;
            fit();
            if (preserveDirection) {
                camera.position.copy(oldDirection.multiplyScalar(camera.position.distanceTo(controls.target)).add(controls.target));
                camera.lookAt(controls.target);
            }
        }
        if (!geometryChanged && (c.camera.view !== previous.camera.view || (!c.camera.position && previous.camera.position)))
            fit(c.camera.view);
        camera.zoom = c.camera.zoom;
        camera.updateProjectionMatrix();
        if (c.camera.position && c.camera.target && JSON.stringify(c.camera.position) !== JSON.stringify(previous.camera.position)) {
            camera.position.fromArray(c.camera.position);
            controls.target.fromArray(c.camera.target);
            camera.lookAt(controls.target);
        }
        const offset = c.scene.floating ? .35 : 0;
        model.position.y = offset;
        for (const f of faces) {
            const k = JSON.stringify([c.faces[f], c.dimensions, c.quality]), source = assets.get(c.faces[f].asset || '')?.canvas;
            if (k !== artKeys[f] || artSources[f] !== source) {
                const image = paintFace(c, f, assets, c.quality === 'high' ? 2048 : 1024), map = new T.CanvasTexture(image);
                map.colorSpace = T.SRGBColorSpace;
                map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                const old = panels[f].map;
                panels[f].map = map;
                panels[f].needsUpdate = true;
                if (old) {
                    old.dispose();
                    (old.image as HTMLCanvasElement).width = 1;
                }
                artKeys[f] = k;
                artSources[f] = source;
            }
        }
        for (const m of [...Object.values(panels), stock]) {
            m.roughness = c.material.roughness;
            m.metalness = c.material.metalness;
            m.clearcoat = c.material.clearcoat;
            m.clearcoatRoughness = c.material.clearcoatRoughness;
            m.reflectivity = c.material.reflectivity;
            m.bumpMap = bump;
            m.bumpScale = c.material.texture * .002;
            m.envMapIntensity = .22;
            m.color.set(m === stock ? c.material.color : '#ffffff');
            m.needsUpdate = true;
        }
        const bg = JSON.stringify([c.scene.background, c.scene.end, c.scene.gradient, c.scene.transparent]);
        if (bg !== backgroundKey) {
            if (scene.background instanceof T.Texture)
                scene.background.dispose();
            if (c.scene.transparent)
                scene.background = null;
            else if (c.scene.gradient) {
                const cv = canvas(16, 256), x = cv.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 256);
                g.addColorStop(0, c.scene.background);
                g.addColorStop(1, c.scene.end);
                x.fillStyle = g;
                x.fillRect(0, 0, 16, 256);
                const tex = new T.CanvasTexture(cv);
                tex.colorSpace = T.SRGBColorSpace;
                scene.background = tex;
            }
            else
                scene.background = new T.Color(c.scene.background);
            backgroundKey = bg;
        }
        const { radius } = bounds(), h = c.dimensions.height / 100;
        floor.position.y = -h / 2 - .01 - (c.scene.pedestal ? radius * .35 : 0);
        floor.visible = c.scene.shadow;
        floor.material.opacity = c.scene.shadowOpacity;
        pedestal.visible = c.scene.pedestal;
        pedestal.scale.set(radius * .9, radius * .35, radius * .9);
        pedestal.position.y = -h / 2 - radius * .175;
        pedestal.material.color.set(c.scene.background);
        const angle = c.scene.direction * Math.PI / 180;
        key.position.set(Math.sin(angle) * radius * 4, radius * 5, Math.cos(angle) * radius * 4);
        fill.position.set(-radius * 4, radius * 2, radius * 3);
        rim.position.set(radius * 2, radius * 3, -radius * 4);
        key.intensity = c.scene.key * c.scene.intensity * .55;
        fill.intensity = c.scene.fill * c.scene.intensity * .3;
        rim.intensity = c.scene.rim * c.scene.intensity * .4;
        ambient.intensity = c.scene.ambient * c.scene.intensity * .3;
        key.color.set(c.scene.lightColor);
        key.shadow.radius = c.scene.softness;
        key.shadow.blurSamples = 8;
        const sc = key.shadow.camera;
        sc.left = sc.bottom = -radius * 2;
        sc.right = sc.top = radius * 2;
        sc.far = radius * 20;
        sc.updateProjectionMatrix();
        controls.autoRotateSpeed = c.camera.speed;
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, c.quality === 'high' ? 2 : 1.5));
        invalidate();
    }
    function resize() { if (disposed)
        return; const nextAspect=aspect();if(camera instanceof T.PerspectiveCamera&&geometryKey)camera.position.sub(controls.target).multiplyScalar(Math.min(1,camera.aspect)/Math.min(1,nextAspect)).add(controls.target);renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), false); projection(nextAspect, bounds().radius || 2); invalidate(); }
    function zoom(factor: number) { if (camera instanceof T.OrthographicCamera) {
        camera.zoom = T.MathUtils.clamp(camera.zoom / factor, .25, 5);
        camera.updateProjectionMatrix();
    }
    else
        camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target); controls.update(); orbit(); invalidate(); }
    function interaction(enabled: boolean) { controls.enableZoom = enabled; renderer.domElement.style.touchAction = enabled ? 'none' : 'pan-y pinch-zoom'; controls.enabled = enabled || !matchMedia('(pointer:coarse)').matches; controls.enableRotate = controls.enabled; }
    async function exportImage(options: Config['export'] = config.export, view?: View, signal?: AbortSignal, turn?: number): Promise<Blob> {
        const { width: w, height: h, format } = options, gl = renderer.getContext(), limit = Math.min(4096, renderer.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
        if (disposed || lost)
            throw Error('Restore the 3D preview before exporting.');
        if (busy)
            throw Error('An export is already running.');
        if (!Number.isInteger(w) || !Number.isInteger(h) || w < 128 || h < 128 || w > limit || h > limit || w * h > 16777216)
            throw Error(`Use whole-pixel dimensions from 128 to ${limit}, within 16 megapixels.`);
        signal?.throwIfAborted();
        busy = true;
        // A separate drawing surface preserves the live renderer and its camera throughout encoding.
        const output = canvas(w, h), ctx = output.getContext('2d')!, oldTarget = renderer.getRenderTarget(), size = renderer.getSize(new T.Vector2()), ratio = renderer.getPixelRatio(), bg = scene.background, shadow = floor.visible, ped = pedestal.visible;
        const exportCamera = camera.clone(), temporary: {
            face: Face;
            original: T.Texture | null;
            map: T.CanvasTexture;
        }[] = [];
        try {
            const { center, radius } = bounds(), a = w / h, dir = turn !== undefined ? new T.Vector3(Math.sin(turn), .35, Math.cos(turn)).normalize() : view ? new T.Vector3(...directions[view]) : camera.position.clone().sub(controls.target).normalize(), pad = 1 + options.padding / 100;
            if (exportCamera instanceof T.PerspectiveCamera) {
                exportCamera.aspect = a;
                const half = Math.min(T.MathUtils.degToRad(exportCamera.fov) / 2, Math.atan(Math.tan(T.MathUtils.degToRad(exportCamera.fov) / 2) * a));
                exportCamera.position.copy(dir.multiplyScalar(radius / Math.sin(half) * pad).add(center));
            }
            else {
                const extent = radius * pad;
                exportCamera.left = -extent * Math.max(1, a);
                exportCamera.right = -exportCamera.left;
                exportCamera.top = extent / Math.min(1, a);
                exportCamera.bottom = -exportCamera.top;
                exportCamera.position.copy(dir.multiplyScalar(radius * 5).add(center));
                exportCamera.zoom = 1;
            }
            exportCamera.lookAt(center);
            exportCamera.updateProjectionMatrix();
            scene.background = options.transparent && format !== 'jpeg' ? null : config.scene.gradient && options.background === config.scene.background ? bg : new T.Color(options.background);
            floor.visible = options.shadow;
            pedestal.visible = config.scene.pedestal && !options.transparent;
            if (Math.max(w, h) > 1024 && config.quality !== 'high')
                for (const face of faces) {
                    const image = paintFace(config, face, assets, Math.min(2048, Math.max(w, h))), map = new T.CanvasTexture(image);
                    map.colorSpace = T.SRGBColorSpace;
                    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
                    temporary.push({ face, original: panels[face].map, map });
                    panels[face].map = map;
                }
            renderer.setRenderTarget(null);
            renderer.setPixelRatio(1);
            renderer.setSize(w, h, false);
            renderer.render(scene, exportCamera);
            if (gl.getError() !== gl.NO_ERROR)
                throw Error('Graphics memory could not render this size. Try a smaller export.');
            ctx.drawImage(renderer.domElement, 0, 0);
        }
        finally {
            for (const t of temporary) {
                panels[t.face].map = t.original;
                t.map.dispose();
                (t.map.image as HTMLCanvasElement).width = 1;
            }
            renderer.setRenderTarget(oldTarget);
            renderer.setPixelRatio(ratio);
            renderer.setSize(size.x, size.y, false);
            scene.background = bg;
            floor.visible = shadow;
            pedestal.visible = ped;
            busy = false;
            invalidate();
        }
        try {
            signal?.throwIfAborted();
            const blob = await new Promise<Blob>((resolve, reject) => output.toBlob(b => b ? resolve(b) : reject(Error('Image encoding failed.')), 'image/' + format, options.quality));
            signal?.throwIfAborted();
            if (blob.type !== 'image/' + format)
                throw Error('This browser cannot encode ' + format + '. Choose PNG.');
            return blob;
        }
        finally {
            output.width = output.height = 1;
        }
    }
    async function exportGLB() { if (lost || disposed || busy)
        throw Error('Preview is unavailable or busy.'); busy = true; try {
        const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'), clone = model.clone();
        clone.position.set(0, 0, 0);
        clone.scale.setScalar(.1);
        clone.updateMatrixWorld(true);
        const result = await new GLTFExporter().parseAsync(clone, { binary: true, onlyVisible: true });
        if (!(result instanceof ArrayBuffer))
            throw Error('GLB encoding failed.');
        return new Blob([result], { type: 'model/gltf-binary' });
    }
    finally {
        busy = false;
        invalidate();
    } }
    const observer = new ResizeObserver(resize), intersection = new IntersectionObserver(e => { visible = e[0].isIntersecting; invalidate(); }), visibility = () => invalidate(), contextLost = (e: Event) => { e.preventDefault(); lost = true; onError('The graphics context was interrupted. Your artwork and settings are safe. Reload the preview to continue.'); }, restored = () => { lost = false; onError(''); invalidate(); };
    observer.observe(host);
    intersection.observe(host);
    document.addEventListener('visibilitychange', visibility);
    reduced.addEventListener('change', visibility);
    renderer.domElement.addEventListener('webglcontextlost', contextLost);
    renderer.domElement.addEventListener('webglcontextrestored', restored);
    resize();
    interaction(false);
    return { update, fit: (view?: View) => { fit(view); if (view === undefined)
            orbit(); }, zoom, interaction, exportImage, exportGLB, stats: () => ({ ...renderer.info.memory, render: renderer.info.render.calls }), dispose() { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); intersection.disconnect(); document.removeEventListener('visibilitychange', visibility); reduced.removeEventListener('change', visibility); controls.dispose(); disposeGeometry(model); for (const m of [...Object.values(panels), stock]) {
            if (m.map) {
                (m.map.image as HTMLCanvasElement).width = 1;
                m.map.dispose();
            }
            m.dispose();
        } floor.geometry.dispose(); floor.material.dispose(); pedestal.geometry.dispose(); pedestal.material.dispose(); bump.dispose(); bumpCanvas.width = 1; env.dispose(); if (scene.background instanceof T.Texture)
            scene.background.dispose(); key.shadow.map?.dispose(); key.shadow.mapPass?.dispose(); renderer.domElement.removeEventListener('webglcontextlost', contextLost); renderer.domElement.removeEventListener('webglcontextrestored', restored); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); } };
}
export type BoxEngine = ReturnType<typeof createBoxStudio>;
