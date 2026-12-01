'use client';
import { useEffect, useRef, useState } from 'react';
import { identity, unitFactor, unitLabels, distance, validateTransform, MAX_BYTES, TOPOLOGY_LIMIT } from '../../lib/stl/geometry.ts';
import type { Transform, Vec3, Unit, Metrics, Measurement, WorkerRequest, WorkerResponse } from '../../lib/stl/types.ts';
import { track, trackDownload } from '../../lib/analytics.mjs';
type Engine = ReturnType<typeof import('./engine.js')['createViewer']>;
type Options = {
    color: string;
    background: string;
    mode: string;
    material: string;
    shading: string;
    grid: boolean;
    axes: boolean;
    transparent: boolean;
    opacity: number;
    measure: boolean;
    snap: boolean;
    dimensions: boolean;
    projection: string;
    clip: boolean;
    clipAxis: string;
    clipPosition: number;
    clipInvert: boolean;
    overhang: boolean;
    threshold: number;
    source: Unit;
    display: Unit;
};
const initial: Options = { color: '#a78bfa', background: '#111827', mode: 'solid', material: 'matte', shading: 'flat', grid: true, axes: true, transparent: false, opacity: 1, measure: false, snap: false, dimensions: false, projection: 'perspective', clip: false, clipAxis: 'y', clipPosition: 50, clipInvert: false, overhang: false, threshold: 45, source: 'unitless', display: 'unitless' };
const fmt = (n: number) => Math.abs(n) > 0 && (Math.abs(n) < .0001 || Math.abs(n) > 1e9) ? n.toExponential(4) : Number(n.toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 6 });
const event = (name: string, detail?: string) => track('stl_viewer_' + name, { tool: 'stl-viewer', ...(detail ? { detail } : {}) });
export default function Viewer() {
    const host = useRef<HTMLDivElement>(null), workspace = useRef<HTMLElement>(null), input = useRef<HTMLInputElement>(null), engine = useRef<Engine | null>(null), positions = useRef<Float32Array | null>(null), worker = useRef<Worker | null>(null), rejectTask = useRef<((e: Error) => void) | null>(null), sequence = useRef(0);
    const [initialized, setInitialized] = useState(false), [graphics, setGraphics] = useState(false), [opts, setOpts] = useState(initial), [metrics, setMetrics] = useState<Metrics | null>(null), [file, setFile] = useState<{
        name: string;
        bytes: number | null;
        encoding: string;
    } | null>(null), [status, setStatus] = useState('Preparing graphics…'), [error, setError] = useState(''), [busy, setBusy] = useState(false), [drag, setDrag] = useState(false), [measurements, setMeasurements] = useState<Measurement[]>([]), [draft, setDraft] = useState<Transform>(identity), [transform, setTransform] = useState<Transform>(identity), [uniform, setUniform] = useState(1), [format, setFormat] = useState('stl'), [filename, setFilename] = useState('model'), [includeOverlays, setIncludeOverlays] = useState(true);
    const mounted=useRef(false),graphicsTask=useRef<Promise<Engine|null>|null>(null);
    useEffect(()=>{mounted.current=true;setInitialized(true);setStatus('Choose an STL file or explore a sample.');return()=>{mounted.current=false;sequence.current++;worker.current?.terminate();rejectTask.current?.(new Error('Cancelled'));engine.current?.dispose();engine.current=null;};},[]);
    function ensureGraphics():Promise<Engine|null>{
        if(engine.current)return Promise.resolve(engine.current);
        if(graphicsTask.current)return graphicsTask.current;
        graphicsTask.current=import('./engine.js').then(({createViewer})=>{
            if(!mounted.current||!host.current)return null;
            const viewer=createViewer(host.current,{measurements:(m:Measurement[],completed=false)=>{setMeasurements(m);if(completed)event('measurement_completed');},status:setStatus});
            engine.current=viewer;viewer.update(opts);setGraphics(true);return viewer;
        }).catch(()=>{if(mounted.current)setError('WebGL is unavailable. File analysis and STL/OBJ exports still work. Enable hardware acceleration or try a WebGL-capable browser for the 3D preview.');return null;}).finally(()=>{graphicsTask.current=null;});
        return graphicsTask.current;
    }
    useEffect(() => { engine.current?.update(opts); }, [opts]);
    useEffect(() => { const click = (e: MouseEvent) => { const a = (e.target as Element)?.closest?.('.sv-content a[href^="/"]'); if (a)
        event('related_tool_clicked'); }; document.addEventListener('click', click); return () => document.removeEventListener('click', click); }, []);
    function option<K extends keyof Options>(k: K, v: Options[K]) { setOpts(o => ({ ...o, [k]: v })); if (k === 'clip' && v)
        event('cross_section_enabled'); }
    function cancel() { sequence.current++; worker.current?.terminate(); worker.current = null; rejectTask.current?.(new Error('Cancelled')); rejectTask.current = null; setBusy(false); setStatus('Operation cancelled. Current model retained.'); }
    function task(request: WorkerRequest, transfer: Transferable[] = []): Promise<WorkerResponse> { worker.current?.terminate(); return new Promise((resolve, reject) => { const w = new Worker(new URL('./worker.ts', import.meta.url)); worker.current = w; rejectTask.current = reject; const finish = () => { w.terminate(); if (worker.current === w) {
        worker.current = null;
        rejectTask.current = null;
    } }; w.onmessage = (e: MessageEvent<WorkerResponse>) => { const m = e.data; if (m.kind === 'progress') {
        setStatus(m.message);
        return;
    } finish(); if (m.kind === 'error')
        reject(Error(m.message));
    else
        resolve(m); }; w.onerror = () => { finish(); reject(Error('Background processing failed. Try a smaller STL file or reload this page.')); }; w.postMessage(request, transfer); }); }
    function install(p: Float32Array, m: Metrics, info: {
        name: string;
        bytes: number | null;
        encoding: string;
    }, normals?: Float32Array) { positions.current = p; engine.current?.setPositions(p, normals, m); setMetrics(m); setFile(info); setFilename(info.name.replace(/\.stl$/i, '')); setDraft(identity()); setTransform(identity()); setUniform(1); setMeasurements([]); setOpts(o => ({ ...o, measure: false, clip: false, overhang: false, source: 'unitless', display: 'unitless' })); }
    async function load(f?: File) { if (!f)
        return; cancel(); const id = ++sequence.current; setError(''); if (!/\.stl$/i.test(f.name)) {
        setError('Choose a file with the .stl extension.');
        event('load_error', 'extension');
        return;
    } if (!f.size || f.size > MAX_BYTES) {
        setError(f.size ? 'Maximum file size is 50 MiB.' : 'This file is empty.');
        event('load_error', 'size');
        return;
    } setBusy(true); setStatus('Reading file locally…'); try {
        const buffer = await f.arrayBuffer();
        if (id !== sequence.current)
            return;
        const [result] = await Promise.all([task({ kind: 'load', buffer }, [buffer]),ensureGraphics()]);
        if (id !== sequence.current)
            return;
        if (result.kind === 'loaded') {
            install(result.parsed.positions, result.metrics, { name: f.name, bytes: f.size, encoding: result.parsed.encoding }, result.normals);
            setStatus('Model loaded locally. Choose source units to use physical measurements.');
            event('file_loaded', result.parsed.encoding.toLowerCase());
        }
    }
    catch (e) {
        if (id === sequence.current) {
            setError((e as Error).message);
            setStatus('Could not load this file. Previous model retained.');
            event('load_error', 'invalid');
        }
    }
    finally {
        if (id === sequence.current)
            setBusy(false);
    } }
    async function sample(kind: string) { cancel(); const id = ++sequence.current; setBusy(true); setError(''); try {
        setStatus('Preparing 3D sample...');const viewer=await ensureGraphics();if(!viewer||id!==sequence.current)return;const p = viewer.sample(kind), copy = p.slice();
        const result = await task({ kind: 'analyze', positions: copy, transform: identity(), topology: true }, [copy.buffer]);
        if (id === sequence.current && result.kind === 'analyzed') {
            install(p, result.metrics, { name: kind === 'cube' ? 'Sample cube' : 'Sample knot', bytes: null, encoding: 'Sample' });
            setStatus('Original sample geometry loaded. Cube side length is 10 native units.');
            event('sample_loaded', kind);
        }
    }
    catch (e) {
        if (id === sequence.current)
            setError((e as Error).message);
    }
    finally {
        if (id === sequence.current)
            setBusy(false);
    } }
    async function apply(t: Transform) { if (!positions.current)
        return; try {
        validateTransform(t);
    }
    catch (e) {
        setError((e as Error).message);
        return;
    } const id = ++sequence.current; setBusy(true); setError(''); try {
        const p = positions.current.slice(), result = await task({ kind: 'analyze', positions: p, transform: t, topology: true }, [p.buffer]);
        if (id === sequence.current && result.kind === 'analyzed') {
            engine.current?.transform(t, result.metrics);
            engine.current?.fit();
            setTransform(t);
            setDraft(t);
            setUniform(1);
            setMetrics(result.metrics);
            setStatus('Geometry and measurements updated. Model exports include this transform.');
            event('mesh_analysis_completed');
        }
    }
    catch (e) {
        if (id === sequence.current)
            setError((e as Error).message);
    }
    finally {
        if (id === sequence.current)
            setBusy(false);
    } }
    function move(kind: string) { if (!metrics)
        return; const t = { ...transform, translation: [...transform.translation] as Vec3 }; if (kind === 'center')
        t.translation = t.translation.map((v, i) => v - (metrics.min[i] + metrics.max[i]) / 2) as Vec3;
    else
        t.translation[1] -= metrics.min[1]; void apply(t); }
    function remove(reset = false) { cancel(); positions.current = null; engine.current?.remove(); setFile(null); setMetrics(null); setMeasurements([]); setTransform(identity()); setDraft(identity()); setUniform(1); setError(''); setStatus('Choose an STL file or explore a sample.'); if (reset) {
        setOpts(initial);
        setFilename('model');
        setFormat('stl');
        setIncludeOverlays(true);
    } }
    const factor = unitFactor(opts.source, opts.display), unit = opts.source === 'unitless' ? 'units' : opts.display;
    const measureText = (m: Measurement) => `${fmt(distance(m.a, m.b, transform) * factor)} ${unit}`;
    function save(blob: Blob, extension: string) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = (filename.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 100) || 'model') + '.' + extension; trackDownload(a.download); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    async function download(kind = format) { if (!file || !positions.current)
        return; const id = ++sequence.current; setBusy(true); setError(''); setStatus('Preparing local download…'); try {
        let blob: Blob;
        if (kind === 'report') {
            blob = new Blob([JSON.stringify({ application: 'ThreeMelo STL Viewer', file, sourceUnits: opts.source, displayUnits: unit, transform, dimensions: metrics?.dimensions.map(x => x * factor), surfaceArea: metrics ? metrics.area * factor ** 2 : null, estimatedVolume: metrics?.volume == null ? null : metrics.volume * factor ** 3, triangles: metrics?.triangles, diagnostics: metrics?.diagnostics, degenerateTriangles: metrics?.degenerate, measurements: measurements.map(m => ({ id: m.id, distance: distance(m.a, m.b, transform) * factor, unit })), limitations: [metrics?.volumeReason, 'World-axis-aligned dimensions. STL coordinates have no inherent units.', 'No self-intersection, wall thickness, cavity or printability guarantee.', 'Clipping, overhang colors, wireframe and annotations do not modify exported geometry.'] }, null, 2)], { type: 'application/json' });
        }
        else if (kind === 'png') {
            if (!engine.current)
                throw Error('A working WebGL preview is required for screenshots.');
            blob = await engine.current.screenshot(includeOverlays) as Blob;
        }
        else if (kind === 'glb') {
            if (!engine.current)
                throw Error('A working WebGL preview is required for GLB export.');
            blob = await engine.current.glb(opts.source);
        }
        else {
            const p = positions.current.slice(), result = await task({ kind: 'export', positions: p, transform, format: kind as 'stl' | 'ascii' | 'obj' }, [p.buffer]);
            if (result.kind !== 'exported')
                throw Error('Export failed.');
            blob = result.blob;
        }
        if (id !== sequence.current)
            return;
        save(blob, kind === 'report' ? 'json' : kind === 'ascii' ? 'stl' : kind);
        setStatus('Download prepared locally.');
        event(kind === 'png' ? 'screenshot_downloaded' : 'export_completed', kind);
    }
    catch (e) {
        if (id === sequence.current)
            setError((e as Error).message);
    }
    finally {
        if (id === sequence.current)
            setBusy(false);
    } }
    const disabled = !file || busy;
    const checkbox = (label: string, key: keyof Options, disable = false) => <label className="sv-check"><input type="checkbox" checked={Boolean(opts[key])} disabled={disable} onChange={e => option(key, e.target.checked)}/>{label}</label>;
    const select = (label: string, key: keyof Options, values: string[]) => <label className="sv-field">{label}<select aria-label={label} value={String(opts[key])} onChange={e => option(key, e.target.value)}>{values.map(v => <option key={v} value={v}>{v[0].toUpperCase() + v.slice(1)}</option>)}</select></label>;
    const numeric = (name: string, value: number, onChange: (n: number) => void, min?: number, max?: number) => <label className="sv-field" key={name}>{name}<input type="number" value={Number.isNaN(value) ? '' : value} step="any" min={min} max={max} onChange={e => onChange(e.target.valueAsNumber)}/></label>;
    const unitSelect = (label: string, key: 'source' | 'display') => <label className="sv-field">{label}<select aria-label={label} value={opts[key]} disabled={key === 'display' && opts.source === 'unitless'} onChange={e => { const v = e.target.value as Unit; setOpts(o => key === 'source' ? { ...o, source: v, display: v === 'unitless' ? 'unitless' : o.display === 'unitless' ? v : o.display } : { ...o, display: v }); }}>{Object.entries(unitLabels).filter(([v]) => key === 'source' || opts.source === 'unitless' || v !== 'unitless').map(([value, text]) => <option value={value} key={value}>{text}</option>)}</select></label>;
    return <section className={'sv-studio' + (drag ? ' sv-drag' : '')} ref={workspace} aria-label="STL inspection workspace" onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node))
        setDrag(false); }} onDrop={e => { e.preventDefault(); setDrag(false); void load(e.dataTransfer.files[0]); }}>
  <header className="sv-top"><div><span className="sv-eyebrow">THREEMELO / MESH INSPECTOR</span><h2>Your model. Every detail.</h2></div><div className="sv-actions"><button className="sv-primary" disabled={!initialized} onClick={() => input.current?.click()}>Open STL file</button><button disabled={!file || busy} onClick={() => { const section = document.getElementById("sv-export") as HTMLDetailsElement | null; if (section) {
        section.open = true;
        section.scrollIntoView({ block: "center" });
        section.querySelector<HTMLButtonElement>(".sv-primary")?.focus();
    } }}>Export</button><button disabled={!file && !busy} onClick={() => remove(true)}>Reset workspace</button></div></header>
  <input ref={input} type="file" accept=".stl" hidden aria-label="Upload STL file" onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }}/>
  <div className="sv-layout">
   <div className="sv-main"><div className="sv-toolbar"><div className="sv-actions"><button disabled={!graphics || !file} onClick={() => engine.current?.fit()}>Fit view</button><button aria-label="Zoom in" disabled={!graphics || !file} onClick={() => engine.current?.zoom(1.25)}>+</button><button aria-label="Zoom out" disabled={!graphics || !file} onClick={() => engine.current?.zoom(.8)}>−</button></div><div className="sv-actions"><label className="sv-sr" htmlFor="sv-projection">Camera projection</label><select id="sv-projection" value={opts.projection} onChange={e => option('projection', e.target.value)}><option value="perspective">Perspective</option><option value="orthographic">Orthographic</option></select><button onClick={async () => { try {
        if (document.fullscreenElement)
            await document.exitFullscreen();
        else if (workspace.current?.requestFullscreen)
            await workspace.current.requestFullscreen();
        else
            throw Error();
    }
    catch {
        setError('Fullscreen is unavailable in this browser.');
    } }}>Fullscreen</button></div></div>
    <div className="sv-stage"><div className={'sv-viewport' + (opts.transparent ? ' sv-checker' : '')} ref={host}/>{!file && <div className="sv-empty"><span className="sv-empty-icon" aria-hidden="true">◇</span><h3>Take a closer look.</h3><p>Drop an STL file to inspect its shape,<br />dimensions and mesh structure.</p><button className="sv-primary" disabled={!initialized} onClick={() => input.current?.click()}>Browse STL files</button><p className="sv-note">Binary & ASCII · Up to 50 MiB<br />Your model stays on your device.</p></div>}{busy && <div className="sv-progress"><span role="status">{status}</span><button onClick={cancel}>Cancel operation</button></div>}</div>
    <nav className="sv-orientation" aria-label="Model orientation">{['Front', 'Back', 'Left', 'Right', 'Top', 'Bottom', 'Isometric'].map(view => <button key={view} disabled={!file || !graphics} onClick={() => engine.current?.fit(view)}>{view}</button>)}</nav><p className="sv-gesture">Drag to orbit · Pinch/scroll to zoom · Right-drag or two fingers to pan</p>
    <div className="sv-measure"><div className="sv-actions"><button disabled={disabled || !graphics} aria-pressed={opts.measure} onClick={() => option('measure', !opts.measure)}>{opts.measure ? 'Stop measuring' : 'Measure two points'}</button>{checkbox('Snap to face vertices', 'snap')}<button disabled={!measurements.length} onClick={() => engine.current?.clearMeasurements()}>Clear measurements</button></div><p className="sv-note">Straight-line distance, not surface distance. {opts.measure ? 'Select two points on the mesh.' : 'Measurements follow the model when transformed.'}</p>{measurements.length > 0 && <ol className="sv-measurements">{measurements.map(m => <li key={m.id}><span>#{m.id} <strong>{measureText(m)}</strong></span><div className="sv-actions"><button aria-label={`Copy measurement ${m.id}`} onClick={async () => { try {
        await navigator.clipboard.writeText(measureText(m));
        setStatus('Measurement copied.');
    }
    catch {
        setError('Clipboard unavailable. Select and copy the measurement text.');
    } }}>Copy</button><button aria-label={`Delete measurement ${m.id}`} onClick={() => engine.current?.clearMeasurements(m.id)}>Delete</button></div></li>)}</ol>}</div>
   </div>
   <aside className="sv-controls" aria-label="Model controls"><details open><summary>File & samples</summary><div className="sv-section"><p className="sv-filename">{file?.name || 'No model loaded'}</p><p className="sv-note">{file ? `${file.encoding} · ${file.bytes === null ? 'Original sample' : fmt(file.bytes / 1024) + ' KiB'}` : 'Binary or ASCII · Up to 50 MiB · 1 million triangles'}</p><div className="sv-actions"><button disabled={!initialized || busy} onClick={() => sample('cube')}>Sample cube</button><button disabled={!initialized || busy} onClick={() => sample('knot')}>Sample knot</button></div><button disabled={disabled} onClick={() => remove()}>Remove model</button></div></details>
   <details open><summary>Display</summary><div className="sv-section">{select('Display mode', 'mode', ['solid', 'wireframe', 'edges', 'points'])}{metrics && metrics.triangles > 50000 && opts.mode === 'edges' && <p className="sv-note">Edge overlay is limited to 50,000 triangles. Use wireframe for this model.</p>}{select('Material', 'material', ['matte', 'glossy', 'metallic'])}{select('Shading', 'shading', ['flat', 'smooth'])}{metrics && metrics.triangles > TOPOLOGY_LIMIT && opts.shading === 'smooth' && <p className="sv-note">Smooth shading is limited to 100,000 triangles; this mesh uses flat shading.</p>}<div className="sv-pair">{(['color', 'background'] as const).map(k => <label className="sv-field" key={k}>{k === 'color' ? 'Model color' : 'Background'}<input type="color" value={opts[k]} onChange={e => option(k, e.target.value)}/></label>)}</div><label className="sv-field">Opacity · {Math.round(opts.opacity * 100)}%<input type="range" min="0.1" max="1" step="0.05" value={opts.opacity} onChange={e => option('opacity', Number(e.target.value))}/></label>{checkbox('Show grid', 'grid')}{checkbox('Show coordinate axes', 'axes')}{checkbox('Transparent background', 'transparent')}{checkbox('Bounding box & dimensions', 'dimensions')}</div></details>
   <details><summary>Transform model</summary><div className="sv-section"><p className="sv-note">Changes affect geometry exports. Translation uses native coordinate units. Positive Y is up.</p>{numeric('Uniform scale', uniform, setUniform, .0001, 10000)}{(['translation', 'rotation', 'scale'] as const).map(key => <fieldset key={key}><legend>{key === 'translation' ? 'Translate (native units)' : key === 'rotation' ? 'Rotate (degrees)' : 'Axis scale'}</legend><div className="sv-three">{draft[key].map((value, i) => numeric(`${key} ${'XYZ'[i]}`, value, n => setDraft(t => ({ ...t, [key]: t[key].map((v, j) => i === j ? n : v) })), key === 'scale' ? .0001 : undefined, key === 'scale' ? 10000 : undefined))}</div></fieldset>)}<button className="sv-primary" disabled={disabled} onClick={() => apply({ ...draft, scale: draft.scale.map(n => n * uniform) as Vec3 })}>Apply transform</button><div className="sv-actions"><button disabled={disabled} onClick={() => move('center')}>Center model</button><button disabled={disabled} onClick={() => move('ground')}>Place on ground</button><button disabled={disabled} onClick={() => apply(identity())}>Reset transforms</button></div></div></details>
   <details><summary>Cross-section</summary><div className="sv-section">{checkbox('Enable clipping', 'clip')}{select('Clipping axis', 'clipAxis', ['x', 'y', 'z'])}<label className="sv-field">Plane position · {opts.clipPosition}%<input type="range" min="0" max="100" value={opts.clipPosition} onChange={e => option('clipPosition', Number(e.target.value))}/></label>{checkbox('Invert clipping direction', 'clipInvert')}<button onClick={() => setOpts(o => ({ ...o, clip: false, clipAxis: 'y', clipPosition: 50, clipInvert: false }))}>Reset clipping</button><p className="sv-note">Visual inspection only. Cut surfaces are uncapped; complete geometry is exported.</p></div></details>
   <details><summary>Overhang inspection</summary><div className="sv-section">{checkbox('Highlight overhangs', 'overhang')}<label className="sv-field">Threshold · {opts.threshold}°<input type="range" min="0" max="90" value={opts.threshold} onChange={e => option('threshold', Number(e.target.value))}/></label><button onClick={() => option('threshold', 45)}>Reset threshold</button><p className="sv-note"><span className="sv-legend"/> Orange: downward-facing surfaces with slope below {opts.threshold}° from horizontal. Build direction: +Y. Flat face normals are used.</p><p className="sv-note">Indicative only. This does not replace slicing or guarantee printability.</p></div></details></aside>
   <aside className="sv-inspector" aria-label="Model information and export"><details open><summary>Dimensions & units</summary><div className="sv-section">{unitSelect('Source units', 'source')}{unitSelect('Display units', 'display')}<p className="sv-note">STL does not store units. Select the units used by your CAD software. Changing units here changes readings, not STL/OBJ coordinates.</p><dl className="sv-metrics">{['Width (X)', 'Height (Y)', 'Depth (Z)'].map((name, i) => <div key={name}><dt>{name}</dt><dd>{metrics ? `${fmt(metrics.dimensions[i] * factor)} ${unit}` : '—'}</dd></div>)}<div><dt>Triangles</dt><dd>{metrics ? fmt(metrics.triangles) : '—'}</dd></div><div><dt>Surface area</dt><dd>{metrics ? `${fmt(metrics.area * factor ** 2)} ${unit}²` : '—'}</dd></div><div><dt>Estimated mesh volume</dt><dd>{metrics?.volume == null ? 'Unavailable' : `${fmt(metrics.volume * factor ** 3)} ${unit}³`}</dd></div></dl><p className="sv-note">World-axis-aligned bounds, including applied rotation and scaling. {metrics?.volumeReason}</p></div></details>
    <details open><summary>Mesh diagnostics</summary><div className="sv-section"><p className="sv-diagnostic">{!metrics ? 'Load a model to inspect its mesh.' : !metrics.diagnostics ? 'Topology not analyzed' : metrics.diagnostics.closed ? 'Closed & consistently oriented' : 'Mesh issues detected'}</p>{metrics && <dl className="sv-metrics">{Object.entries({ 'Unique vertices': metrics.diagnostics?.uniqueVertices, 'Boundary edges': metrics.diagnostics?.boundaryEdges, 'Non-manifold edges': metrics.diagnostics?.nonManifoldEdges, 'Inconsistent edges': metrics.diagnostics?.inconsistentEdges, 'Connected components': metrics.diagnostics?.components, 'Degenerate triangles': metrics.degenerate }).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v == null ? 'Not analyzed' : fmt(v)}</dd></div>)}</dl>}<button disabled={disabled || !!metrics && metrics.triangles > TOPOLOGY_LIMIT} onClick={() => apply(transform)}>Analyze mesh</button><p className="sv-note">Topology limit: 100,000 triangles. Vertices weld to rounded cells at native bounding extent × 10⁻⁷{metrics?.diagnostics ? ` (${fmt(metrics.diagnostics.tolerance)} native units)` : ''}. Self-intersections and wall thickness are not checked.</p></div></details>
    <details open id="sv-export"><summary>Export & download</summary><div className="sv-section"><label className="sv-field">Filename<input value={filename} maxLength={100} onChange={e => setFilename(e.target.value)}/></label><label className="sv-field">Export format<select aria-label="Export format" value={format} onChange={e => setFormat(e.target.value)}><option value="stl">Binary STL</option><option value="ascii">ASCII STL</option><option value="obj">OBJ</option><option value="glb">GLB</option></select></label><button className="sv-primary" disabled={disabled} onClick={() => download()}>Export model</button><button disabled={disabled || !graphics} onClick={() => download('png')}>Download PNG</button><label className="sv-check"><input type="checkbox" checked={includeOverlays} onChange={e => setIncludeOverlays(e.target.checked)}/>Include screenshot overlays</label><button disabled={disabled} onClick={() => download('report')}>Download inspection report</button><p className="sv-note">STL and OBJ retain transformed native coordinates. GLB converts selected source units to meters. STL has no standard colors. Clipping, overhang colors and display modes are not baked into model exports.</p></div></details>
   </aside>
  </div><footer className="sv-status"><p role="status" aria-live="polite">{status}</p>{error && <p role="alert" className="sv-error">{error}</p>}<span>LOCAL PROCESSING · NO FILE UPLOADS</span></footer>
 </section>;
}
