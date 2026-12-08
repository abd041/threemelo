'use client';
import { useState, useEffect, useRef } from 'react';
import type { CostInput, MaterialRow } from '../../lib/print-cost/types.ts';
import type { ImportResult } from '../../lib/print-cost/import.ts';
import { solidWeight, MAX_FILE_BYTES } from '../../lib/print-cost/import.ts';
import { materials } from '../../lib/print-cost/presets.ts';
import { NumberField, SelectField } from './Fields.tsx';
export default function ImportPanel({ input, onApply }: { input: CostInput; onApply: (patch: Partial<CostInput>, message: string) => void }) {
  const [result, setResult] = useState<ImportResult | null>(null), [name, setName] = useState(''), [size, setSize] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState(''), [unit, setUnit] = useState<'mm' | 'cm' | 'in'>('mm'), [density, setDensity] = useState(1.24), [fraction, setFraction] = useState(1), [drag, setDrag] = useState(false);
  const worker = useRef<Worker | null>(null), sequence = useRef(0), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function stop() { sequence.current++; worker.current?.terminate(); worker.current = null; if (timer.current) clearTimeout(timer.current); }
  useEffect(() => () => { sequence.current++; worker.current?.terminate(); if (timer.current) clearTimeout(timer.current); }, []);
  function clear() { stop(); setBusy(false); setResult(null); setName(''); setError(''); }
  async function load(file?: File) {
    if (!file) return; stop(); const id = sequence.current; setBusy(false); setResult(null); setError(''); setName(file.name); setSize(file.size);
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['stl', 'gcode', 'gco', 'g'].includes(extension) || file.size > MAX_FILE_BYTES || !file.size) { setError('Choose a non-empty STL or plain-text G-code file up to 50 MiB. Binary G-code and archives are unsupported.'); return; }
    setBusy(true);
    try {
      const buffer = await file.arrayBuffer(); if (id !== sequence.current) return;
      const w = new Worker(new URL('./import-worker.ts', import.meta.url), { type: 'module' }); worker.current = w;
      const finish = () => { w.terminate(); if (timer.current) clearTimeout(timer.current); setBusy(false); };
      w.onmessage = (event: MessageEvent<{ result?: ImportResult; error?: string }>) => { if (id !== sequence.current) return; finish(); setResult(event.data.result || null); setError(event.data.error || ''); };
      w.onerror = () => { if (id === sequence.current) { finish(); setError('File processing failed. Try a smaller file or enter slicer values manually.'); } };
      timer.current = setTimeout(() => { if (id === sequence.current) { stop(); setBusy(false); setError('Processing timed out. Use a smaller mesh or slicer weight.'); } }, 30000);
      w.postMessage({ buffer, extension }, [buffer]);
    } catch (e) { if (id === sequence.current) { setBusy(false); setError(e instanceof Error ? e.message : 'Cannot read this file.'); } }
  }
  let grams: number | null = null;
  if (result?.kind === 'stl') { try { grams = solidWeight(result.volume, unit, density, fraction); if (grams > 1e6) grams = null; } catch { /* Keep application unavailable until valid. */ } }
  function applyGcode() {
    if (result?.kind !== 'gcode') return;
    const patch: Partial<CostInput> = {};
    if (result.seconds !== undefined) { patch.hours = Math.floor(result.seconds / 3600); patch.minutes = (result.seconds % 3600) / 60; }
    const complete = result.filaments.length > 0 && result.filaments.every(f => f.grams !== undefined);
    if (complete) patch.materials = result.filaments.map((f, i): MaterialRow => {
      const old = input.materials[i] || input.materials[0], preset = materials.find(m => m.name.toLowerCase() === f.material?.toLowerCase());
      return { id: `import-${i}`, material: f.material || old.material, color: old.color, grams: f.grams!, priceKg: old.priceKg, density: f.density || preset?.density || old.density, extraGrams: 0 };
    });
    patch.materialScope = 'job'; patch.durationScope = 'job'; patch.fullLastMaterial = true; patch.lastJobMinutes = 0;
    onApply(patch, 'Imported fields applied per print job. Review items per job, filament prices and any waste allowance. Slicer usage may already include supports and purge; those extra grams were reset. Missing fields were preserved.');
  }
  return <section className="pc-import" aria-labelledby="pc-import-title" aria-busy={busy}>
    <h2 id="pc-import-title">Start with your print file</h2><p>Files stay on your device. Review the extracted values before applying them; every applied input remains editable.</p>
    <div className={`pc-drop ${drag ? 'pc-drag' : ''}`} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); void load(e.dataTransfer.files[0]); }}>
      <label htmlFor="pc-file">Choose or drop STL / G-code</label><input id="pc-file" type="file" accept=".stl,.gcode,.gco,.g" onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }}/><small>50 MiB maximum · STL up to 100,000 triangles · text G-code only</small>
    </div>
    {name && <div className="pc-file-info"><span>{name} · {(size / 1024).toFixed(1)} KiB</span><button onClick={clear}>{busy ? 'Cancel processing' : 'Clear file'}</button></div>}
    {busy && <p role="status">Processing locally…</p>}{error && <p className="pc-error" role="alert">{error}</p>}
    {result?.kind === 'stl' && <div className="pc-import-review"><h3>Review geometry</h3><p>{result.encoding} STL · {result.triangles.toLocaleString('en-US')} triangles</p><div className="pc-grid"><SelectField label="Original STL units" value={unit} onChange={v => setUnit(v as typeof unit)}><option value="mm">Millimeters</option><option value="cm">Centimeters</option><option value="in">Inches</option></SelectField><NumberField label="STL density (g/cm³)" min={.01} max={30} value={density} onChange={setDensity}/></div>
      <p>Dimensions: {result.dimensions.map(n => n.toFixed(3)).join(' × ')} {unit}<br/>Enclosed volume: {(result.volume * ({ mm: .001, cm: 1, in: 16.387064 }[unit])).toLocaleString('en-US', { maximumFractionDigits: 4 })} cm³</p>
      <p>{result.warning}</p><p className="pc-callout">STL has no inherent units, infill, walls, supports or print time. Solid weight is a geometry estimate, not sliced filament consumption. Use slicer grams whenever possible.</p>
      <details><summary>Optional approximate material fraction</summary><p>This scales the entire enclosed volume by a user assumption about all printed material. It is not an infill setting and does not model walls or supports.</p><NumberField label="Assumed material fraction (%)" value={fraction} min={.001} max={1} percent onChange={setFraction}/></details>
      <p><strong>{grams === null ? 'Enter valid density and fraction; maximum weight is 1,000,000 g.' : `${grams.toFixed(3)} g ${fraction === 1 ? 'estimated solid weight' : 'assumption-based weight'}`}</strong></p>
      <button className="pc-primary" disabled={grams === null} onClick={() => { if (grams !== null) onApply({ materials: [{ ...input.materials[0], grams, density, extraGrams: 0 }, ...input.materials.slice(1)], materialScope: 'item' }, 'STL estimate applied to material row 1, per item. Other rows and print duration were preserved. Replace the estimate with slicer grams for pricing.'); }}>Use estimated weight</button>
    </div>}
    {result?.kind === 'gcode' && <div className="pc-import-review"><h3>Review G-code metadata</h3><p>Source: {result.slicer}<br/>Slicer-reported duration: {result.seconds === undefined ? 'Unavailable — current time will be preserved' : `${(result.seconds / 3600).toFixed(3)} hours`}</p>
      {result.filaments.map(f => <div className="pc-import-material" key={f.extruder}><strong>Extruder {f.extruder}{f.material ? ` · ${f.material}` : ''}</strong><p>{f.grams === undefined ? 'Weight unavailable' : `${f.grams.toFixed(3)} g`} — {f.source}</p><small>{[f.lengthMm !== undefined ? `${f.lengthMm.toFixed(2)} mm filament` : '', f.volumeCm3 !== undefined ? `${f.volumeCm3.toFixed(3)} cm³` : '', f.density ? `${f.density} g/cm³` : '', f.diameter ? `${f.diameter} mm diameter` : ''].filter(Boolean).join(' · ')}</small></div>)}
      {result.warnings.length > 0 && <ul>{result.warnings.map(w => <li key={w}>{w}</li>)}</ul>}<p>Each file describes one print job. Set how many items that job makes after applying. Missing or incomplete material data never replaces your existing rows.</p>
      <button className="pc-primary" onClick={applyGcode} disabled={result.seconds === undefined && !result.filaments.some(f => f.grams !== undefined)}>Apply available metadata</button>
    </div>}
    <p className="pc-hint">Verified comment formats: PrusaSlicer, Cura, OrcaSlicer and Bambu Studio. Availability varies with export settings. No movement-based time prediction and no G-code execution.</p>
  </section>;
}
