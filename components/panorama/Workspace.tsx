'use client';
import {useCallback, useEffect, useRef, useState} from 'react';
import {trackDownload} from '../../lib/analytics.mjs';
import {DEFAULT_CAMERA, PROJECTIONS, PanoramaError, clamp, exportSize, sanitizeCamera, suitability, type CameraState, type ImageInfo, type Projection} from '../../lib/panorama/model';
import {illustratedSample, prepareImage} from '../../lib/panorama/images';
import type {PanoramaEngine} from './engine';

const samples = [
  {id: 'kloofendal_48d_partly_cloudy', name: 'Kloofendal hills', category: 'Nature'},
  {id: 'entrance_hall', name: 'Entrance hall', category: 'Architecture'},
  {id: 'modern_buildings_2', name: 'Modern courtyard', category: 'Urban'},
];
type MotionEventClass = typeof DeviceOrientationEvent & {requestPermission?: () => Promise<string>};
export default function Workspace() {
  const host = useRef<HTMLDivElement>(null), area = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), fullButton = useRef<HTMLButtonElement>(null);
  const engine = useRef<PanoramaEngine | null>(null), initializing = useRef<Promise<PanoramaEngine> | null>(null), sequence = useRef(0), mounted = useRef(true), abort = useRef<AbortController | null>(null), motionCleanup = useRef<(() => void) | null>(null);
  const decodeQueue = useRef<Promise<void>>(Promise.resolve());
  const [camera, setCamera] = useState<CameraState>({...DEFAULT_CAMERA}), [info, setInfo] = useState<ImageInfo | null>(null), [error, setError] = useState(''), [status, setStatus] = useState(''), [busy, setBusy] = useState(false), [drag, setDrag] = useState(false), [lost, setLost] = useState(false), [exporting, setExporting] = useState(false);
  const [motionSupported, setMotionSupported] = useState(false), [motion, setMotion] = useState(false), [fullscreenSupported, setFullscreenSupported] = useState(false), [fullscreen, setFullscreen] = useState(false), [exportLimit, setExportLimit] = useState(4096), [viewport, setViewport] = useState({width: 0, height: 0});
  const [format, setFormat] = useState<'png' | 'jpeg'>('png'), [quality, setQuality] = useState(.92), [preset, setPreset] = useState('viewport'), [width, setWidth] = useState(1920), [height, setHeight] = useState(1080), [lock, setLock] = useState(true);
  const ready = !!info && !lost;
  const fullscreenToggle = useCallback(async () => {
    try {if (document.fullscreenElement) await document.exitFullscreen(); else await area.current?.requestFullscreen();}
    catch {setError('Fullscreen is unavailable in this browser or embedding context. Use the normal viewer or open the page in a standalone browser tab.');}
  }, []);
  useEffect(() => {
    mounted.current = true;
    setFullscreenSupported(!!document.fullscreenEnabled);
    const permission = 'DeviceOrientationEvent' in window && typeof (DeviceOrientationEvent as MotionEventClass).requestPermission === 'function';
    setMotionSupported(window.isSecureContext && permission);
    const detect = (e: DeviceOrientationEvent) => {if (e.alpha !== null && e.beta !== null && e.gamma !== null) setMotionSupported(window.isSecureContext);};
    window.addEventListener('deviceorientation', detect, {passive: true});
    const full = () => {const active = document.fullscreenElement === area.current; setFullscreen(active); if (active) host.current?.querySelector('canvas')?.focus(); else fullButton.current?.focus();};
    document.addEventListener('fullscreenchange', full);
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const reduce = () => {if (media.matches && engine.current) {const next = {...engine.current.getState(), auto: false}; engine.current.update(next); setCamera(next);}};
    media.addEventListener('change', reduce);
    const observer = new ResizeObserver(() => {requestAnimationFrame(() => {if (mounted.current && engine.current) setViewport(engine.current.getViewport());});});
    if (host.current) observer.observe(host.current);
    return () => {mounted.current = false; sequence.current++; abort.current?.abort(); motionCleanup.current?.(); observer.disconnect(); media.removeEventListener('change', reduce); window.removeEventListener('deviceorientation', detect); document.removeEventListener('fullscreenchange', full); engine.current?.dispose(); engine.current = null; initializing.current = null;};
  }, []);
  async function ensureEngine() {
    if (engine.current) return engine.current;
    if (!initializing.current) initializing.current = import('./engine').then(({createPanorama}) => {
      if (!mounted.current || !host.current) throw new PanoramaError('Workspace closed.');
      try {
        const next = createPanorama(host.current, {camera: setCamera, context: value => {setLost(value); setStatus(value ? '' : 'Graphics restored. You can continue exploring.');}, fullscreen: () => {void fullscreenToggle();}});
        engine.current = next; setExportLimit(next.capabilities.exportEdge); setViewport(next.getViewport()); return next;
      } catch {throw new PanoramaError('WebGL graphics could not start. Enable hardware acceleration, close other graphics-heavy tabs, or try another browser, then select your image again.');}
    }).finally(() => {initializing.current = null;});
    return initializing.current;
  }
  function cancel() {sequence.current++; abort.current?.abort(); setBusy(false); setStatus('Image loading cancelled. You can choose another image.');}
  async function load(source: File | string) {
    const id = ++sequence.current; abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    setError(''); setBusy(true); setStatus(typeof source === 'string' ? 'Loading sample panorama…' : 'Checking image and preparing graphics…');
    let bitmap: ImageBitmap | null = null;
    try {
      const renderer = await ensureEngine(); if (id !== sequence.current) return;
      let file: File;
      if (source === 'illustration') file = await illustratedSample();
      else if (typeof source === 'string') {
        const response = await fetch(`/panoramas/${source}.jpg`, {signal: controller.signal});
        if (!response.ok) throw new PanoramaError('The sample could not be loaded. Check your connection and try again, or choose a local image.');
        file = new File([await response.blob()], `${samples.find(s => s.id === source)?.name || 'Sample'}.jpg`, {type: 'image/jpeg'});
      } else file = source;
      if (id !== sequence.current) return;
      setStatus(file.size > 10 * 1024 * 1024 ? 'Decoding a large image locally. This may take a moment…' : 'Decoding image locally…');
      // Serialize decoding so rapid large-file selections cannot allocate several rasters at once.
      const preparation = decodeQueue.current.then(() => id === sequence.current && mounted.current ? prepareImage(file, renderer.capabilities.textureEdge, renderer.capabilities.texturePixels) : null);
      decodeQueue.current = preparation.then(() => {}, () => {});
      const prepared = await preparation; if (!prepared) return; bitmap = prepared.bitmap;
      if (id !== sequence.current || !mounted.current) return;
      setStatus('Preparing panorama texture…');
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      if (id !== sequence.current || !mounted.current) return;
      renderer.load(bitmap, prepared.info.metadata); bitmap = null; motionCleanup.current?.(); setInfo(prepared.info); setMotion(false); setViewport(renderer.getViewport()); setStatus('Image ready. Drag the view to explore.');
    } catch (e) {if (id === sequence.current && mounted.current) {setError(e instanceof PanoramaError ? e.message : 'This image could not be opened. Check your connection for samples, or re-export your local image as JPEG, PNG or WebP and try again.'); setStatus('');}}
    finally {bitmap?.close(); if (id === sequence.current && mounted.current) setBusy(false);}
  }
  function change(patch: Partial<CameraState>) {const next = sanitizeCamera({...engine.current?.getState() || camera, ...patch}); engine.current?.update(next); setCamera(next);}
  function remove(reset = false) {cancel(); motionCleanup.current?.(); engine.current?.clear(); setInfo(null); setMotion(false); setError(''); setStatus('Choose an image or try a sample panorama.'); if (reset) {setFormat('png'); setQuality(.92); setPreset('viewport'); setWidth(1920); setHeight(1080); setLock(true);} }
  async function toggleMotion() {
    motionCleanup.current?.();
    if (motion) {engine.current?.motion(false); setMotion(false); return;}
    const id = sequence.current;
    try {
      const eventClass = DeviceOrientationEvent as MotionEventClass;
      if (eventClass.requestPermission && await eventClass.requestPermission() !== 'granted') throw new PanoramaError('Device motion permission was denied. Enable it in browser settings or keep exploring with touch controls.');
      if (!mounted.current || !engine.current || id !== sequence.current) return;
      let received = false;
      const detect = (e: DeviceOrientationEvent) => {if (e.alpha !== null && e.beta !== null && e.gamma !== null) received = true;};
      window.addEventListener('deviceorientation', detect);
      engine.current.motion(true); setMotion(true); change({auto: false});
      const timer = setTimeout(() => {window.removeEventListener('deviceorientation', detect); if (!received && mounted.current) {engine.current?.motion(false); setMotion(false); setError('No motion sensor data arrived. This device may not have a sensor, or browser settings may block it. Touch controls are still available.');}}, 3000);
      motionCleanup.current = () => {clearTimeout(timer); window.removeEventListener('deviceorientation', detect);};
    } catch (e) {setError(e instanceof PanoramaError ? e.message : 'Motion controls could not start. Check browser permissions or continue with touch controls.');}
  }
  async function download() {
    if (!engine.current || exporting) return;
    setError(''); setExporting(true); setStatus('Rendering screenshot…');
    try {
      const size = preset === 'viewport' ? engine.current.getViewport() : {width, height};
      exportSize(size.width, size.height, exportLimit);
      const blob = await engine.current.capture(size.width, size.height, format, quality);
      if (!mounted.current) return;
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = `threemelo-panorama-view-${size.width}x${size.height}.${format === 'jpeg' ? 'jpg' : 'png'}`;
      document.body.append(a); trackDownload(a.download); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000); setStatus('Screenshot downloaded. Your original image is unchanged.');
    } catch (e) {if (mounted.current) setError(e instanceof PanoramaError ? e.message : 'Screenshot export failed. Try a smaller size and export again.');}
    finally {if (mounted.current) setExporting(false);}
  }
  const projection = PROJECTIONS[camera.mode];
  const sliders: {key: 'yaw' | 'pitch' | 'fov' | 'speed'; label: string; min: number; max: number; unit: string}[] = [
    {key: 'yaw', label: 'Yaw', min: -180, max: 180, unit: '°'}, {key: 'pitch', label: 'Pitch', min: -90, max: 90, unit: '°'},
    {key: 'fov', label: 'Field of view', min: projection.min, max: projection.max, unit: '°'}, {key: 'speed', label: 'Rotation speed', min: -30, max: 30, unit: '°/s'},
  ];
  return <section className="pano-studio" aria-label="Panorama workspace" onDragOver={e => {e.preventDefault(); setDrag(true);}} onDragLeave={e => {if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false);}} onDrop={e => {e.preventDefault(); setDrag(false); const file = e.dataTransfer.files[0]; if (file) void load(file);}}>
    <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={e => {const file = e.target.files?.[0]; e.target.value = ''; if (file) void load(file);}}/>
    <aside className="pano-controls" aria-label="Panorama settings">
      <div className="pano-section"><p className="pano-eyebrow">YOUR PANORAMA</p><button className="button pano-wide" onClick={() => input.current?.click()}>{info ? 'Replace image' : 'Browse image'}</button><p className="pano-small">Drop a JPG, PNG or WebP anywhere in this workspace.<br/>Up to 50 MB · 64 megapixels</p><div className="pano-row"><button disabled={!info && !busy} onClick={() => remove()}>Remove image</button><button onClick={() => remove(true)}>Reset workspace</button></div></div>
      <div className="pano-section"><label className="pano-field">Projection<select aria-label="Projection" value={camera.mode} disabled={!ready} onChange={e => {const mode = e.target.value as Projection; change({mode, fov: PROJECTIONS[mode].initial});}}>{Object.entries(PROJECTIONS).map(([key, value]) => <option key={key} value={key}>{value.name}</option>)}</select></label><p className="pano-small">{projection.description}</p><label className="pano-check"><input type="checkbox" checked={camera.auto} disabled={!ready || motion} onChange={e => change({auto: e.target.checked})}/>Auto rotate</label><p className="pano-small">Pauses while dragging; resumes after a moment. Rotation starts only when you enable it.</p></div>
      <details className="pano-section"><summary>Advanced camera settings</summary>{sliders.map(({key, label, min, max, unit}) => <div className="pano-slider" key={key}><label htmlFor={`pano-${key}`}>{label} <output>{Math.round(camera[key])}{unit}</output></label><input id={`pano-${key}`} type="range" min={min} max={max} step="1" value={camera[key]} disabled={!ready} onChange={e => change({[key]: Number(e.target.value)})}/><label className="pano-number">{label} value<input aria-label={`${label} value`} type="number" min={min} max={max} value={Math.round(camera[key])} disabled={!ready} onChange={e => change({[key]: clamp(Number(e.target.value), min, max)})}/></label></div>)}<p className="pano-small">Negative speed rotates left; positive rotates right. Field of view is vertical. Little planet pitch is relative to the ground.</p>{motionSupported ? <button disabled={!ready} aria-pressed={motion} onClick={() => {void toggleMotion();}}>{motion ? 'Disable device motion' : 'Enable device motion'}</button> : <p className="pano-small">Motion controls appear when a supported sensor or permission request is available. Mouse, keyboard and touch controls remain available.</p>}</details>
      <details className="pano-section"><summary>Image information</summary>{info ? <><dl className="pano-info"><div><dt>File</dt><dd>{info.name}</dd></div><div><dt>Format / size</dt><dd>{info.format} · {(info.bytes / 1024 / 1024).toFixed(2)} MB</dd></div><div><dt>Original dimensions</dt><dd>{info.width} × {info.height}</dd></div><div><dt>EXIF orientation</dt><dd>{info.orientation === 1 ? 'Standard' : `${info.orientation} · applied by browser`}</dd></div><div><dt>Aspect ratio</dt><dd>{(info.width / info.height).toFixed(2)}:1</dd></div><div><dt>Resolution</dt><dd>{(info.width * info.height / 1e6).toFixed(2)} MP</dd></div><div><dt>Rendered texture</dt><dd>{info.renderedWidth} × {info.renderedHeight}</dd></div><div><dt>Current projection</dt><dd>{projection.name}</dd></div>{info.metadata && <><div><dt>GPano full sphere</dt><dd>{info.metadata.fullWidth} × {info.metadata.fullHeight}</dd></div><div><dt>GPano crop / offset</dt><dd>{info.metadata.cropWidth} × {info.metadata.cropHeight} / {info.metadata.left}, {info.metadata.top}</dd></div><div><dt>Initial heading / pitch</dt><dd>{info.metadata.heading}° / {info.metadata.pitch}°</dd></div></>}</dl><p className="pano-small">{suitability(info.width, info.height, info.metadata)}</p></> : <p className="pano-small">Choose an image to see its dimensions and rendering details.</p>}</details>
      <details className="pano-section"><summary>Keyboard & touch shortcuts</summary><p id="panorama-keyboard-help" className="pano-small">Focus the panorama first. Arrow keys rotate, + and − zoom, R resets the camera, F toggles fullscreen and Escape exits fullscreen. Drag with one finger to look around; pinch with two fingers to zoom. These shortcuts only apply inside the canvas.</p></details>
      <p className="pano-privacy">Local processing · No account · Free to use</p>
    </aside>
    <div className="pano-workspace" ref={area}>
      <div className="pano-toolbar"><span className="pano-filename">{info ? info.name : 'A new perspective starts here'}</span><div className="pano-row"><button disabled={!ready} onClick={() => engine.current?.reset()}>Reset view</button><button ref={fullButton} disabled={!ready || !fullscreenSupported} title={!fullscreenSupported ? 'Fullscreen is not supported by this browser' : undefined} onClick={() => {void fullscreenToggle();}}>{fullscreen ? 'Exit fullscreen' : 'Fullscreen'}</button><button className="pano-mobile-open" onClick={() => input.current?.click()}>Open image</button></div></div>
      <div className={`pano-stage${drag ? ' pano-drag' : ''}`}>
        <div ref={host} className="pano-canvas" hidden={!info}/>
        {!info && <div className="pano-empty"><div className="pano-orbit" aria-hidden="true"><span>360°</span></div><p className="pano-eyebrow">LOOK AROUND. DISCOVER MORE.</p><h3>Step inside your panorama</h3><p>Drop your 360° photo here, or explore a sample.<br/>Your images stay in your browser.</p><div className="pano-row"><button className="button" onClick={() => input.current?.click()}>Choose image</button><button onClick={() => {void load(samples[0].id);}}>Try sample panorama</button></div><p className="pano-small">JPEG, PNG & WebP · 50 MB maximum</p></div>}
        {lost && <div className="pano-recovery" role="alert"><strong>Graphics context interrupted</strong><p>Your browser may be low on graphics memory. Close other graphics-heavy tabs and wait for recovery. If the view does not return, reload this page and select your image again.</p><button onClick={() => {remove(); engine.current?.dispose(); engine.current = null; setLost(false);}}>Restart graphics</button></div>}
        {drag && <div className="pano-drop-overlay">Drop to open your panorama</div>}
      </div>
      <div className="pano-viewbar"><span>Drag to explore · Scroll or pinch to zoom</span><div className="pano-row"><button aria-label="Zoom in" disabled={!ready} onClick={() => engine.current?.zoom(-5)}>+</button><output aria-label="Current field of view">{Math.round(camera.fov)}°</output><button aria-label="Zoom out" disabled={!ready} onClick={() => engine.current?.zoom(5)}>−</button></div></div>
      <div className="pano-messages"><p role="status" aria-live="polite">{status || 'Choose a local image or explore one of the samples below.'}</p>{busy && <button onClick={cancel}>Cancel loading</button>}{error && <p role="alert" className="pano-error">{error}</p>}{info && <p className="pano-small">{suitability(info.width, info.height, info.metadata)}{(info.width !== info.renderedWidth || info.height !== info.renderedHeight) && ` Rendered at ${info.renderedWidth} × ${info.renderedHeight} to fit this device’s graphics budget. The original file is unchanged.`}</p>}</div>
      <details className="pano-export" open><summary>Capture this view</summary><div className="pano-export-grid"><label className="pano-field">Image format<select aria-label="Image format" value={format} onChange={e => setFormat(e.target.value as 'png' | 'jpeg')}><option value="png">PNG</option><option value="jpeg">JPEG</option></select></label><label className="pano-field">Export size<select aria-label="Export size" value={preset} onChange={e => {setPreset(e.target.value); if (/^\d/.test(e.target.value)) {const [w, h] = e.target.value.split('x').map(Number); setWidth(w); setHeight(h);}}}><option value="viewport">Current viewport{viewport.width > 0 ? ` (${viewport.width} × ${viewport.height})` : ''}</option>{[[1280, 720], [1920, 1080], [2560, 1440], [3840, 2160]].map(([w, h]) => <option key={w} value={`${w}x${h}`} disabled={w > exportLimit || h > exportLimit}>{w} × {h}</option>)}<option value="custom">Custom dimensions</option></select></label>{preset === 'custom' && <><label className="pano-field">Export width<input type="number" min="64" max={exportLimit} value={width} onChange={e => {const w = Number(e.target.value); setWidth(w); if (lock) setHeight(Math.round(w * height / Math.max(1, width)));}}/></label><label className="pano-field">Export height<input type="number" min="64" max={exportLimit} value={height} onChange={e => {const h = Number(e.target.value); setHeight(h); if (lock) setWidth(Math.round(h * width / Math.max(1, height)));}}/></label><label className="pano-check"><input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)}/>Lock aspect ratio</label></>}{format === 'jpeg' && <label className="pano-field">JPEG quality: {Math.round(quality * 100)}%<input type="range" min=".1" max="1" step=".01" value={quality} onChange={e => setQuality(Number(e.target.value))}/></label>}<button className="button" disabled={!ready || busy || exporting} onClick={() => {void download();}}>{exporting ? 'Exporting…' : 'Download screenshot'}</button></div><p className="pano-small">No controls or watermarks. A different aspect ratio reveals more or less of the scene horizontally; it does not stretch the image.</p></details>
    </div>
    <div className="pano-samples"><div><h3>Explore somewhere new</h3><p className="pano-small">Full spherical photos · Loaded only when selected</p></div><div className="pano-sample-grid">{samples.map(sample => <button key={sample.id} onClick={() => {void load(sample.id);}}><img src={`/panoramas/${sample.id}-thumb.webp`} width="320" height="160" alt="" loading="lazy"/><span><small>{sample.category}</small><strong>{sample.name}</strong></span></button>)}</div><p className="pano-small">Sample photography: <a href="https://polyhaven.com/license" target="_blank" rel="noreferrer">Poly Haven, CC0</a>. <button className="pano-link" onClick={() => {void load('illustration');}}>Open illustrated mountain demo</button></p></div>
  </section>;
}
