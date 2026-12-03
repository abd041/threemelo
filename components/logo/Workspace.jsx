'use client';
import {useCallback, useEffect, useRef, useState} from 'react';
import {defaults, history, commit, undo, redo, serialize, parseProject, filename, exportSize} from '../../lib/logo/config.ts';
import {materials, lights} from '../../lib/logo/presets.ts';
import {NumberField, Select, Color, Check, Section} from './Fields.jsx';
import CreatePanel from './CreatePanel.jsx';
import ExportPanel from './ExportPanel.jsx';
import {track, trackDownload} from '../../lib/analytics.mjs';

const storageKey = 'threemelo-logo-project-v1';
export const event = (name, detail) => track('logo_' + name, {tool: '3d-logo-generator', detail});
export const saveBlob = (blob, name) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; trackDownload(a.download); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
const message = e => e?.name === 'AbortError' ? 'Export canceled. Your project is unchanged.' : e?.message || 'Something went wrong. Try again.';

export default function Workspace() {
  const [c, setC] = useState(defaults), latest = useRef(defaults), historyRef = useRef(history(defaults)), [counts, setCounts] = useState([0, 0]), historyTimer = useRef(), host = useRef(), root = useRef(), engine = useRef(), dialog = useRef(), uploadId = useRef(0), worker = useRef(), raster = useRef(), traceCanvas = useRef(), exportAbort = useRef();
  const [ready, setReady] = useState(false), [error, setError] = useState(''), [status, setStatus] = useState(''), [updating, setUpdating] = useState(true), [shapes, setShapes] = useState([]), [triangles, setTriangles] = useState(0), [tab, setTab] = useState('create'), [modal, setModal] = useState(''), [playing, setPlaying] = useState(false), [reduced, setReduced] = useState(false), [formats, setFormats] = useState(['gif']), [maxImage, setMaxImage] = useState(4096);
  const [trace, setTrace] = useState({threshold: 128, noise: 8, smoothing: true, invert: false, silhouette: false, detail: 192}), [rasterLoaded, setRasterLoaded] = useState(false), [tracing, setTracing] = useState(false), [traced, setTraced] = useState(null);
  const [format, setFormat] = useState('png'), [width, setWidth] = useState(1024), [height, setHeight] = useState(1024), [locked, setLocked] = useState(true), [transparent, setTransparent] = useState(false), [quality, setQuality] = useState(.92), [busy, setBusy] = useState(false), [progress, setProgress] = useState(0), [preview, setPreview] = useState('');
  const [printReport, setPrintReport] = useState(null), [inspecting, setInspecting] = useState(false), inspectionAbort = useRef();
  useEffect(() => { setPrintReport(null); return () => inspectionAbort.current?.abort(); }, [c]);
  async function inspect() {
    inspectionAbort.current?.abort(); const controller = new AbortController(); inspectionAbort.current = controller; setInspecting(true);
    try { const result = await engine.current.inspect(controller.signal); if (!controller.signal.aborted) setPrintReport(result); }
    catch (e) { if (e.name !== 'AbortError') setStatus(message(e)); }
    finally { setInspecting(false); }
  }
  const flush = useCallback(() => { clearTimeout(historyTimer.current); historyRef.current = commit(historyRef.current, latest.current); setCounts([historyRef.current.past.length, historyRef.current.future.length]); }, []);
  const replace = useCallback((next, immediate = true) => { latest.current = next; setC(next); clearTimeout(historyTimer.current); if (immediate) flush(); else historyTimer.current = setTimeout(flush, 450); }, [flush]);
  const change = patch => replace({...latest.current, ...patch}, false);
  const travel = useCallback(direction => { flush(); historyRef.current = (direction === 'undo' ? undo : redo)(historyRef.current); latest.current = historyRef.current.present; setC(latest.current); setCounts([historyRef.current.past.length, historyRef.current.future.length]); }, [flush]);
  useEffect(() => {
    let dead = false;
    import('./engine.js').then(async ({createStudio}) => {
      if (dead) return;
      const studio = await createStudio(host.current, result => { if (dead) return; if (result.error) setError(result.error); if (result.shapes) setShapes(result.shapes); if (result.triangles) { setTriangles(result.triangles); event('generation_completed'); } if (result.playing !== undefined) setPlaying(result.playing); });
      if (dead) { studio.dispose(); return; }
      engine.current = studio;
      setFormats(engine.current.formats); setMaxImage(engine.current.maxImageSize); setReady(true); event('generator_started');
    }).catch(e => { if (!dead) { setError(message(e)); setUpdating(false); } });
    const media = matchMedia('(prefers-reduced-motion: reduce)'), motion = () => { setReduced(media.matches); if (media.matches) { engine.current?.play(false); setPlaying(false); } }; motion(); media.addEventListener('change', motion);
    return () => { dead = true; uploadId.current++; clearTimeout(historyTimer.current); worker.current?.terminate(); raster.current?.close(); exportAbort.current?.abort(); engine.current?.dispose(); engine.current = null; media.removeEventListener('change', motion); };
  }, []);
  useEffect(() => {
    if (!ready) return; let active = true; setUpdating(true);
    const timer = setTimeout(() => engine.current.update(c).then(() => { if (active) { setError(''); setUpdating(false); } }).catch(e => { if (active) { setError(message(e)); setUpdating(false); } }), 160);
    return () => { active = false; clearTimeout(timer); };
  }, [c, ready]);
  useEffect(() => { const key = e => { if (e.target.closest('input,textarea,select') || dialog.current?.open) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); travel(e.shiftKey ? 'redo' : 'undo'); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); travel('redo'); } if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) engine.current?.fit(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [travel]);
  useEffect(() => { if (modal) dialog.current?.showModal(); else dialog.current?.close(); }, [modal]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => { setPreview(''); }, [c, width, height, format, transparent, quality]);
  function open(name) { setStatus(''); setModal(name); }
  function close() { if (busy) exportAbort.current?.abort(); inspectionAbort.current?.abort(); setModal(''); }
  function reset(next = defaults) { uploadId.current++; worker.current?.terminate(); raster.current?.close(); raster.current = null; setRasterLoaded(false); setTraced(null); setTracing(false); engine.current?.play(false, true); setPlaying(false); flush(); replace(structuredClone(next)); setStatus('Project reset. Undo restores the previous design.'); close(); }
  function sectionReset(keys) { const patch = {}; for (const key of keys) patch[key] = defaults[key]; change(patch); }
  function template(t) { flush(); replace({...latest.current, mode: 'templates', template: t.id, svg: t.svg, hiddenShapes: [], shapeColors: {}, preserveColors: t.id === 'multicolor'}); event('template_selected', t.id); }
  async function load(file) {
    if (!file) return; const id = ++uploadId.current; setStatus('Reading local artwork…'); worker.current?.terminate(); setTracing(false); setTraced(null);
    try {
      if (/\.svg$/i.test(file.name)) {
        if (file.size > 500000) throw Error('SVG files must be under 500 KB.');
        const svg = await file.text(), {parseSVG} = await import('../../lib/logo/geometry.mjs'); parseSVG(svg); if (id !== uploadId.current) return;
        flush(); replace({...latest.current, svg, mode: 'svg', hiddenShapes: [], shapeColors: {}}); setStatus('SVG loaded locally.'); event('file_uploaded', 'svg');
      } else {
        if (!/\.(png|jpe?g|webp)$/i.test(file.name) || file.size > 10000000) throw Error('Choose PNG, JPG or WebP under 10 MB, or SVG under 500 KB.');
        const {imageDimensions, validateDimensions} = await import('../../lib/shirt/image-header.ts'), bytes = new Uint8Array(await file.arrayBuffer()), dimensions = imageDimensions(bytes);
        if (!dimensions) throw Error('The image header is invalid or unsupported. Re-save it as PNG, JPG or WebP.'); validateDimensions(dimensions);
        const bitmap = await createImageBitmap(file); if (id !== uploadId.current) { bitmap.close(); return; }
        raster.current?.close(); raster.current = bitmap; setRasterLoaded(true); change({mode: 'image'}); setStatus('Image decoded locally. Adjust the tracing settings, then trace the outline.'); event('file_uploaded', 'raster');
      }
    } catch (e) { if (id === uploadId.current) setStatus(message(e)); }
  }
  function runTrace() {
    if (!raster.current) return; worker.current?.terminate(); setTracing(true); setTraced(null); setStatus('Tracing the image locally…');
    try {
      const bitmap = raster.current, scale = Math.min(1, trace.detail / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d', {willReadFrequently: true}); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const current = new Worker(new URL('./trace-worker.js', import.meta.url)); worker.current = current;
      current.onmessage = ({data}) => { if (worker.current !== current) return; current.terminate(); worker.current = null; setTracing(false); if (data.error) { setStatus(data.error); return; } setTraced(data); setStatus(`Outline ready: ${data.contours} contours. Review the trace, then create the 3D logo.`); };
      current.onerror = () => { current.terminate(); setTracing(false); setStatus('Tracing failed. Try a smaller, simpler logo.'); };
      current.postMessage({rgba: rgba.buffer, width: canvas.width, height: canvas.height, options: trace}, [rgba.buffer]);
    } catch (e) { setTracing(false); setStatus(message(e)); }
  }
  useEffect(() => { if (!traced || !traceCanvas.current) return; const canvas = traceCanvas.current; canvas.width = traced.width; canvas.height = traced.height; const ctx = canvas.getContext('2d'), image = ctx.createImageData(traced.width, traced.height); for (let i = 0; i < traced.mask.length; i++) { const color = traced.mask[i] ? 80 : 245; image.data.set([color, color, color, 255], i * 4); } ctx.putImageData(image, 0, 0); }, [traced]);
  async function project(action, file) {
    try {
      if (action === 'save') { localStorage.setItem(storageKey, serialize(latest.current)); setStatus('Saved on this device only. Artwork is included in this explicit save.'); event('project_saved'); }
      if (action === 'restore') { const saved = localStorage.getItem(storageKey); if (!saved) throw Error('No saved project on this device.'); flush(); replace(parseProject(saved)); close(); setStatus('Saved project restored.'); }
      if (action === 'clear') { localStorage.removeItem(storageKey); setStatus('Saved project removed from this device.'); }
      if (action === 'download') saveBlob(new Blob([serialize(latest.current)], {type: 'application/json'}), filename('json'));
      if (action === 'import' && file) { if (file.size > 600000) throw Error('Project must be under 600 KB.'); const next = parseProject(await file.text()); flush(); replace(next); close(); setStatus('Project imported.'); }
    } catch (e) { setStatus(message(e)); }
  }
  async function download(previewOnly = false) {
    setBusy(true); setProgress(0); setStatus('Preparing export…'); exportAbort.current = new AbortController(); event('export_started', format);
    try {
      if (['png', 'jpg', 'webp', ...formats].includes(format)) exportSize(width, height, maxImage);
      const blob = await engine.current.exportFile(format, {width, height, transparent, quality}, exportAbort.current.signal, setProgress);
      exportAbort.current.signal.throwIfAborted(); if (!blob.size) throw Error('Export is empty. Try again.');
      if (previewOnly) { setPreview(URL.createObjectURL(blob)); setStatus('Preview ready.'); }
      else { saveBlob(blob, filename(format, ['png', 'jpg', 'webp'].includes(format) ? width : undefined, height)); setStatus('Download prepared.'); event('export_completed', format); }
    } catch (e) { setStatus(message(e)); event('export_failed', format); }
    finally { setBusy(false); exportAbort.current = null; }
  }
  function play(restart = false) { const next = restart || !playing; engine.current?.play(next, restart); setPlaying(next); if (next) { host.current?.scrollIntoView({block: 'center', behavior: 'instant'}); event('animation_started', c.animation); } }
  const number = (name, label) => <NumberField key={name} name={name} label={label} value={c[name]} onChange={change}/>;
  const check = (name, label) => <Check key={name} label={label} value={c[name]} onChange={v => change({[name]: v})}/>;
  const color = (name, label) => <Color key={name} label={label} value={c[name]} onChange={v => change({[name]: v})}/>;
  return <section className="lg-studio" ref={root} aria-label="3D logo studio">
    <div className="lg-top"><div><span className="lg-eyebrow">YOUR DESIGN WORKSPACE</span><h2>Logo studio</h2></div><div className="lg-actions"><button onClick={() => open('new')}>New</button><button onClick={() => travel('undo')} disabled={!counts[0] && c === historyRef.current.present} title="Undo (Ctrl or Command Z)">Undo</button><button onClick={() => travel('redo')} disabled={!counts[1]} title="Redo (Ctrl or Command Shift Z)">Redo</button><button onClick={() => open('reset')}>Reset</button><button onClick={() => open('project')}>Project</button><button className="lg-primary" onClick={() => open('export')} disabled={!ready || !!error || updating}>Export logo</button></div></div>
    <div className="lg-mobile-tabs" aria-label="Editor panels">{[['create', 'Create'], ['appearance', 'Appearance'], ['animation', 'Animate']].map(([id, name]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div>
    <div className="lg-layout">
      <aside className={'lg-panel lg-create ' + (tab === 'create' ? 'lg-active' : '')} aria-label="Logo creation">
        <CreatePanel {...{c, change, template, load, trace, setTrace, setTraced, tracing, rasterLoaded, runTrace, traced, traceCanvas}} cancelTrace={() => { worker.current?.terminate(); worker.current = null; setTracing(false); setStatus('Tracing canceled.'); }} applyTrace={() => { flush(); replace({...latest.current, svg: traced.svg, hiddenShapes: [], shapeColors: {}}); setStatus('Traced outline converted to 3D.'); }}/>
        <Section title="Depth & bevel" open>{number('depth', 'Extrusion depth (units)')}{check('bevelEnabled', 'Enable bevel')}{number('bevelSize', 'Bevel size (units)')}{number('bevelThickness', 'Bevel thickness (units)')}{number('bevelSegments', 'Bevel segments')}{number('curveSegments', 'Curve resolution')}<p className="lg-help">1 studio unit = 10 mm in model exports. Bevels may intersect narrow features.</p><button onClick={() => sectionReset(['depth', 'bevelEnabled', 'bevelSize', 'bevelThickness', 'bevelSegments', 'curveSegments'])}>Reset geometry</button></Section>
        <Section title="Transform">{number('scale', 'Uniform scale')}{number('width', 'Width multiplier')}{number('height', 'Height multiplier')}{['X', 'Y', 'Z'].map(axis => number('rotation' + axis, 'Rotation ' + axis + ' (degrees)'))}{['X', 'Y', 'Z'].map(axis => number('position' + axis, 'Position ' + axis + ' (units)'))}<button onClick={() => sectionReset(['scale', 'width', 'height', 'rotationX', 'rotationY', 'rotationZ', 'positionX', 'positionY', 'positionZ'])}>Center & reset transform</button></Section>
        <Section title={`Shapes (${shapes.length})`}>{check('preserveColors', 'Preserve original colors')}<div className="lg-shapes">{shapes.map(shape => <div className="lg-shape" key={shape.index}><Check label={`Shape ${shape.index + 1}`} value={!c.hiddenShapes.includes(shape.index)} onChange={visible => change({hiddenShapes: visible ? c.hiddenShapes.filter(i => i !== shape.index) : [...c.hiddenShapes, shape.index]})}/><input type="color" aria-label={`Shape ${shape.index + 1} color`} value={c.shapeColors[shape.index] || shape.color} onChange={e => change({shapeColors: {...c.shapeColors, [shape.index]: e.target.value}})}/></div>)}</div><button onClick={() => change({shapeColors: {}, preserveColors: true, hiddenShapes: []})}>Restore original shapes & colors</button></Section>
      </aside>
      <div className="lg-center"><div className="lg-viewbar"><span>LIVE PREVIEW</span><Select label="Camera projection" value={c.projection} options={[["perspective", "Perspective"], ["orthographic", "Orthographic"]]} onChange={projection => change({projection})}/><button onClick={async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else if (root.current.requestFullscreen) await root.current.requestFullscreen(); else throw Error('Fullscreen is unavailable in this browser.'); } catch (e) { setStatus(message(e)); } }}>Fullscreen</button></div>
        <div ref={host} className={'lg-viewport ' + (c.backgroundMode === 'transparent' ? 'lg-checker' : '')}>{!ready && !error && <div className="lg-loading">Preparing the 3D preview…</div>}</div>
        <div className="lg-camera" aria-label="Camera controls"><button onClick={() => engine.current?.fit()} disabled={!ready}>Fit view</button>{['front', 'back', 'left', 'right', 'top', 'perspective'].map(view => <button key={view} onClick={() => engine.current?.fit(view)} disabled={!ready}>{view[0].toUpperCase() + view.slice(1)}</button>)}<button onClick={() => engine.current?.zoom(1.2)}>Zoom in</button><button onClick={() => engine.current?.zoom(1 / 1.2)}>Zoom out</button><button onClick={() => { change({animation: 'turntable'}); play(); }} aria-pressed={playing && c.animation === 'turntable'}>Auto-rotate</button></div>
        <div className="lg-preview-footer"><span>{updating ? 'Updating geometry…' : `${triangles.toLocaleString()} triangles · ${shapes.length} shapes`}</span><span>Drag to orbit · pinch to zoom · right-drag to pan</span></div>
        {error && <div className="lg-error" role="alert">{error}</div>}
        <div className="lg-status" role="status" aria-live="polite">{status}</div>
        <div className="lg-bottom"><span>Made here. Stays here.</span><button onClick={() => open('help')}>Keyboard & help</button><button onClick={() => setTab('animation')}>Animation studio</button></div>
        <div className={'lg-animation ' + (tab === 'animation' ? 'lg-active' : '')}><h3>Put your logo in motion</h3><p className="lg-help">Animations start only when you press Play.{reduced && ' Reduced motion is enabled on your device.'}</p><Select label="Animation" value={c.animation} options={[["turntable", "360° rotation"], ["horizontal", "Horizontal rotation"], ["vertical", "Vertical rotation"], ["float", "Floating"], ["bounce", "Gentle bounce"], ["orbit", "Camera orbit"], ["reveal", "Scale reveal"]]} onChange={animation => { engine.current?.play(false, true); setPlaying(false); change({animation}); }}/>{number('duration', 'Animation duration (seconds)')}{number('speed', 'Animation speed')}{check('reverse', 'Reverse direction')}{check('loop', 'Loop animation')}<div className="lg-actions"><button disabled={!ready || !!error} onClick={() => play()}>{playing ? 'Pause' : 'Play'}</button><button disabled={!ready || !!error} onClick={() => play(true)}>Restart</button><button onClick={() => { setFormat(formats.includes('webm') ? 'webm' : 'gif'); open('export'); }}>Export animation</button></div></div>
      </div>
      <aside className={'lg-panel lg-appearance ' + (tab === 'appearance' ? 'lg-active' : '')} aria-label="Logo appearance">
        <Section title="Material studio" open><div className="lg-materials">{materials.map(m => <button key={m.id} aria-pressed={c.material === m.id} onClick={() => { change({...m.settings, material: m.id, preserveColors: false, shapeColors: {}}); event('material_selected', m.id); }}><span className="lg-swatch" style={{background: `radial-gradient(circle at 30% 25%, #ffffffdd, ${m.settings.front} 35%, #151523 95%)`}}/><span>{m.name}</span></button>)}</div><p className="lg-help">Swatches indicate color; the live preview shows the actual material. Chrome and glass use a local studio environment.</p></Section>
        <Section title="Material properties">{color('front', 'Front color')}{color('side', 'Side color')}{color('back', 'Back color')}{number('metalness', 'Metalness')}{number('roughness', 'Roughness')}{number('opacity', 'Opacity')}{number('transmission', 'Transmission')}{number('clearcoat', 'Clearcoat')}{color('emissive', 'Emissive color')}{number('emissiveIntensity', 'Emissive intensity')}<button onClick={() => { const preset = materials.find(m => m.id === c.material) || materials[9]; change(preset.settings); }}>Reset material properties</button></Section>
        <Section title="Lighting"><Select label="Lighting preset" value={c.lighting} options={lights.map(l => [l.id, l.name])} onChange={lighting => change({...lights.find(l => l.id === lighting).settings, lighting})}/>{number('ambient', 'Ambient light')}{number('key', 'Key light')}{number('fill', 'Fill light')}{number('rim', 'Rim light')}{color('lightColor', 'Light color')}{number('direction', 'Light direction (degrees)')}{number('exposure', 'Exposure')}{number('environment', 'Environment intensity')}<button onClick={() => sectionReset(['ambient', 'key', 'fill', 'rim', 'lightColor', 'direction', 'exposure', 'environment', 'lighting'])}>Reset lighting</button></Section>
        <Section title="Background & scene" open><Select label="Background style" value={c.backgroundMode} options={['solid', 'gradient', 'transparent']} onChange={backgroundMode => change({backgroundMode})}/>{color('background', 'Background color')}{c.backgroundMode === 'gradient' && color('background2', 'Gradient end color')}<div className="lg-actions"><button onClick={() => change({backgroundMode: 'solid', background: '#ffffff'})}>White</button><button onClick={() => change({backgroundMode: 'solid', background: '#000000'})}>Black</button><button onClick={() => change({backgroundMode: 'gradient', background: '#171824', background2: '#615079'})}>Studio</button></div>{check('floor', 'Show studio floor')}{check('shadows', 'Show shadows')}{check('grid', 'Show grid')}{check('wireframe', 'Wireframe')}<Select label="Preview quality" value={c.quality} options={['performance', 'balanced', 'high']} onChange={quality => change({quality})}/><p className="lg-help">Use performance mode on slower devices. Image exports always use the requested pixel size.</p></Section>
        <button className="lg-primary lg-wide" onClick={() => open('export')} disabled={!ready || !!error || updating}>Download your logo</button>
      </aside>
    </div>
    <dialog ref={dialog} className="lg-dialog" aria-labelledby="lg-dialog-title" onCancel={e => { e.preventDefault(); close(); }} onClose={() => setModal('')}><div className="lg-dialog-top"><h2 id="lg-dialog-title">{({export: 'Export your logo', project: 'Your local project', help: 'Keyboard & help', reset: 'Reset your design?', new: 'Start a new project?'})[modal]}</h2><button onClick={close} aria-label="Close dialog">Close</button></div>
      {(modal === 'reset' || modal === 'new') && <><p>This replaces your current design. You can undo this change, or save your project first.</p><div className="lg-actions"><button onClick={close}>Keep editing</button><button className="lg-primary" onClick={() => reset(modal === 'new' ? {...defaults, mode: 'text', text: ''} : defaults)}>{modal === 'new' ? 'Start new project' : 'Reset design'}</button></div></>}
      {modal === 'project' && <><p>Nothing is saved automatically. Saving here stores your outlines, text and settings on this device until you clear them. The original raster image is not saved; its applied trace is included. Other people using this browser can restore the saved project.</p><div className="lg-project-actions"><button onClick={() => project('save')}>Save locally</button><button onClick={() => project('restore')}>Restore saved project</button><button onClick={() => project('download')}>Download project JSON</button><button onClick={() => project('clear')}>Clear saved project</button></div><label className="lg-field">Import project JSON<input type="file" accept=".json,application/json" onChange={e => { project('import', e.target.files[0]); e.target.value = ''; }}/></label></>}
      {modal === 'help' && <><p>Use Ctrl/Command + Z to undo, Ctrl/Command + Shift + Z to redo, and F to fit the view. Shortcuts do not override text inputs. Escape closes dialogs.</p><p>Drag to rotate. Scroll or pinch to zoom. Right-drag or two-finger drag to pan. Camera buttons work with keyboard and touch.</p><div className="lg-actions">{[['left', -.25, 0], ['right', .25, 0], ['up', 0, .25], ['down', 0, -.25]].map(([label, x, y]) => <button key={label} onClick={() => engine.current?.pan(x, y)}>Pan {label}</button>)}</div><p>SVG strokes and text must be outlined. Simple image tracing creates a single-color silhouette, including holes; it does not reconstruct photographic detail. Text shaping is limited to supported font glyphs.</p><p>Model exports use 1 studio unit = 10 mm (GLB/glTF convert to meters). Shapes are separate solids, without a Boolean union. Inspect overlapping shapes, thin walls, bevel intersections and scale in a slicer before printing. Watertightness is not guaranteed.</p></>}
      {modal === 'export' && <ExportPanel {...{format, setFormat, formats, width, height, setWidth, setHeight, maxImage, locked, setLocked, transparent, setTransparent, quality, setQuality, busy, progress, preview, ready, error, updating, download, printReport, inspecting, inspect}} cancelInspection={() => inspectionAbort.current?.abort()} cancel={() => exportAbort.current?.abort()}/>}
      <div role="status" className="lg-status">{status}</div>
    </dialog>
  </section>;
}
