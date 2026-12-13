'use client';
import { useEffect, useRef, useState } from 'react';
import { defaults, templates, materials, materialNames, scenes, faces, placement, faceSize, displayDimension, resizeDimension, templateConfig, exampleConfig, examples, History, type Config, type Face, type Unit, type Placement, type View } from '../../lib/box/config.ts';
import { readAsset, sampleAsset, type Assets } from '../../lib/box/artwork.ts';
import { snapshot, saveProject, listProjects, getProject, deleteProject, clearProjects, portable, importProject, restore } from '../../lib/box/projects.ts';
import type { BoxEngine } from '../../lib/box/engine.ts';
import { track, trackDownload } from '../../lib/analytics.mjs';
import { Field, Range, Numeric, Check, Panel, Dialog, TemplateThumb, FaceCanvas } from './Fields.tsx';
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
const message = (e: unknown) => e instanceof Error ? e.message : 'Something went wrong. Please try again.';
function event(name: string, detail?: string) { try {
    track(name, { tool: 'box-mockup-generator', detail });
}
catch { /* Analytics must never interrupt editing. */ } }
function download(blob: Blob, name: string) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; try {
    trackDownload(a.download);
}
catch { } a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000); }
export default function BoxStudio({autoStart=false,initialExample=0}:{autoStart?:boolean;initialExample?:number}) {
    const [c, setC] = useState<Config>(defaults), latest = useRef(c), assets = useRef<Assets>(new Map()), history = useRef(new History<Config>()), [counts, setCounts] = useState([0, 0]), [revision, setRevision] = useState(0), [face, setFace] = useState<Face>('front'), [targets, setTargets] = useState<Face[]>(['back']), [search, setSearch] = useState(''), [category, setCategory] = useState('All'), [tab, setTab] = useState('artwork');
    const host = useRef<HTMLDivElement>(null), root = useRef<HTMLElement>(null), engine = useRef<BoxEngine | null>(null), [ready, setReady] = useState(false), [starting, setStarting] = useState(false), [error, setError] = useState(''), [status, setStatus] = useState('Your artwork stays on this device.'), [busy, setBusy] = useState(false), [progress, setProgress] = useState(0), abort = useRef<AbortController | null>(null), alive = useRef(true), epoch = useRef(0), uploads = useRef<Partial<Record<Face, number>>>({}), dirty = useRef(false), [autosave, setAutosave] = useState(true), [recovery, setRecovery] = useState(false), [expanded, setExpanded] = useState(false), [interaction, setInteraction] = useState(false);
    const [customSize, setCustomSize] = useState(false), [dialog, setDialog] = useState<'export' | 'projects' | null>(null), [projects, setProjects] = useState<{
        id: string;
        name: string;
        updated: number;
    }[]>([]), projectId = useRef(''), [angles, setAngles] = useState<View[]>(['front', 'back', 'left', 'perspective', 'isometric']), [animation, setAnimation] = useState({ format: 'gif' as 'gif' | 'webm', fps: 12, duration: 4, size: 384, direction: 1 }), [webm, setWebm] = useState(false);
    useEffect(() => setTargets(previous => previous.filter(target => target !== face)), [face]);
    const art = c.faces[face], selected = templates.find(t => t.id === c.template)!;
    function prune() { const used = new Set<string>(); for (const state of [latest.current, ...history.current.past, ...history.current.future])
        for (const f of faces) {
            const id = state.faces[f].asset;
            if (id)
                used.add(id);
        } for (const [id, a] of assets.current)
        if (!used.has(id)) {
            a.canvas.width = a.canvas.height = 1;
            assets.current.delete(id);
        } }
    function commit(next: Config, key = '', record = true) { if (record)
        history.current.push(latest.current, key); latest.current = next; setC(next); dirty.current = true; setCounts([history.current.past.length, history.current.future.length]); prune(); }
    function change(p: Partial<Config>, key = '') { commit({ ...latest.current, ...p }, key); }
    function faceChange(p: Partial<Placement>, key = 'artwork') { const now = latest.current; change({ faces: { ...now.faces, [face]: { ...now.faces[face], ...p } } }, key); }
    function undo(redo = false) { epoch.current++; const next = redo ? history.current.redo(latest.current) : history.current.undo(latest.current); if (next)
        commit(next, '', false); }
    async function start() { if (starting)
        return; setStarting(true); setError(''); try {
        const m = await import('../../lib/box/engine.ts');
        if (!alive.current || !host.current)
            return;
        engine.current?.dispose();
        engine.current = null;
        engine.current = m.createBoxStudio(host.current, setError, (position, target, zoom) => { const now = latest.current; const next = { ...now, camera: { ...now.camera, position, target, zoom } }; latest.current = next; dirty.current = true; setC(next); });
        engine.current.update(latest.current, assets.current, revision);
        setReady(true);
        event('box_mockup_editor_opened');
    }
    catch (e) {
        setError('3D preview unavailable. Enable WebGL in your browser, or try another browser. You can still edit artwork and save a portable project. ' + message(e));
        setReady(false);
    }
    finally {
        setStarting(false);
    } }
    useEffect(() => {
        alive.current = true;
        projectId.current = crypto.randomUUID();
        const token = epoch.current;
        Promise.all([sampleAsset(initialExample), sampleAsset(initialExample, 'back')]).then(list => { if (!alive.current || epoch.current !== token || dirty.current) {
            list.forEach(a => { a.canvas.width = 1; });
            return;
        } for (const a of list)
            assets.current.set(a.id, a); const next = exampleConfig(initialExample); next.faces.front.asset = list[0].id; next.faces.back.asset = list[1].id; latest.current = next; setC(next); setRevision(v => v + 1); }).catch(e => setStatus(message(e)));
        getProject('autosave').then(p => { if (p && alive.current)
            setRecovery(true); }).catch(() => { if (alive.current) {
            setAutosave(false);
            setStatus('Browser storage is unavailable. Use Download project for a portable backup.');
        } });
        setWebm(typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function' && ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].some(t => MediaRecorder.isTypeSupported(t)));
        if(autoStart)void start();
        return () => { alive.current = false; epoch.current++; abort.current?.abort(); engine.current?.dispose(); engine.current = null; for (const a of assets.current.values())
            a.canvas.width = 1; };
    }, []);
    useEffect(() => { engine.current?.update(c, assets.current, revision); }, [c, revision, ready]);
    useEffect(() => { engine.current?.interaction(interaction); }, [interaction,c.camera.orthographic,ready]);
    useEffect(() => {
        if(!expanded)return;
        const previousOverflow=document.body.style.overflow,opener=document.activeElement as HTMLElement|null;
        document.body.style.overflow='hidden';
        function workspaceKeys(event:KeyboardEvent){
            const workspace=root.current;if(!workspace||workspace.querySelector('dialog[open]'))return;
            if(event.key==='Escape'){event.preventDefault();setExpanded(false);return;}
            if(event.key!=='Tab')return;
            const controls=Array.from(workspace.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex="0"]')).filter(node=>node.getClientRects().length>0);
            const first=controls[0],last=controls[controls.length-1];
            if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
            else if(!event.shiftKey&&(document.activeElement===last||!workspace.contains(document.activeElement))){event.preventDefault();first?.focus();}
        }
        document.addEventListener('keydown',workspaceKeys);
        return()=>{document.body.style.overflow=previousOverflow;document.removeEventListener('keydown',workspaceKeys);opener?.focus();};
    },[expanded]);
    useEffect(() => { if (!autosave || !dirty.current || recovery)
        return; const timer = setTimeout(() => { void (async () => { try {
        await saveProject(snapshot('autosave', latest.current, assets.current));
    }
    catch (e) {
        setStatus(message(e));
        setAutosave(false);
    } })(); }, 1800); return () => clearTimeout(timer); }, [c, revision, autosave, recovery]);
    useEffect(() => { function keys(e: KeyboardEvent) { const el = e.target as HTMLElement; if (el.closest('input,textarea,select,[contenteditable],dialog'))
        return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo(e.shiftKey);
    } } window.addEventListener('keydown', keys); return () => window.removeEventListener('keydown', keys); });
    useEffect(() => { function warn(e: BeforeUnloadEvent) { if (dirty.current) {
        e.preventDefault();
        e.returnValue = '';
    } } window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, []);
    async function load(file: File | undefined) { if (!file)
        return; const target = face, token = (uploads.current[target] || 0) + 1, version = epoch.current; uploads.current[target] = token; setStatus('Processing artwork locally…'); try {
        const a = await readAsset(file);
        if (!alive.current || token !== uploads.current[target] || version !== epoch.current) {
            a.canvas.width = 1;
            return;
        }
        const currentBytes = [...assets.current.values()].reduce((n, a) => n + a.canvas.width * a.canvas.height * 4, 0);
        if (currentBytes + a.canvas.width * a.canvas.height * 4 > 160 * 1024 * 1024) {
            a.canvas.width = 1;
            throw Error('Artwork history has reached its memory limit. Save a project and reopen it to clear history, or upload a smaller image.');
        }
        assets.current.set(a.id, a);
        const now = latest.current;
        commit({ ...now, faces: { ...now.faces, [target]: { ...now.faces[target], asset: a.id } } });
        setRevision(v => v + 1);
        setStatus(`${title(target)} artwork loaded: ${a.width} × ${a.height}.`);
        event('box_mockup_artwork_uploaded');
    }
    catch (e) {
        if (token === uploads.current[target] && version === epoch.current)
            setStatus(message(e));
    } }
    async function example(index: number) { if (dirty.current && !window.confirm('Replace this design with an example? Undo can restore it.'))
        return; epoch.current++; const token = epoch.current; try {
        const list = await Promise.all([sampleAsset(index), sampleAsset(index, 'back')]);
        if (token !== epoch.current)
            return;
        list.forEach(a => assets.current.set(a.id, a));
        const next = exampleConfig(index);
        next.faces.front.asset = list[0].id;
        next.faces.back.asset = list[1].id;
        commit(next);
        setRevision(v => v + 1);
        setStatus('Original example loaded. Customize any face.');
        event('box_mockup_example_loaded');
    }
    catch (e) {
        setStatus(message(e));
    } }
    useEffect(() => { const handler = (e: Event) => { const index = (e as CustomEvent<number>).detail; if (Number.isInteger(index) && index >= 0 && index < examples.length) {
        void example(index);
        root.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    } }; window.addEventListener('box-example', handler); return () => window.removeEventListener('box-example', handler); });
    async function save() { try {
        await saveProject(snapshot(projectId.current, latest.current, assets.current));
        dirty.current = false;
        setStatus('Project saved in this browser. Download a portable backup for safekeeping.');
        event('box_mockup_project_saved');
    }
    catch (e) {
        setStatus(message(e));
    } }
    async function projectList() { try {
        setProjects(await listProjects());
        setDialog('projects');
    }
    catch (e) {
        setStatus(message(e));
    } }
    async function openProject(id: string) { if (dirty.current && !window.confirm('Open this saved project and replace the current design?'))
        return; epoch.current++; const token = epoch.current; try {
        const p = await getProject(id);
        if (!p)
            throw Error('This project is no longer available.');
        const loaded = await restore(p);
        if (token !== epoch.current)
            return;
        replaceProject(loaded.config, loaded.assets, id === 'autosave' ? crypto.randomUUID() : id);
        setRecovery(false);
        setDialog(null);
        setStatus('Project restored with embedded artwork.');
    }
    catch (e) {
        setStatus(message(e));
    } }
    function replaceProject(config: Config, nextAssets: Assets, id = crypto.randomUUID()) { history.current.clear(); for (const a of assets.current.values())
        a.canvas.width = 1; assets.current = nextAssets; projectId.current = id; latest.current = config; setC(config); setCounts([0, 0]); dirty.current = false; setRevision(v => v + 1); }
    async function importFile(file: File | undefined) { if (!file)
        return; if (dirty.current && !window.confirm('Replace this design with the imported project?'))
        return; epoch.current++; const token = epoch.current; setStatus('Reading portable project locally…'); try {
        const p = await importProject(file);
        if (token !== epoch.current)
            return;
        replaceProject(p.config, p.assets);
        setDialog(null);
        setRecovery(false);
        setStatus('Portable project imported. All artwork is stored locally.');
    }
    catch (e) {
        setStatus(message(e));
    } }
    async function portableDownload() { try {
        download(await portable(snapshot(projectId.current, latest.current, assets.current)), (c.name.replace(/[^a-z0-9-]/gi, '-').slice(0, 60) || 'packaging') + '.threemelo.json');
        dirty.current = false;
        setStatus('Portable project downloaded with its artwork.');
    }
    catch (e) {
        setStatus(message(e));
    } }
    async function runExport(kind: 'image' | 'glb' | 'zip' | 'animation') {
        if (!engine.current || busy)
            return;
        setBusy(true);
        setProgress(0);
        const controller = new AbortController();
        abort.current = controller;
        event('box_mockup_export_started', kind);
        setStatus('Preparing ' + kind + ' export…');
        try {
            const name = c.export.filename.replace(/[^a-z0-9_-]/gi, '-').slice(0, 80) || 'threemelo-box';
            let blob: Blob, ext: string;
            if (kind === 'glb') {
                blob = await engine.current.exportGLB();
                ext = 'glb';
            }
            else if (kind === 'zip') {
                if (!angles.length)
                    throw Error('Select at least one camera angle.');
                const { zipImages } = await import('../../lib/mug/zip.ts'), files = [];
                for (let i = 0; i < angles.length; i++) {
                    controller.signal.throwIfAborted();
                    files.push({ name: angles[i] + '.' + (c.export.format === 'jpeg' ? 'jpg' : c.export.format), blob: await engine.current.exportImage(c.export, angles[i], controller.signal) });
                    setProgress((i + 1) / angles.length);
                    await new Promise(r => setTimeout(r, 0));
                }
                blob = await zipImages(files);
                ext = 'zip';
            }
            else if (kind === 'animation') {
                const { turntable } = await import('../../lib/box/animation.ts');
                blob = await turntable(engine.current, c, animation, controller.signal, setProgress);
                ext = animation.format;
            }
            else {
                blob = await engine.current.exportImage(c.export, undefined, controller.signal);
                ext = c.export.format === 'jpeg' ? 'jpg' : c.export.format;
            }
            controller.signal.throwIfAborted();
            download(blob, name + '.' + ext);
            setProgress(1);
            setStatus(ext.toUpperCase() + ' exported.');
            event('box_mockup_export_completed', ext);
        }
        catch (e) {
            setStatus(controller.signal.aborted ? 'Export cancelled. Your design is unchanged.' : message(e));
            event('box_mockup_export_failed', controller.signal.aborted ? 'cancelled' : 'encoding');
        }
        finally {
            setBusy(false);
            abort.current = null;
        }
    }
    const sceneChange = (p: Partial<Config['scene']>, key = 'scene') => change({ scene: { ...latest.current.scene, ...p } }, key), materialChange = (p: Partial<Config['material']>, key = 'material') => change({ material: { ...latest.current.material, ...p } }, key), exportChange = (p: Partial<Config['export']>) => change({ export: { ...latest.current.export, ...p } }, 'export');
    function setView(view: View) { change({ camera: { ...c.camera, view, zoom: 1, position: null, target: null } }); engine.current?.fit(view); }
    return <section ref={root} id="box-studio" className={'bx-studio' + (expanded ? ' bx-expanded' : '')} aria-label="Packaging mockup studio">
  <div className="bx-top"><div className="bx-project-name"><span className="bx-mark" aria-hidden="true">◈</span><Field label="Project name"><input value={c.name} maxLength={80} onChange={e => change({ name: e.target.value }, 'name')}/></Field></div><div className="bx-actions"><button disabled={!counts[0] || busy} onClick={() => undo()} title="Ctrl/Command Z">Undo</button><button disabled={!counts[1] || busy} onClick={() => undo(true)}>Redo</button><button onClick={save}>Save</button><button onClick={projectList}>Projects</button><button onClick={() => { if (window.confirm('Start a new project? Download a portable backup first if you need this design.')) {
        epoch.current++;
        replaceProject(defaults(), new Map());
        setRecovery(false);
        setStatus('New project created.');
    } }}>New</button><button onClick={() => { if (window.confirm('Reset the design? Undo can restore it.')) {
        epoch.current++;
        commit(defaults());
    } }}>Reset</button><button className="bx-primary" onClick={() => setDialog('export')}>Export</button></div></div>
  {recovery && <div className="bx-recovery"><span>An autosaved session is available.</span><button onClick={() => openProject('autosave')}>Restore session</button><button onClick={() => setRecovery(false)}>Keep current design</button></div>}
  <nav className="bx-mobile-tabs" aria-label="Editing panels"><button aria-pressed={tab === 'settings'} onClick={() => setTab('settings')}>Packaging & scene</button><button aria-pressed={tab === 'artwork'} onClick={() => setTab('artwork')}>Artwork</button></nav>
  <div className="bx-layout"><aside className={'bx-settings' + (tab === 'settings' ? ' bx-active' : '')} aria-label="Packaging settings"><Panel title="Templates" open><Field label="Search templates"><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Cosmetic, coffee, gift…"/></Field><Field label="Template category"><select value={category} onChange={e => setCategory(e.target.value)}>{['All', ...new Set(templates.map(t => t.category))].map(v => <option key={v}>{v}</option>)}</select></Field><div className="bx-templates">{templates.filter(t => (category === 'All' || t.category === category) && (t.name + ' ' + t.category).toLowerCase().includes(search.toLowerCase())).map(t => <button key={t.id} aria-pressed={c.template === t.id} onClick={() => { commit(templateConfig(c, t.id)); event('box_mockup_template_selected', t.id); }}><TemplateThumb template={t}/><span>{t.name}</span><small>{t.geometry === 'carton' ? 'Carton proportions' : title(t.geometry) + ' structure'}</small></button>)}</div><p className="bx-note">Closed presentation models. Carton presets share geometry; rigid, mailer, sleeve and drawer models add separate components.</p></Panel>
   <Panel title="Dimensions" open><Field label="Dimension units"><select value={c.unit} onChange={e => change({ unit: e.target.value as Unit })}><option value="mm">Millimeters</option><option value="cm">Centimeters</option><option value="in">Inches</option></select></Field>{(['width', 'height', 'depth'] as const).map(k => <Numeric key={k} label={`${title(k)} (${c.unit})`} value={displayDimension(c.dimensions[k], c.unit)} min={displayDimension(10, c.unit)} max={displayDimension(1000, c.unit)} step={.1} onChange={v => { try {
        change({ dimensions: resizeDimension(c.dimensions, k, v, c.unit, c.locked), camera: { ...c.camera, position: null, target: null } });
    }
    catch (e) {
        setStatus(message(e));
    } }}/>)}<Check label="Lock proportions" value={c.locked} onChange={locked => change({ locked })}/><button onClick={() => change({ dimensions: { ...selected.dimensions } })}>Reset dimensions</button></Panel>
   <Panel title="Materials"><Field label="Material finish"><select value={c.finish} onChange={e => { const finish = e.target.value, m = materials[finish]; change({ finish, material: { ...m }, faces: Object.fromEntries(faces.map(f => [f, { ...c.faces[f], color: m.color }])) as Config['faces'] }); }}>{Object.entries(materialNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Field><Field label="Stock base color"><input type="color" value={c.material.color} onChange={e => { const color = e.target.value; change({ material: { ...c.material, color }, faces: Object.fromEntries(faces.map(f => [f, { ...c.faces[f], color }])) as Config['faces'] }, 'stock-color'); }}/></Field>{(['roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'texture', 'reflectivity'] as const).map(k => <Range key={k} label={{ roughness: 'Roughness', metalness: 'Metalness', clearcoat: 'Clearcoat', clearcoatRoughness: 'Coat roughness', texture: 'Paper texture', reflectivity: 'Reflectivity' }[k]} value={c.material[k]} min={0} max={1} onChange={v => materialChange({ [k]: v }, k)}/>)}<p className="bx-note">Finishes apply to the whole package. Selective foil and embossing are not simulated.</p></Panel>
   <Panel title="Scene & lighting"><Field label="Studio scene"><select value={c.scene.preset} onChange={e => change({ scene: { ...scenes[e.target.value].settings }, export: { ...c.export, background: scenes[e.target.value].settings.background, transparent: scenes[e.target.value].settings.transparent } })}>{Object.entries(scenes).map(([id, s]) => <option value={id} key={id}>{s.name}</option>)}</select></Field><Field label="Scene background"><input type="color" value={c.scene.background} onChange={e => { sceneChange({ background: e.target.value }); }}/></Field>{c.scene.gradient && <Field label="Gradient end color"><input type="color" value={c.scene.end} onChange={e => sceneChange({ end: e.target.value })}/></Field>}<Check label="Transparent scene" value={c.scene.transparent} onChange={transparent => sceneChange({ transparent })}/><Check label="Ground shadow" value={c.scene.shadow} onChange={shadow => sceneChange({ shadow })}/>{(['intensity', 'key', 'fill', 'rim', 'ambient'] as const).map(k => <Range key={k} label={{ intensity: 'Overall lighting', key: 'Key light', fill: 'Fill light', rim: 'Rim light', ambient: 'Ambient light' }[k]} value={c.scene[k]} min={0} max={8} step={.1} onChange={v => sceneChange({ [k]: v }, k)}/>)}<Range label="Light direction" value={c.scene.direction} min={-180} max={180} step={1} onChange={direction => sceneChange({ direction }, 'direction')}/><Field label="Light color"><input type="color" value={c.scene.lightColor} onChange={e => sceneChange({ lightColor: e.target.value })}/></Field><Range label="Shadow opacity" value={c.scene.shadowOpacity} min={0} max={1} onChange={shadowOpacity => sceneChange({ shadowOpacity }, 'shadow')}/><Range label="Shadow softness" value={c.scene.softness} min={0} max={10} onChange={softness => sceneChange({ softness }, 'softness')}/></Panel>
   <Panel title="Camera & quality"><Check label="Orthographic camera" value={c.camera.orthographic} onChange={orthographic => change({ camera: { ...c.camera, orthographic, zoom: 1, position: null, target: null } })}/><Check label="Auto rotate" value={c.camera.spin} onChange={spin => change({ camera: { ...c.camera, spin } })}/><Range label="Rotation speed" value={c.camera.speed} min={-5} max={5} step={.1} onChange={speed => change({ camera: { ...c.camera, speed } }, 'speed')}/><Field label="Preview quality"><select value={c.quality} onChange={e => change({ quality: e.target.value as Config['quality'] })}><option value="standard">Standard · lighter memory use</option><option value="high">High · sharper artwork</option></select></Field><p className="bx-note">Automatic rotation respects reduced motion. Rendering pauses while idle, offscreen, or in a hidden tab.</p></Panel></aside>
   <div className="bx-preview"><div className="bx-viewbar"><span>LIVE PACKAGING STUDIO</span><div><button disabled={!ready} onClick={() => engine.current?.fit()}>Fit model</button><button onClick={() => setExpanded(v => !v)}>{expanded ? 'Exit expanded view' : 'Expand'}</button></div></div><div className={'bx-stage' + (c.scene.transparent ? ' bx-checker' : '')}><div ref={host} className="bx-canvas"/>{!ready && !error && <div className="bx-poster"><img src="/box/examples/0.webp" alt="Original Still skincare packaging rendered in ThreeMelo" width="720" height="720"/><div><button className="bx-primary" disabled={starting} onClick={start}>{starting ? 'Starting renderer…' : 'Start 3D preview'}</button><p>Free · private · no watermark</p></div></div>}{error && <div className="bx-fallback" role="alert"><p>{error}</p><button onClick={start}>Reload preview</button><button onClick={portableDownload}>Download project</button></div>}</div>
   <div className="bx-camera" aria-label="Camera views">{(['perspective', 'isometric', ...faces] as View[]).map(v => <button key={v} disabled={!ready || busy} aria-pressed={c.camera.view === v && !c.camera.position} onClick={() => setView(v)}>{title(v)}</button>)}<button disabled={!ready} onClick={() => engine.current?.zoom(.85)}>Zoom in</button><button disabled={!ready} onClick={() => engine.current?.zoom(1.18)}>Zoom out</button><button disabled={!ready} onClick={() => setView('perspective')}>Reset camera</button></div><div className="bx-preview-foot"><p>{Object.values(c.dimensions).map(v => displayDimension(v, c.unit)).join(' × ')} {c.unit} · {selected.name}</p><Check label="Enable touch orbit & scroll zoom" value={interaction} onChange={v => { setInteraction(v); engine.current?.interaction(v); }}/><p className="bx-note">Drag to orbit · Right-drag to pan · Camera buttons work with keyboard and touch.</p></div><details className="bx-model-summary"><summary>Current model settings</summary><p>{selected.name}, {selected.geometry} structure. Width {c.dimensions.width} mm, height {c.dimensions.height} mm, depth {c.dimensions.depth} mm. {materialNames[c.finish]}. {scenes[c.scene.preset]?.name || 'Custom scene'}. Artwork on {faces.filter(f => c.faces[f].asset).join(', ') || 'no faces'}.</p></details></div>
   <aside className={'bx-artwork' + (tab === 'artwork' ? ' bx-active' : '')} aria-label="Face artwork editor"><div className="bx-art-head"><span className="bx-eyebrow">ARTWORK</span><h2>Make every side yours.</h2><p className="bx-note">Six surfaces. One coherent design.</p></div><div className="bx-faces">{faces.map(f => <button aria-pressed={face === f} key={f} onClick={() => setFace(f)}><span className="bx-face-thumb" style={{ background: c.faces[f].color }}>{c.faces[f].asset && assets.current.get(c.faces[f].asset!) ? <img src={assets.current.get(c.faces[f].asset!)!.thumbnail} alt=""/> : <span aria-hidden="true">◇</span>}</span>{title(f)}</button>)}</div><div className="bx-art-body"><div className="bx-upload" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void load(e.dataTransfer.files[0]); }}><Field label={`${art.asset ? 'Replace' : 'Upload'} ${face} artwork`}><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }}/></Field><small>Drop PNG, JPEG, WebP or plain SVG here. Up to 20 MB; SVG up to 1 MB.</small></div><div className="bx-face-editor"><FaceCanvas config={c} face={face} assets={assets.current} revision={revision} onChange={p => faceChange(p, 'drag-' + face)}/></div><p className="bx-note">Drag artwork to reposition. Face ratio {Number((faceSize(face, c.dimensions)[0] / faceSize(face, c.dimensions)[1]).toFixed(3))}:1.</p><Field label="Artwork fit"><select value={art.fit} onChange={e => faceChange({ fit: e.target.value as Placement['fit'] }, '')}><option value="contain">Contain · show the full image</option><option value="cover">Cover · fill and crop</option><option value="stretch">Stretch · fill without cropping</option></select></Field><Field label="Face background"><input type="color" value={art.color} onChange={e => faceChange({ color: e.target.value }, 'face-color')}/></Field>{([['x', 'Horizontal position', -100, 100, 1], ['y', 'Vertical position', -100, 100, 1], ['scale', 'Artwork scale', .1, 4, .01], ['rotation', 'Artwork rotation', -180, 180, 1], ['opacity', 'Artwork opacity', 0, 1, .01]] as const).map(([k, label, min, max, step]) => <Range key={k} label={label} value={art[k]} min={min} max={max} step={step} onChange={v => faceChange({ [k]: v }, k + face)}/>)}<div className="bx-two"><Check label="Flip horizontal" value={art.flipX} onChange={flipX => faceChange({ flipX }, '')}/><Check label="Flip vertical" value={art.flipY} onChange={flipY => faceChange({ flipY }, '')}/></div><div className="bx-actions"><button onClick={() => faceChange({ ...placement(), asset: art.asset, color: art.color }, '')}>Reset placement</button><button disabled={!art.asset} onClick={() => { uploads.current[face] = (uploads.current[face] || 0) + 1; faceChange({ asset: null }, ''); }}>Remove artwork</button><button onClick={() => { uploads.current[face] = (uploads.current[face] || 0) + 1; faceChange(placement(), ''); }}>Reset face</button></div><Panel title="Copy & reset artwork"><p className="bx-note">Copy this face’s image, color and placement.</p>{faces.filter(f => f !== face).map(f => <Check key={f} label={`Copy to ${f}`} value={targets.includes(f)} onChange={checked => setTargets(v => checked ? [...v, f] : v.filter(t => t !== f))}/>)}<div className="bx-actions"><button disabled={!targets.length} onClick={() => { epoch.current++; change({ faces: Object.fromEntries(faces.map(f => [f, targets.includes(f) ? { ...art } : c.faces[f]])) as Config['faces'] }); }}>Apply to selected faces</button><button onClick={() => { epoch.current++; change({ faces: Object.fromEntries(faces.map(f => [f, { ...art }])) as Config['faces'] }); }}>Apply to all faces</button><button onClick={() => { if (window.confirm('Remove artwork and reset all six faces? Undo can restore them.')) {
        epoch.current++;
        change({ faces: defaults().faces });
    } }}>Reset all artwork</button></div></Panel><Panel title="Unfolded face guide"><div className="bx-net">{(['top', 'left', 'front', 'right', 'back', 'bottom'] as Face[]).map(f => <button key={f} className={'bx-net-' + f} onClick={() => setFace(f)}><FaceCanvas config={c} face={f} assets={assets.current} revision={revision}/><span>{title(f)}</span></button>)}</div><p className="bx-note">A face placement guide, not a manufacturing dieline. The top and bottom edges connect to the front panel.</p></Panel></div></aside></div>
  <div className="bx-bottom"><p className="bx-status" role="status">{status}</p><button className="bx-primary" onClick={() => setDialog('export')}>Export mockup</button></div>
  {dialog === 'projects' && <Dialog title="Your local projects" onClose={() => setDialog(null)}><p>Projects stay in this browser. Browser storage can be cleared; download a portable file as your backup.</p><Check label="Autosave interrupted sessions" value={autosave} onChange={setAutosave}/><div className="bx-actions"><button onClick={save}>Save current project</button><button onClick={portableDownload}>Download project</button></div><Field label="Import portable project"><input type="file" accept=".json,application/json" onChange={e => { void importFile(e.target.files?.[0]); e.target.value = ''; }}/></Field><ul className="bx-projects">{projects.map(p => <li key={p.id}><strong>{p.name || 'Untitled packaging'}</strong><small>{p.id === 'autosave' ? 'Autosaved session' : new Date(p.updated).toLocaleString()}</small><div className="bx-actions"><button onClick={() => openProject(p.id)}>Open {p.name}</button><button onClick={async () => { try {
        const original = await getProject(p.id);
        if (original) {
            const duplicate = { ...original, id: crypto.randomUUID(), updated: Date.now(), config: { ...original.config, name: (original.config.name + ' copy').slice(0, 80) } };
            await saveProject(duplicate);
            setProjects(await listProjects());
        }
    }
    catch (e) {
        setStatus(message(e));
    } }}>Duplicate</button><button onClick={async () => { const name = window.prompt('Rename project', p.name); if (name !== null) {
        try {
            const original = await getProject(p.id);
            if (original) {
                await saveProject({ ...original, updated: Date.now(), config: { ...original.config, name: name.slice(0, 80) } });
                setProjects(await listProjects());
            }
        }
        catch (e) {
            setStatus(message(e));
        }
    } }}>Rename</button><button onClick={async () => { if (window.confirm('Delete this local project?')) {
        try {
            await deleteProject(p.id);
            setProjects(await listProjects());
        }
        catch (e) {
            setStatus(message(e));
        }
    } }}>Delete</button></div></li>)}</ul><button onClick={async () => { if (window.confirm('Clear all locally saved packaging projects, including autosave? Portable files will remain on your device.')) {
        try {
            await clearProjects();
            setProjects([]);
            setRecovery(false);
            setAutosave(false);
            setStatus('Local project data cleared. Autosave is off.');
        }
        catch (e) {
            setStatus(message(e));
        }
    } }}>Clear local project data</button><p role="status">{status}</p></Dialog>}
  {dialog === 'export' && <Dialog title="Export your packaging" onClose={() => { abort.current?.abort(); setDialog(null); }}><p>Local rendering. No account, upload or watermark. Image exports fit the whole package to the selected angle.</p><fieldset disabled={busy}><Field label="Image format"><select value={c.export.format} onChange={e => exportChange({ format: e.target.value as Config['export']['format'] })}><option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WebP</option></select></Field><Field label="Export size preset"><select value={customSize ? 'custom' : `${c.export.width}x${c.export.height}`} onChange={e => { if (e.target.value === 'custom') {
        setCustomSize(true);
        return;
    } setCustomSize(false); const [width, height] = e.target.value.split('x').map(Number); exportChange({ width, height }); }}>{[[1024, 1024], [1080, 1080], [1080, 1350], [1080, 1920], [1200, 628], [1920, 1080], [2048, 2048], [3840, 2160]].map(([w, h]) => <option key={w + 'x' + h} value={w + 'x' + h}>{w} × {h}</option>)}<option value="custom">Custom</option></select></Field><div className="bx-two"><Numeric label="Export width (px)" value={c.export.width} min={128} max={4096} onChange={width => { setCustomSize(true); if (Number.isInteger(width) && width >= 128 && width <= 4096)
        exportChange({ width });
    else
        setStatus('Use whole pixels from 128 to 4096.'); }}/><Numeric label="Export height (px)" value={c.export.height} min={128} max={4096} onChange={height => { setCustomSize(true); if (Number.isInteger(height) && height >= 128 && height <= 4096)
        exportChange({ height });
    else
        setStatus('Use whole pixels from 128 to 4096.'); }}/></div>{c.export.format !== 'png' && <Range label="Image quality" min={.1} max={1} value={c.export.quality} onChange={quality => exportChange({ quality })}/>}<Check label="Transparent image background" value={c.export.transparent && c.export.format !== 'jpeg'} onChange={transparent => exportChange({ transparent })}/>{c.export.format === 'jpeg' && <p className="bx-note">JPEG uses the export background color because it cannot store transparency.</p>}<Check label="Include ground shadow" value={c.export.shadow} onChange={shadow => exportChange({ shadow })}/><Field label="Export background color"><input type="color" value={c.export.background} onChange={e => exportChange({ background: e.target.value })}/></Field><Range label="Output padding (%)" min={0} max={40} step={1} value={c.export.padding} onChange={padding => exportChange({ padding })}/><Field label="Export filename"><input value={c.export.filename} maxLength={80} onChange={e => exportChange({ filename: e.target.value })}/></Field><div className="bx-actions"><button className="bx-primary" disabled={!ready || !!error} onClick={() => runExport('image')}>Download {c.export.format.toUpperCase()}</button><button disabled={!ready || !!error} onClick={() => runExport('glb')}>Download GLB</button></div><p className="bx-note">GLB contains only the package with embedded artwork, in meters. Inspect it in the <a href="/glb-viewer/">GLB Viewer</a>.</p><Panel title="Multiple camera angles"><div className="bx-two">{(['front', 'back', 'left', 'right', 'perspective', 'isometric'] as View[]).map(v => <Check key={v} label={`Export ${v}`} value={angles.includes(v)} onChange={checked => setAngles(a => checked ? [...a, v] : a.filter(x => x !== v))}/>)}</div><button disabled={!ready || !angles.length || !!error} onClick={() => runExport('zip')}>Download angles ZIP</button></Panel><Panel title="Turntable animation"><Field label="Animation format"><select value={animation.format} onChange={e => setAnimation(a => ({ ...a, format: e.target.value as 'gif' | 'webm', size: e.target.value === 'gif' ? Math.min(384, a.size) : a.size }))}><option value="gif">GIF · 256 colors</option>{webm && <option value="webm">WebM video</option>}</select></Field>{!webm && <p className="bx-note">This browser does not support WebM recording. GIF is available.</p>}<Field label="Animation size"><select value={animation.size} onChange={e => setAnimation(a => ({ ...a, size: +e.target.value }))}>{[256, 384, ...(animation.format === 'webm' ? [512, 720] : [])].map(s => <option key={s} value={s}>{s} × {s}</option>)}</select></Field><Field label="Frames per second"><select value={animation.fps} onChange={e => setAnimation(a => ({ ...a, fps: +e.target.value }))}>{[8, 12].map(fps => <option key={fps}>{fps}</option>)}</select></Field><Field label="Duration (seconds)"><select value={animation.duration} onChange={e => setAnimation(a => ({ ...a, duration: +e.target.value }))}>{[2, 4, 6].map(s => <option key={s}>{s}</option>)}</select></Field><Field label="Rotation direction"><select value={animation.direction} onChange={e => setAnimation(a => ({ ...a, direction: +e.target.value }))}><option value={1}>Clockwise</option><option value={-1}>Counterclockwise</option></select></Field><p className="bx-note">One full turn. Animation uses the export background color; GIF is limited to 384 pixels and 72 frames. WebM records in real time.</p><button disabled={!ready || !!error} onClick={() => runExport('animation')}>Download animation</button></Panel></fieldset>{busy && <><progress value={progress} max={1} aria-label="Export progress"/><button onClick={() => abort.current?.abort()}>Cancel export</button></>}<p className="bx-status" role="status">{status}</p></Dialog>}
 </section>;
}
