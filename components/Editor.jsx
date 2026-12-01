'use client';
import { useEffect, useRef, useState } from 'react';
import { trackDownload, track } from '../lib/analytics.mjs';
import { defaults, cameraViews, validateImageOptions } from '../lib/text/config.ts';
import { materials, fonts, lights } from '../lib/text/presets.ts';
import { useWorkspace, runWorker } from './text/useWorkspace.js';
import { NumberField, ColorField, Select, Check, Modal } from './text/Fields.jsx';
import './text/text.css';
function download(blob, name) { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; trackDownload(a.download);a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); }
const imageFormats = ['png', 'jpg', 'webp'];
const resolutions = [['Square · 512', 512, 512], ['Square · 1080', 1080, 1080], ['Landscape · 1920 × 1080', 1920, 1080], ['Portrait · 1080 × 1920', 1080, 1920], ['Square · 2048', 2048, 2048], ['4K · 3840 × 2160', 3840, 2160]];
export default function Editor() {
    const w = useWorkspace(), c = w.config, host = useRef(null), engine = useRef(null), wrapper = useRef(null), projectInput = useRef(null), fontInput = useRef(null), exportTask = useRef(null), generation = useRef(0), latest = useRef(w), [ready, setReady] = useState(false), [previewError, setPreviewError] = useState(''), [reload, setReload] = useState(0), [interaction, setInteraction] = useState(false), [wire, setWire] = useState(false), [dialog, setDialog] = useState(''), [search, setSearch] = useState(''), [category, setCategory] = useState('All'), [busy, setBusy] = useState(false), [format, setFormat] = useState('png'), [width, setWidth] = useState(1920), [height, setHeight] = useState(1080), [lock, setLock] = useState(true), [imageTransparent, setImageTransparent] = useState(true), [imageQuality, setImageQuality] = useState(.92), [framing, setFraming] = useState('fit'), [recent, setRecent] = useState([]), [downloaded, setDownloaded] = useState('');
    latest.current = w;
    const emit = (event, values = {}) => track(event, { tool: '3d-text-generator', ...values });
    useEffect(() => { let cancelled = false, owned; setReady(false); setPreviewError(''); import('./text/renderer.js').then(({ createRenderer }) => { if (cancelled)
        return; owned = createRenderer(host.current, message => { setPreviewError(message); setReady(false); }); engine.current = owned; setReady(true); }).catch(() => { if (!cancelled)
        setPreviewError('The preview needs WebGL. Try another browser or reload the preview. Project files and STL generation remain available.'); }); return () => { cancelled = true; owned?.dispose(); engine.current = null; }; }, [reload]);
    useEffect(() => { if (!ready)
        return; engine.current?.appearance(c, { interaction, wire }); if (w.camera.current && !w.pending) {
        engine.current?.restoreCamera(w.camera.current);
        w.camera.current = null;
    } }, [c, ready, interaction, wire, w.pending, w.camera]);
    useEffect(() => { if (!ready || !w.mesh)
        return; engine.current?.setMesh(w.mesh); if (w.camera.current) {
        engine.current?.restoreCamera(w.camera.current);
        w.camera.current = null;
    } }, [w.mesh, ready, w.camera]);
    useEffect(() => { const listener = e => { const style = materials.find(p => p.id === e.detail); if (style) {
        latest.current.change(style.settings, true);
        document.getElementById('text-workspace')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
        latest.current.setStatus(`${style.name} applied. Your text is preserved.`);
    } }; window.addEventListener('threemelo-text-preset', listener); return () => window.removeEventListener('threemelo-text-preset', listener); }, []);
    useEffect(() => { const listener = e => { if (e.target.closest('input,textarea,select,[contenteditable="true"]') || document.querySelector('dialog[open]'))
        return; const command = e.ctrlKey || e.metaKey; if (command && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        latest.current.move(e.shiftKey ? 'redo' : 'undo');
    }
    else if (command && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        latest.current.move('redo');
    }
    else if (!command && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        engine.current?.fit();
    }
    else if (e.key === '?')
        setDialog('help'); }; document.addEventListener('keydown', listener); return () => document.removeEventListener('keydown', listener); }, []);
    useEffect(() => () => { generation.current++; exportTask.current?.cancel(); }, []);
    const number = (name, label, extra = {}) => <NumberField key={name} name={name} label={label} value={c[name]} onChange={value => w.change({ [name]: value })} onCommit={w.flush} onStart={w.beginGesture} {...extra}/>;
    const check = (name, label) => <Check label={label} value={c[name]} onChange={value => w.change({ [name]: value }, true)}/>;
    function resetDesign() { w.reset(); setInteraction(false); setWire(false); engine.current?.fit('iso'); }
    function color(name, value) { w.change({ [name]: value }); setRecent(old => [value, ...old.filter(v => v !== value)].slice(0, 8)); }
    function cancelExport() { generation.current++; exportTask.current?.cancel(); exportTask.current = null; setBusy(false); w.setStatus('Export cancelled.'); }
    async function exportFile() { const id = ++generation.current; setBusy(true); w.setStatus('Preparing ' + format.toUpperCase() + '…'); try {
        w.flush();
        let blob;
        if (imageFormats.includes(format)) {
            const options = validateImageOptions({ format, width, height, transparent: imageTransparent, quality: imageQuality, background: c.background, framing }, 8192, navigator.deviceMemory || 8);
            if (!engine.current || !ready)
                throw Error('Reload the preview before exporting an image.');
            blob = await engine.current.imageExport(options);
        }
        else if (format === 'json') {
            blob = new Blob([w.serialize(engine.current)], { type: 'application/json' });
        }
        else if (format === 'stl') {
            const task = runWorker({ kind: 'stl', config: c, customFont: w.customFont }, phase => w.setStatus(phase + '…'));
            exportTask.current = task;
            const result = await task.promise;
            blob = new Blob([result.file], { type: 'model/stl' });
        }
        else {
            const { modelExport } = await import('../lib/text/model-export.mjs');
            blob = await modelExport(format, w.mesh, c);
        }
        if (id !== generation.current)
            return;
        download(blob, format === 'json' ? 'threemelo-text-project.json' : `threemelo-text.${format}`);
        setDownloaded(format);
        w.setStatus(`${format.toUpperCase()} download prepared.`);
        if (format === 'json')
            emit('project_exported', { format });
    }
    catch (e) {
        if (id === generation.current)
            w.setStatus('Export failed: ' + e.message);
    }
    finally {
        if (id === generation.current) {
            setBusy(false);
            exportTask.current = null;
        }
    } }
    function dimension(axis, value) { const n = Number(value); if (axis === 'width') {
        setWidth(n);
        if (lock && width > 0)
            setHeight(Math.round(n * height / width));
    }
    else {
        setHeight(n);
        if (lock && height > 0)
            setWidth(Math.round(n * width / height));
    } }
    const invalid = w.pending || !!w.error || !w.mesh || w.mesh.empty, exportDisabled = busy || (format !== 'json' && invalid) || (imageFormats.includes(format) && !ready) || (format === 'stl' && w.metrics && !w.metrics.valid);
    return <section id="text-workspace" ref={wrapper} className="tx-studio" aria-label="3D text editor">
  <div className="tx-top"><div><span className="tx-eyebrow">TYPOGRAPHY STUDIO</span><h2>Your words, in another dimension.</h2></div><div className="tx-top-actions"><button onClick={() => setDialog('project')}>Project</button><button onClick={() => setDialog('help')} aria-label="Keyboard shortcuts and help">Help</button><button className="tx-primary" onClick={() => setDialog('export')}>Export design</button></div></div>
  <div className="tx-layout">
   <div className="tx-text"><label htmlFor="tx-copy">Your text</label><textarea id="tx-copy" rows={2} maxLength={240} value={c.text} onChange={e => w.change({ text: e.target.value })} onBlur={w.flush} spellCheck={false}/><span className="tx-meta">{Array.from(c.text).length}/240 characters · Up to 12 lines</span></div>
   <aside className="tx-controls" aria-label="Design controls"><details open><summary>Typography</summary><div className="tx-section"><button className="tx-font-choice" onClick={() => setDialog('fonts')}><span>{c.font === 'custom' ? w.customFont?.familyName : fonts.find(f => f.id === c.font)?.name} <small>{fonts.find(f => f.id === c.font)?.style}</small></span><span>Choose font</span></button>{number('size', 'Font size (mm)', { min: Math.max(8, Math.ceil(c.bevelSize / 0.04)) })}<Select label="Alignment" value={c.align} onChange={align => w.change({ align }, true)}>{['left', 'center', 'right'].map(v => <option key={v}>{v}</option>)}</Select>{number('spacing', 'Letter spacing (mm)', { min: c.printMode ? 0 : -3 })}{number('lineHeight', 'Line spacing')}</div></details>
   <details open><summary>Depth & bevel</summary><div className="tx-section">{number('depth', 'Extrusion (mm)', { min: Math.max(.2, Math.ceil(c.bevelThickness / .45 * 10) / 10) })}{check('bevelEnabled', 'Enable bevel')}{c.bevelEnabled && <>{number('bevelSize', 'Bevel size (mm)', { max: Math.min(4, c.size * .04) })}{number('bevelThickness', 'Bevel thickness (mm)', { max: Math.min(4, c.depth * .45) })}{number('bevelSegments', 'Bevel segments')}</>}{number('curveSegments', 'Curve resolution')}<p className="tx-note">A bevel extends the front and back. Total thickness includes both bevels.</p></div></details>
   <details><summary>Material & colors</summary><div className="tx-section"><ColorField label="Front color" value={c.front} onChange={value => color('front', value)}/><ColorField label="Side color" value={c.side} onChange={value => color('side', value)}/><div className="tx-swatches" aria-label="Front color swatches">{[...new Set(['#c4b5fd', '#f6ca66', '#d9e5f4', '#ff8cb9', '#38d9db', '#f4f0e4', ...recent])].slice(0, 14).map(value => <button key={value} aria-label={`Use front color ${value}`} style={{ background: value }} onClick={() => color('front', value)}/>)}</div>{number('metalness', 'Metalness')}{number('roughness', 'Roughness')}<ColorField label="Emissive color" value={c.emissive} onChange={value => color('emissive', value)}/>{number('emissiveIntensity', 'Emissive intensity')}</div></details>
   <details><summary>Lighting</summary><div className="tx-section"><Select label="Lighting preset" value={c.lighting} onChange={id => { const l = lights.find(p => p.id === id); w.change({ lighting: id, ambient: l.ambient, key: l.key, fill: l.fill, rim: l.rim, environment: l.environment }, true); }}>{lights.map(l => <option value={l.id} key={l.id}>{l.name}</option>)}</Select>{number('ambient', 'Ambient light')}{number('key', 'Key light')}{number('fill', 'Fill light')}{number('rim', 'Rim light')}{number('environment', 'Environment intensity')}{check('shadows', 'Ground shadows')}<p className="tx-note">Studio reflections are generated locally. Lighting is a preview setup and is not embedded in model exports.</p></div></details>
   <details><summary>Scene & camera</summary><div className="tx-section"><ColorField label="Background color" value={c.background} onChange={value => color('background', value)}/>{check('transparent', 'Transparent preview')}{check('ground', 'Show ground')}{check('grid', 'Show grid')}<Select label="Projection" value={c.projection} onChange={projection => w.change({ projection }, true)}><option value="perspective">Perspective</option><option value="orthographic">Orthographic</option></Select>{['X', 'Y', 'Z'].map(axis => number('rotation' + axis, 'Rotation ' + axis + ' (degrees)'))}{check('spin', 'Auto rotate')}<p className="tx-note">Auto rotate respects reduced motion. Rotation fields define the exported model pose; orbiting only changes the camera.</p><Select label="Preview quality" value={c.quality} onChange={quality => w.change({ quality }, true)}>{['performance', 'balanced', 'high'].map(v => <option key={v}>{v}</option>)}</Select><Check label="Wireframe preview" value={wire} onChange={setWire}/></div></details>
   <details><summary>3D printing dimensions</summary><div className="tx-section">{check('printMode', 'Set physical width')}{c.printMode && <>{number('targetWidth', 'Target width (mm)')}{w.mesh && !w.mesh.empty && <NumberField name="targetHeight" label="Target height (mm)" min={10 * w.mesh.dimensions[1] / w.mesh.dimensions[0]} max={500 * w.mesh.dimensions[1] / w.mesh.dimensions[0]} step={.1} value={w.mesh.dimensions[1]} onChange={n => w.change({ targetWidth: n * w.mesh.dimensions[0] / w.mesh.dimensions[1] })} onCommit={w.flush}/>}</>}<p className="tx-note">Width and height stay proportional. Extrusion remains in millimeters. Separate letters and islands are not joined; no connecting base or Boolean union is added. For a supported sign, try the <a href="/3d-nameplate-generator/">Nameplate Generator</a>.</p></div></details></aside>
   <div className="tx-main"><div className="tx-toolbar" aria-label="Preview toolbar"><div><button disabled={!w.canUndo} onClick={() => w.move('undo')} title="Ctrl/Cmd Z">Undo</button><button disabled={!w.canRedo} onClick={() => w.move('redo')} title="Ctrl/Cmd Shift Z">Redo</button><button onClick={() => w.dirty ? setDialog('reset') : resetDesign()}>Reset</button></div><div><button disabled={!ready || !w.mesh || w.mesh.empty} onClick={() => engine.current?.fit()}>Fit view</button><button disabled={!ready} aria-label="Zoom in" onClick={() => engine.current?.zoom(.8)}>+</button><button disabled={!ready} aria-label="Zoom out" onClick={() => engine.current?.zoom(1.25)}>−</button><button onClick={async () => { try {
        if (document.fullscreenElement)
            await document.exitFullscreen();
        else {
            await wrapper.current.requestFullscreen();
            emit('fullscreen_opened');
        }
    }
    catch {
        w.setStatus('Fullscreen is unavailable in this browser.');
    } }}>Fullscreen</button></div></div>
    <div className={'tx-preview ' + (c.transparent ? 'tx-checker' : '')}><div className="tx-canvas" ref={host}/><div className="tx-preview-label" aria-hidden="true">THREEMELO / TEXT</div>{(!ready || previewError) && <div className="tx-preview-message">{previewError ? <><p>{previewError}</p><button onClick={() => setReload(n => n + 1)}>Reload preview</button></> : <p>Loading 3D preview…</p>}</div>}{ready && w.mesh?.empty && <div className="tx-preview-message"><p>Start with a word.<br />Your 3D text will appear here.</p></div>}<div className="tx-preview-bottom"><span>{w.pending ? 'Updating geometry…' : w.mesh?.empty ? 'Enter text to begin' : `${(w.mesh?.triangles || 0).toLocaleString()} triangles`}</span><button aria-pressed={interaction} onClick={() => setInteraction(v => !v)} disabled={!ready}>{interaction ? 'Exit orbit controls' : 'Enable orbit controls'}</button></div></div>
    <div className="tx-views" aria-label="Camera views">{cameraViews.map(view => <button key={view} aria-pressed={c.view === view} disabled={!ready} onClick={() => { w.change({ view }, true); engine.current?.fit(view); }}>{view === 'iso' ? '3D view' : view}</button>)}</div><p className="tx-note tx-orbit-hint">Enable orbit controls to drag, scroll or pinch. Right drag pans. Disable them to scroll the page freely.</p>
    <div className="tx-metrics">{w.mesh && !w.mesh.empty && <><span><strong>{w.mesh.dimensions.map(n => n.toFixed(1)).join(' × ')}</strong> mm · unrotated W × H × thickness</span><span>{w.metrics?.components || 0} separate solids</span></>}</div>
    {w.error && <p role="alert" className="tx-alert">{w.error} {w.mesh && !w.mesh.empty ? 'Showing the last valid preview. Exports are disabled until this is fixed.' : ''}</p>}
    {w.metrics && !w.pending && <details className="tx-inspection"><summary>Mesh report · {w.metrics.valid ? 'edge checks passed' : 'needs attention'}</summary><p>{w.metrics.componentWarning}</p>{w.metrics.errors.map((message, i) => <p key={i} className="tx-invalid">{message}</p>)}{w.mesh?.warnings.map((message, i) => <p key={i}>{message}</p>)}<p>These checks do not measure wall thickness, detect self-intersections, or certify printability. Inspect dimensions and disconnected islands in your slicer.</p></details>}
    <div className="tx-preset-head"><div><span className="tx-eyebrow">MAKE IT YOURS</span><h3>One word. Sixteen finishes.</h3></div><span className="tx-meta">Styles preserve your text</span></div><div className="tx-materials" aria-label="Material presets">{materials.map(p => <button key={p.id} onClick={() => { w.change(p.settings, true); emit('preset_selected', { detail: p.id }); w.setStatus(p.name + ' material applied.'); }} title={p.description}><img src={`/text-presets/${p.id}.webp`} srcSet={`/text-presets/${p.id}-small.webp 256w, /text-presets/${p.id}.webp 512w`} sizes="(min-width:1600px) 120px, (min-width:1024px) 220px, (min-width:768px) 160px, 120px" width="256" height="144" loading="lazy" alt=""/><span>{p.name}</span></button>)}</div>
    <div className="tx-export-strip"><div><strong>Ready for your next project.</strong><p>Transparent images, editable models, or a project to revisit.</p></div><button className="tx-primary" onClick={() => setDialog('export')}>Choose export</button></div>
   </div>
  </div>
  <div className="tx-status" role="status" aria-live="polite">{w.status || 'Designs stay in your browser. Save explicitly to keep your work.'}</div>
  <input type="file" ref={projectInput} hidden accept=".json,application/json" onChange={async (e) => { const file = e.target.files?.[0]; try {
        if (file) {
            if (file.size > 4000000)
                throw Error('Project exceeds 4 MB.');
            w.importText(await file.text());
            emit('project_imported');
        }
    }
    catch (error) {
        w.setStatus('Import failed: ' + error.message);
    } e.target.value = ''; }}/>
  <input type="file" ref={fontInput} hidden accept=".ttf,.otf" onChange={e => { w.uploadFont(e.target.files?.[0]); e.target.value = ''; }}/>
  {dialog === 'fonts' && <Modal title="Choose a font" onClose={() => setDialog('')}><p>Six real font faces, loaded as you need them. Search by family or style.</p><label className="tx-field">Search fonts<input type="search" value={search} onChange={e => setSearch(e.target.value)}/></label><Select label="Font category" value={category} onChange={setCategory}>{['All', 'Sans serif', 'Serif'].map(v => <option key={v}>{v}</option>)}</Select><div className="tx-font-grid">{fonts.filter(f => (category === 'All' || f.category === category) && `${f.name} ${f.style}`.toLowerCase().includes(search.toLowerCase())).map(f => <button key={f.id} aria-pressed={c.font === f.id} onClick={() => { w.change({ font: f.id }, true); setDialog(''); }}><img src={`/text-fonts/${f.id}.webp`} width="256" height="96" alt=""/><strong>{f.name} {f.style}</strong><span>{f.category}</span></button>)}</div><button onClick={() => fontInput.current?.click()}>Load local TTF or OTF</button>{w.customFont && <button onClick={() => { w.change({ font: 'custom' }, true); setDialog(''); }}>Use {w.customFont.familyName}</button>}<p role="status">{w.status}</p><p className="tx-note">Static fonts only, up to 2 MB and 4,096 glyphs. Variable fonts, emoji and complex script shaping are unsupported. Gentilis has broader Latin accent coverage. Your font stays on this device; only use fonts you are licensed to use. <a href="/text-fonts/LICENSE.txt">Bundled font notices</a>.</p></Modal>}
  {dialog === 'project' && <Modal title="Your project" onClose={() => setDialog('')}><p>Save locally on this browser, or download a portable project containing your settings and any converted local font. No account or upload is required.</p><div className="tx-project-actions"><button onClick={() => { if (w.save(engine.current))
        emit('project_saved'); }}>Save locally</button><button onClick={() => { w.restore(); setDialog(''); }}>Restore saved project</button><button onClick={() => { try {
        download(new Blob([w.serialize(engine.current)], { type: 'application/json' }), 'threemelo-text-project.json');
        w.setStatus('Project file downloaded.');
        emit('project_exported');
    }
    catch (e) {
        w.setStatus(e.message);
    } }}>Download project JSON</button><button onClick={() => projectInput.current?.click()}>Import project JSON</button><button onClick={() => setDialog('clear')}>Clear saved project</button></div><p role="status">{w.status}</p><p className="tx-note">Local saves can be removed by clearing browser data. Projects are limited to 4 MB. Imported settings are validated before use.</p></Modal>}
  {dialog === 'reset' && <Modal title="Reset your design?" onClose={() => setDialog('')}><p>Your unsaved changes will be replaced with the default design. You can undo this reset.</p><button onClick={() => setDialog('')}>Keep editing</button><button onClick={() => { resetDesign(); setDialog(''); }}>Reset design</button></Modal>}
  {dialog === 'clear' && <Modal title="Clear saved project?" onClose={() => setDialog('')}><p>This removes the saved text project from this browser. The open design stays available.</p><button onClick={() => setDialog('')}>Keep saved project</button><button onClick={() => { w.clearSaved(); setDialog(''); }}>Clear browser save</button></Modal>}
  {dialog === 'help' && <Modal title="Editor help" onClose={() => setDialog('')}><dl><dt>Ctrl / Cmd + Z</dt><dd>Undo the last edit.</dd><dt>Ctrl / Cmd + Shift + Z or Ctrl + Y</dt><dd>Redo.</dd><dt>F</dt><dd>Fit the current named camera view.</dd><dt>?</dt><dd>Open this help.</dd></dl><p>Shortcuts pause while you type. Every slider also accepts a numeric value. Use named views and zoom buttons without a mouse. Model exports use the rotation fields, not the orbit camera.</p></Modal>}
  {dialog === 'export' && <Modal title="Export your design" onClose={() => { if (busy)
            cancelExport(); setDialog(''); }}><Select label="Export format" value={format} onChange={setFormat}>{['png', 'jpg', 'webp', 'glb', 'obj', 'stl', 'json'].map(f => <option key={f} value={f}>{f === 'json' ? 'Project JSON' : f.toUpperCase()}</option>)}</Select>
   {imageFormats.includes(format) ? <><Select label="Image size" value={resolutions.some(p=>p[1]===width&&p[2]===height)?String(resolutions.findIndex(p=>p[1]===width&&p[2]===height)):"custom"} onChange={value => { if (value === 'custom')
            return; const preset = resolutions[Number(value)]; setWidth(preset[1]); setHeight(preset[2]); }}>{resolutions.map(([label], i) => <option value={i} key={label}>{label}</option>)}<option value="custom">Custom dimensions</option></Select><div className="tx-export-size"><label className="tx-field">Image width (px)<input type="number" min={64} max={8192} value={width} onChange={e => dimension('width', e.target.value)}/></label><label className="tx-field">Image height (px)<input type="number" min={64} max={8192} value={height} onChange={e => dimension('height', e.target.value)}/></label></div><Check label="Lock aspect ratio" value={lock} onChange={setLock}/>{format !== 'jpg' && <Check label="Transparent image" value={imageTransparent} onChange={setImageTransparent}/>}<Select label="Image framing" value={framing} onChange={setFraming}><option value="fit">Fit entire text</option><option value="current">Keep current camera (may crop)</option></Select>{format !== 'png' && <NumberField name="imageQuality" label="Image quality" min={.1} max={1} step={.01} value={imageQuality} onChange={setImageQuality}/>}<p className="tx-note">Opaque images use your scene background color. JPEG has no transparency. Images are limited by GPU size and a 16 megapixel budget (8 megapixels on low memory devices). Grid lines are excluded.</p></> : format === 'json' ? <p>Includes editable settings, the current camera and any local font. Up to 4 MB.</p> : <p>{format === 'glb' ? 'GLB includes geometry, front and side materials, and object rotation. Geometry is converted from millimeters to meters. Studio lighting and the environment are not included.' : format === 'obj' ? 'OBJ contains geometry in millimeters and object rotation. No MTL or texture file is included; set materials in your destination app.' : 'Binary STL contains geometry in millimeters with object rotation and its lowest point at Z = 0. STL has no color or unit metadata. Disconnected letters remain separate solids.'}</p>}
   {invalid && format !== 'json' && <p className="tx-alert">{w.pending ? 'Wait for the geometry update.' : w.error || 'Enter supported text before exporting.'}</p>}{['glb','obj'].includes(format)&&w.metrics&&!w.metrics.valid&&<p className="tx-alert">Mesh edge checks found issues. Review the mesh report before using this model for fabrication.</p>}{format==='stl'&&w.mesh?.warnings.map((message,i)=><p className="tx-note" key={i}>{message}</p>)}{format === 'stl' && w.metrics && !w.metrics.valid && <p className="tx-alert">Mesh edge checks failed. Try disabling bevel or selecting a different font before STL export.</p>}
   <div className="tx-dialog-actions"><button className="tx-primary" disabled={exportDisabled} onClick={exportFile}>{busy ? 'Preparing…' : 'Download ' + format.toUpperCase()}</button>{busy && <button onClick={cancelExport}>Cancel export</button>}</div><p role="status">{w.status}</p>{downloaded && <div className="tx-next"><strong>Your next step</strong><p>{imageFormats.includes(downloaded) ? 'Use your image in a presentation, thumbnail or design.' : 'Inspect the downloaded model or keep your project file for later.'} {downloaded === 'stl' ? <a href="/stl-viewer/">Open STL Viewer</a> : downloaded === 'obj' ? <a href="/obj-viewer/">Open OBJ Viewer</a> : downloaded === 'glb' ? <a href="/glb-viewer/">Open GLB Viewer</a> : <a href="/3d-logo-generator/">Try the Logo Generator</a>}</p></div>}
  </Modal>}
 </section>;
}
