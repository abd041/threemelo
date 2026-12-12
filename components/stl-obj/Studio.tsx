'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import {
  defaults,
  factor,
  validate,
  units,
  preset,
  safeName,
  uniqueNames,
} from '../../lib/stl-obj/settings.ts';
import type { Settings, Unit, Vec3 } from '../../lib/stl-obj/settings.ts';
import type { Inspection } from '../../lib/stl-obj/geometry.ts';
import type { Request, Response, Result } from '../../lib/stl-obj/protocol.ts';
import Boundary from './Boundary';
import { trackDownload } from '../../lib/analytics.mjs';
const Preview = dynamic(() => import('./Preview'), {
  ssr: false,
  loading: () => (
    <div className="so-empty" role="status">
      Loading interactive preview…
    </div>
  ),
});
type Row = {
  id: number;
  file: File;
  status: string;
  error?: string;
  inspection?: Inspection;
  result?: Result;
  override?: Settings;
  dirty?: boolean;
};
const number = (n: number) =>
  Number(n.toPrecision(7)).toLocaleString('en-US', { maximumSignificantDigits: 7 });
const bytes = (n: number) =>
  n < 1024 ? n + ' B' : number(n / (n >= 1048576 ? 1048576 : 1024)) + (n >= 1048576 ? ' MiB' : ' KiB');
const dimensions = (p: number[]) => p.map(number).join(' × ');
export default function Studio() {
  const [rows, setRows] = useState<Row[]>([]),
    [selected, setSelected] = useState<number | null>(null),
    [shared, setShared] = useState(defaults),
    [advanced, setAdvanced] = useState(false),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState('Ready for your first model.'),
    [error, setError] = useState(''),
    [drag, setDrag] = useState(false),
    [tab, setTab] = useState('original'),
    [sample, setSample] = useState('Cube');
  const selectedRef = useRef(selected),
    processing = useRef(false);
  selectedRef.current = selected;
  const next = useRef(0),
    input = useRef<HTMLInputElement>(null),
    worker = useRef<Worker | null>(null),
    rejectTask = useRef<((reason: Error) => void) | null>(null),
    generation = useRef(0),
    urls = useRef(new Map<string, ReturnType<typeof setTimeout>>()),
    mounted = useRef(true),
    active = useRef<number | null>(null);
  const row = rows.find((r) => r.id === selected),
    settings = row?.override || shared;
  let settingsError = '';
  try {
    validate(settings);
  } catch (e) {
    settingsError = (e as Error).message;
  }
  function patch(id: number, change: Partial<Row>) {
    setRows((list) => list.map((r) => (r.id === id ? { ...r, ...change } : r)));
  }
  function stop() {
    generation.current++;
    worker.current?.terminate();
    worker.current = null;
    rejectTask.current?.(Error('Cancelled'));
    rejectTask.current = null;
  }
  useEffect(() => {
    mounted.current = true;
    const localUrls = urls.current;
    return () => {
      mounted.current = false;
      stop();
      for (const [url, timer] of localUrls) {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
      }
      localUrls.clear();
    };
  }, []);
  function task(request: Request, id: number | null): Promise<Response> {
    return new Promise((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout>;
      const cleanup = () => {
        clearTimeout(timer);
        w.onmessage = null;
        w.onerror = null;
        w.onmessageerror = null;
        w.terminate();
        if (worker.current === w) worker.current = null;
        rejectTask.current = null;
      };
      let w: Worker;
      try {
        w = new Worker(new URL('./worker.ts', import.meta.url));
        worker.current = w;
      } catch {
        reject(Error('A browser worker could not start. Reload or use a supported browser.'));
        return;
      }
      rejectTask.current = (e) => {
        cleanup();
        reject(e);
      };
      timer = setTimeout(() => {
        cleanup();
        reject(Error('Processing exceeded two minutes. Try a smaller mesh or a device with more memory.'));
      }, 120000);
      w.onmessage = ({ data }: { data: Response }) => {
        if (worker.current !== w) return;
        if (data.kind === 'progress') {
          setStatus(data.stage + (id === null ? '' : ' · ' + request.kind));
          if (id !== null) patch(id, { status: data.stage });
          return;
        }
        cleanup();
        if (data.kind === 'error') reject(Error(data.message));
        else resolve(data);
      };
      w.onerror = () => {
        cleanup();
        reject(Error('Processing failed. Try a smaller file or a device with more memory.'));
      };
      w.onmessageerror = () => {
        cleanup();
        reject(Error('The browser could not transfer the result. Try a smaller file.'));
      };
      try {
        w.postMessage(request);
      } catch {
        cleanup();
        reject(Error('The browser could not start this operation. Retry with a smaller file.'));
      }
    });
  }
  async function process(list: Row[], kind: 'inspect' | 'convert', topology = false) {
    if (processing.current) return;
    processing.current = true;
    const token = ++generation.current;
    setBusy(true);
    setError('');
    for (const item of list) {
      if (token !== generation.current) break;
      active.current = item.id;
      if (selectedRef.current === item.id && kind === 'convert') setTab('original');
      patch(item.id, {
        error: undefined,
        status: 'Reading',
        ...(kind === 'convert' ? { result: undefined } : {}),
      });
      try {
        const response = await task(
          {
            kind,
            file: item.file,
            settings: item.override || shared,
            topology: topology || !!item.inspection?.input.health,
          },
          item.id,
        );
        if (token !== generation.current || !mounted.current) break;
        if (response.kind === 'inspection') {
          patch(item.id, {
            inspection: response.inspection,
            status: item.result ? 'Completed' : 'Ready',
            dirty: false,
          });
          if (item.dirty && selectedRef.current === item.id && !topology) setTab('configured');
        }
        if (response.kind === 'result') {
          patch(item.id, {
            inspection: response.inspection,
            result: response.result,
            status: 'Completed',
            dirty: false,
          });
          if (list.length === 1 && selectedRef.current === item.id) setTab('converted');
        }
      } catch (e) {
        if (token !== generation.current) break;
        patch(item.id, { status: 'Failed', error: (e as Error).message });
      }
    }
    if (token === generation.current && mounted.current) {
      processing.current = false;
      setBusy(false);
      active.current = null;
      setStatus(
        kind === 'convert'
          ? 'Processing finished. Review each file’s result.'
          : 'Inspection finished. Configure or convert your models.',
      );
    }
  }
  function add(files: File[]) {
    if (processing.current) return;
    const added = files.map((file) => ({ id: ++next.current, file, status: 'Queued' }) as Row);
    if (!added.length) return;
    setError('');
    setRows((list) => [...list, ...added]);
    setSelected(added[0].id);
    setTab('original');
    void process(added, 'inspect');
  }
  async function trySample() {
    if (processing.current) return;
    processing.current = true;
    setBusy(true);
    setError('');
    setStatus('Preparing sample…');
    const token = ++generation.current;
    try {
      const { sampleFile } = await import('../../lib/stl-obj/samples.ts');
      if (token !== generation.current || !mounted.current) return;
      const file = sampleFile(sample);
      processing.current = false;
      setBusy(false);
      add([file]);
    } catch {
      if (token === generation.current && mounted.current) {
        processing.current = false;
        setBusy(false);
        setError('The sample could not load. Please retry or choose a local STL file.');
      }
    }
  }

  function change(nextSettings: Settings) {
    if (row?.override) {
      patch(row.id, { override: nextSettings, result: undefined, dirty: true, status: 'Ready' });
    } else {
      setShared(nextSettings);
      setRows((list) =>
        list.map((r) =>
          r.override
            ? r
            : { ...r, result: undefined, dirty: true, status: r.inspection ? 'Ready' : r.status },
        ),
      );
    }
    setTab('original');
  }
  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    change({ ...settings, [key]: value });
  }
  function cancel() {
    const id = active.current;
    stop();
    processing.current = false;
    if (id !== null) patch(id, { status: 'Cancelled' });
    active.current = null;
    setBusy(false);
    setStatus('Cancelled. Your files remain available for retry.');
  }
  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = name;
    trackDownload(a.download);
    a.click();
    urls.current.set(
      url,
      setTimeout(() => {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
      }, 30000),
    );
  }
  const completed = rows.filter((r) => r.result),
    outName = (r: Row) => safeName(r.result?.settings.filename || r.file.name);
  async function zip() {
    if (processing.current || !completed.length) return;
    processing.current = true;
    setBusy(true);
    setError('');
    active.current = null;
    const token = ++generation.current;
    try {
      const names = uniqueNames(completed.map(outName)),
        response = await task(
          { kind: 'zip', files: completed.map((r, i) => ({ name: names[i], blob: r.result!.blob })) },
          null,
        );
      if (token === generation.current && response.kind === 'zip') {
        download(response.blob, 'threemelo-obj-files.zip');
        setStatus('ZIP ready: ' + completed.length + ' successful outputs.');
      }
    } catch (e) {
      if (token === generation.current) setError((e as Error).message);
    } finally {
      if (token === generation.current) {
        processing.current = false;
        setBusy(false);
      }
    }
  }
  function report() {
    if (!row?.result) return;
    const { blob, preview, ...data } = row.result;
    void preview;
    download(
      new Blob(
        [
          JSON.stringify(
            {
              source: { name: row.file.name, bytes: row.file.size },
              ...data,
              outputBytes: blob.size,
              diagnostics: row.inspection?.input,
              volumeCaveat:
                'Topology-qualified estimate only; self-intersections, shell overlaps and cavities are not tested.',
            },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
      safeName(row.file.name, 'json'),
    );
  }
  const m = row?.inspection?.input,
    result = row?.result,
    shown =
      tab === 'converted'
        ? result?.preview
        : tab === 'configured' && !row?.dirty
          ? row?.inspection?.planned
          : row?.inspection?.original;
  return (
    <section className="so-studio" aria-label="STL to OBJ conversion studio">
      <div className="so-top">
        <div>
          <span className="so-eyebrow">STL → OBJ</span>
          <h2>Conversion studio</h2>
        </div>
        <span className="so-private">● Files stay on your device</span>
      </div>
      <ol className="so-steps" aria-label="Conversion workflow">
        {['Upload', 'Inspect', 'Configure', 'Convert', 'Verify', 'Download'].map((s, i) => (
          <li key={s}>
            <span>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <div className="so-layout">
        <aside className="so-sidebar">
          <div className="so-panel">
            <h3>
              01 <span>Models</span>
            </h3>
            <div
              className={'so-drop ' + (drag ? 'so-drag' : '')}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                add(Array.from(e.dataTransfer.files));
              }}
            >
              <span className="so-filemark" aria-hidden="true">
                STL
              </span>
              <strong>Drop your models here</strong>
              <p>Binary or ASCII · multiple files</p>
              <button className="button" disabled={busy} onClick={() => input.current?.click()}>
                Choose STL files
              </button>
              <input
                ref={input}
                type="file"
                accept=".stl"
                multiple
                hidden
                aria-label="Choose STL files"
                onChange={(e) => {
                  add(Array.from(e.target.files || []));
                  e.target.value = '';
                }}
              />
              <small>Up to 50 MiB / 1 million triangles each. Device memory may impose lower limits.</small>
            </div>
            <div className="so-samples">
              <label>
                Sample model
                <select value={sample} onChange={(e) => setSample(e.target.value)}>
                  {['Cube', 'Sphere', 'Cylinder', 'Torus', 'Bracket', 'Knot'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button disabled={busy} onClick={trySample}>
                Try a sample model
              </button>
            </div>
            {rows.length > 0 && (
              <>
                <div className="so-queue-heading">
                  <strong>
                    {rows.length} {rows.length === 1 ? 'file' : 'files'}
                  </strong>
                  <button
                    disabled={busy}
                    onClick={() => {
                      setRows([]);
                      setSelected(null);
                      setError('');
                      setStatus('Queue cleared.');
                    }}
                  >
                    Clear queue
                  </button>
                </div>
                <ul className="so-queue">
                  {rows.map((item) => (
                    <li key={item.id} className={selected === item.id ? 'so-selected' : ''}>
                      <button
                        className="so-queue-select"
                        aria-pressed={selected === item.id}
                        onClick={() => {
                          setSelected(item.id);
                          setTab('original');
                        }}
                      >
                        <strong>{item.file.name}</strong>
                        <span>
                          {bytes(item.file.size)} · {item.status}
                          {item.override ? ' · Custom settings' : ''}
                        </span>
                      </button>
                      <button
                        disabled={busy}
                        aria-label={'Remove ' + item.file.name}
                        onClick={() => {
                          setRows((list) => list.filter((r) => r.id !== item.id));
                          if (selected === item.id) {
                            setSelected(rows.find((r) => r.id !== item.id)?.id ?? null);
                            setTab('original');
                          }
                        }}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div className="so-panel so-settings">
            <h3>
              02 <span>Export settings</span>
            </h3>
            <p className="so-help">Defaults preserve coordinates, face order and triangle count.</p>
            <fieldset disabled={busy}>
              <label>
                Settings preset
                <select
                  aria-label="Settings preset"
                  value=""
                  onChange={(e) => change(preset(e.target.value))}
                >
                  <option value="" disabled>
                    Choose a preset
                  </option>
                  <option value="preservation">Maximum preservation</option>
                  <option value="recommended">Recommended · exact + flat</option>
                  <option value="optimized">Optimized file size · exact</option>
                  <option value="blender">Blender · Y-up to Z-up + flat</option>
                </select>
              </label>
              {row && (
                <label className="so-check">
                  <input
                    type="checkbox"
                    checked={!!row.override}
                    onChange={(e) => {
                      patch(row.id, {
                        override: e.target.checked
                          ? { ...shared, rotation: [...shared.rotation] }
                          : undefined,
                        result: undefined,
                        dirty: true,
                        status: row.inspection ? 'Ready' : row.status,
                      });
                      setTab('original');
                    }}
                  />
                  Override settings for selected file
                </label>
              )}
              <label>
                Vertex optimization
                <select
                  value={settings.welding}
                  onChange={(e) => {
                    set('welding', e.target.value as Settings['welding']);
                    if (e.target.value === 'tolerance') setAdvanced(true);
                  }}
                >
                  <option value="preserve">Preserve triangle vertices</option>
                  <option value="exact">Merge identical vertices</option>
                  <option value="tolerance">Weld within a tolerance</option>
                </select>
              </label>
              <button type="button" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>
                {advanced ? 'Hide advanced settings' : 'Show advanced settings'}
              </button>
              {advanced && (
                <div className="so-advanced">
                  {settings.welding === 'tolerance' && (
                    <>
                      <label>
                        Welding tolerance (output units)
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={settings.tolerance || ''}
                          onChange={(e) => set('tolerance', Number(e.target.value))}
                        />
                      </label>
                      <p className="so-notice">
                        Opt-in proximity welding may collapse or reverse small triangles. Faces are retained
                        and changes are reported. Up to 100,000 triangles.
                      </p>
                    </>
                  )}
                  <label>
                    Normals
                    <select
                      value={settings.normals}
                      onChange={(e) => set('normals', e.target.value as Settings['normals'])}
                    >
                      <option value="none">No exported normals</option>
                      <option value="source">Source facets, with safe fallback</option>
                      <option value="flat">Recomputed flat normals</option>
                      <option value="smooth">Area-weighted smooth normals</option>
                    </select>
                  </label>
                  <p className="so-help">
                    Smooth normals share coincident corners and soften sharp edges; flat normals keep hard
                    facets. Smooth mode supports up to 100,000 triangles.
                  </p>
                  <div className="so-pair">
                    <label>
                      Source units
                      <select value={settings.source} onChange={(e) => set('source', e.target.value as Unit)}>
                        {Object.entries(units).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Target units
                      <select value={settings.target} onChange={(e) => set('target', e.target.value as Unit)}>
                        {Object.entries(units).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label>
                    Custom scale multiplier
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={settings.scale || ''}
                      onChange={(e) => set('scale', Number(e.target.value))}
                    />
                  </label>
                  <p className="so-help">
                    Neither STL nor OBJ defines physical units.{' '}
                    {settingsError
                      ? 'Choose valid units and scale.'
                      : 'Combined multiplier: ' + number(factor(settings)) + '.'}
                  </p>
                  <label>
                    Orientation
                    <select
                      value={settings.orientation}
                      onChange={(e) => {
                        const v = e.target.value as Settings['orientation'];
                        change({
                          ...settings,
                          orientation: v,
                          up: v === 'y-z' ? 'z' : v === 'z-y' ? 'y' : settings.up,
                        });
                      }}
                    >
                      <option value="preserve">Preserve orientation</option>
                      <option value="z-y">Z-up → Y-up</option>
                      <option value="y-z">Y-up → Z-up</option>
                    </select>
                  </label>
                  <div className="so-rotation">
                    {['X', 'Y', 'Z'].map((axis, i) => (
                      <label key={axis}>
                        Rotate {axis} (°)
                        <input
                          type="number"
                          step="any"
                          value={settings.rotation[i]}
                          onChange={(e) => {
                            const rotation = [...settings.rotation] as Vec3;
                            rotation[i] = Number(e.target.value);
                            set('rotation', rotation);
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    onClick={() => change({ ...settings, orientation: 'preserve', rotation: [0, 0, 0] })}
                  >
                    Reset orientation
                  </button>
                  <label>
                    Position
                    <select
                      value={settings.position}
                      onChange={(e) => set('position', e.target.value as Settings['position'])}
                    >
                      <option value="preserve">Preserve original origin</option>
                      <option value="center">Center at origin</option>
                      <option value="ground">Move to ground plane</option>
                    </select>
                  </label>
                  <label>
                    Ground up-axis
                    <select
                      disabled={settings.position !== 'ground'}
                      value={settings.up}
                      onChange={(e) => set('up', e.target.value as 'y' | 'z')}
                    >
                      <option value="y">Y-up</option>
                      <option value="z">Z-up</option>
                    </select>
                  </label>
                  <label>
                    Coordinate precision
                    <select
                      value={settings.precision}
                      onChange={(e) =>
                        set(
                          'precision',
                          e.target.value === 'auto'
                            ? 'auto'
                            : (Number(e.target.value) as Settings['precision']),
                        )
                      }
                    >
                      <option value="auto">Auto · full numeric precision</option>
                      {[3, 4, 5, 6, 8].map((n) => (
                        <option key={n} value={n}>
                          {n} decimal places
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="so-help">
                    Rounding can remove small details. Displacements and newly degenerate faces are reported
                    after conversion.
                  </p>
                  <label>
                    OBJ object name
                    <input
                      maxLength={100}
                      value={settings.objectName}
                      onChange={(e) => set('objectName', e.target.value)}
                    />
                  </label>
                  <label>
                    Output filename
                    <input
                      maxLength={100}
                      placeholder="Use source filename"
                      value={settings.filename}
                      onChange={(e) => set('filename', e.target.value)}
                    />
                  </label>
                  <label className="so-check">
                    <input
                      type="checkbox"
                      checked={settings.comments}
                      onChange={(e) => set('comments', e.target.checked)}
                    />
                    Include descriptive header
                  </label>
                </div>
              )}
              <button onClick={() => change(defaults())}>Reset all settings</button>
            </fieldset>
          </div>
        </aside>
        <div className="so-main">
          <div className="so-panel so-stage">
            <div className="so-stage-heading">
              <h3>
                03 <span>Inspect & compare</span>
              </h3>
              <span>{row?.file.name || 'No file selected'}</span>
            </div>
            {row?.inspection ? (
              <>
                <div className="so-tabs" role="group" aria-label="Preview source">
                  {[
                    ['original', 'Original STL'],
                    ['configured', 'Configured'],
                    ['converted', 'Exported OBJ'],
                    ['compare', 'Side by side'],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={tab === value}
                      disabled={
                        (value === 'configured' && row.dirty) ||
                        (['converted', 'compare'].includes(value) && !result) ||
                        (value === 'compare' && (m?.triangles || 0) > 100000)
                      }
                      onClick={() => setTab(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {shown && (
                  <Boundary>
                    <Preview
                      model={tab === 'compare' ? row.inspection.original : shown}
                      other={tab === 'compare' ? result?.preview : undefined}
                      label={
                        tab === 'converted'
                          ? 'Actual exported OBJ'
                          : tab === 'configured'
                            ? 'Configured geometry · before welding / rounding'
                            : 'Original STL'
                      }
                    />
                  </Boundary>
                )}
                {row.dirty && (
                  <p className="so-notice">
                    Settings changed. Select Update preview to see the new dimensions, or convert to apply the
                    changes. Previous output has been cleared.
                  </p>
                )}
                {(m?.triangles || 0) > 100000 && (
                  <p className="so-help">
                    Use tabs for this large mesh; dual rendering is disabled to reduce memory use.
                  </p>
                )}
              </>
            ) : (
              <div className="so-empty">
                <svg width="104" height="104" viewBox="0 0 100 100" fill="none" aria-hidden="true">
                  <path
                    d="M50 8 88 30v42L50 94 12 72V30Z M12 30l38 23 38-23 M50 53v41 M50 8v45"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
                <h3>Preview your model here</h3>
                <p>
                  Choose an STL or try a sample to inspect the mesh.
                  <br />
                  Everything is processed in your browser.
                </p>
                <button disabled={busy} onClick={trySample}>
                  Try a sample model
                </button>
              </div>
            )}
          </div>
          <div className="so-actions">
            <div className="so-action-buttons">
              <button
                disabled={busy || !row || !!settingsError}
                onClick={() => row && process([row], 'inspect')}
              >
                Update preview
              </button>
              <button
                className="button"
                disabled={busy || !row || !!settingsError}
                onClick={() => row && process([row], 'convert')}
              >
                {row?.status === 'Failed' || row?.status === 'Cancelled'
                  ? 'Retry conversion'
                  : 'Convert selected to OBJ'}
              </button>
              <button
                disabled={busy || !rows.length || !!settingsError}
                onClick={() => process(rows, 'convert')}
              >
                Convert all ({rows.length})
              </button>
              {busy && <button onClick={cancel}>Cancel processing</button>}
            </div>
            <p role="status" aria-live="polite">
              {status}
            </p>
            {!busy && rows.length > 1 && (
              <p>
                {completed.length} completed · {rows.filter((r) => r.status === 'Failed').length} failed ·{' '}
                {rows.filter((r) => r.status === 'Cancelled').length} cancelled. Select a file to review it.
              </p>
            )}
            {busy && <progress aria-label="Processing current file" />}
            {settingsError && (
              <p role="alert" className="so-error">
                {settingsError}
              </p>
            )}
            {(error || row?.error) && (
              <p role="alert" className="so-error">
                {error || row?.error}
              </p>
            )}
          </div>
          {m && (
            <div className="so-panel">
              <h3>Model information</h3>
              <div className="so-stats">
                <dl>
                  <dt>Input encoding</dt>
                  <dd>{row.inspection?.format} STL</dd>
                  <dt>Source size</dt>
                  <dd>{bytes(row.file.size)}</dd>
                  <dt>Triangles</dt>
                  <dd>{number(m.triangles)}</dd>
                  <dt>Triangle vertices</dt>
                  <dd>{number(m.vertices)}</dd>
                  <dt title="Exact coordinate matches across all triangle corners">Unique vertices</dt>
                  <dd>{m.unique === null ? 'Not checked' : number(m.unique)}</dd>
                </dl>
                <dl>
                  <dt>Original dimensions (X × Y × Z)</dt>
                  <dd>{dimensions(m.dimensions)}</dd>
                  <dt>Configured dimensions</dt>
                  <dd>{row.dirty ? 'Update preview' : dimensions(row.inspection!.configured.dimensions)}</dd>
                  <dt>Bounds min / max</dt>
                  <dd>
                    {dimensions(m.min)} / {dimensions(m.max)}
                  </dd>
                  <dt>Surface area (units²)</dt>
                  <dd>{number(m.area)}</dd>
                  <dt title="Available for a single closed shell with consistent winding">
                    Volume estimate (units³)
                  </dt>
                  <dd>{m.volume === null ? 'Unavailable' : number(m.volume)}</dd>
                </dl>
              </div>
              <p className="so-help">
                Measurements use coordinate units. Volume is a topology-qualified estimate for a single
                closed, consistently wound shell; self-intersections and cavities are not checked.
              </p>
              <details>
                <summary>Mesh diagnostics</summary>
                <dl className="so-diagnostics">
                  <dt title="Triangles with zero measured area">Degenerate triangles</dt>
                  <dd>{number(m.degenerate)}</dd>
                  <dt>Duplicate faces</dt>
                  <dd>{m.health?.duplicateTriangles ?? 'Not checked'}</dd>
                  <dt>Boundary edges</dt>
                  <dd>{m.health?.boundaryEdges ?? 'Not checked'}</dd>
                  <dt>Non-manifold edges</dt>
                  <dd>{m.health?.nonManifoldEdges ?? 'Not checked'}</dd>
                  <dt title="Both adjacent faces traverse the edge in the same direction">
                    Inconsistent edges
                  </dt>
                  <dd>{m.health?.inconsistentEdges ?? 'Not checked'}</dd>
                  <dt>Connected components</dt>
                  <dd>{m.health?.components ?? 'Not checked'}</dd>
                  <dt>Watertight topology</dt>
                  <dd>
                    {m.closed === null
                      ? 'Not checked'
                      : m.closed
                        ? 'Closed, consistent edges'
                        : 'Issues detected'}
                  </dd>
                  <dt>Invalid source normals</dt>
                  <dd>{row.inspection?.normalIssues.invalid}</dd>
                  <dt>Inconsistent source normals</dt>
                  <dd>{row.inspection?.normalIssues.inconsistent}</dd>
                </dl>
                <p className="so-help">
                  Boundary edges have one incident face. Non-manifold edges have more than two. Exact
                  coordinate matching is used; this inspection performs no repair.
                </p>
                <button
                  disabled={busy || !!settingsError || m.triangles > 100000}
                  onClick={() => process([row], 'inspect', true)}
                >
                  Run full mesh inspection
                </button>
                {m.triangles > 100000 && (
                  <p>
                    Detailed topology is not checked above 100,000 triangles. Conversion remains available.
                  </p>
                )}
              </details>
            </div>
          )}
          {result && (
            <section className="so-result so-panel" aria-label="Conversion result">
              <div className="so-result-heading">
                <span aria-hidden="true">✓</span>
                <div>
                  <h3>Conversion complete</h3>
                  <strong>{outName(row!)}</strong>
                </div>
              </div>
              <p className="so-verified">
                {result.verification.unchanged
                  ? 'Geometry verified against configured model'
                  : 'Export verified with intentional geometry changes'}
              </p>
              <div className="so-result-grid">
                <div>
                  <span>Output</span>
                  <strong>{bytes(result.blob.size)}</strong>
                </div>
                <div>
                  <span>Faces</span>
                  <strong>{number(result.triangles)}</strong>
                </div>
                <div>
                  <span>Vertices</span>
                  <strong>{number(result.vertices)}</strong>
                </div>
                <div>
                  <span>Processing time</span>
                  <strong>{number(result.duration / 1000)} s</strong>
                </div>
              </div>
              <p>
                {number((1 - result.vertices / result.input.vertices) * 100)}% fewer vertices ·{' '}
                {number((result.blob.size / row!.file.size - 1) * 100)}% file size change from STL.
              </p>
              <p className="so-help">
                Scale ×{number(factor(result.settings))} ({result.settings.source} → {result.settings.target})
                · {result.settings.orientation} orientation · {result.settings.position} position (
                {result.settings.up.toUpperCase()} up) · {result.settings.welding} vertices{' '}
                {result.settings.welding === 'tolerance' ? 'within ' + result.settings.tolerance : ''} ·{' '}
                {result.settings.normals} normals · {result.settings.precision} precision. Rotation:{' '}
                {dimensions(result.settings.rotation)}°.
              </p>
              <div className="so-table">
                <table className="so-comparison">
                  <caption>Measured geometry comparison</caption>
                  <thead>
                    <tr>
                      <th scope="col">Metric</th>
                      <th scope="col">Original STL</th>
                      <th scope="col">Exported OBJ</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Triangles</th>
                      <td>{number(result.input.triangles)}</td>
                      <td>{number(result.triangles)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Stored vertices</th>
                      <td>{number(result.input.vertices)}</td>
                      <td>{number(result.vertices)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Dimensions X × Y × Z</th>
                      <td>{dimensions(result.input.dimensions)}</td>
                      <td>{dimensions(result.output.dimensions)}</td>
                    </tr>
                    <tr>
                      <th scope="row">Surface area</th>
                      <td>{number(result.input.area)}</td>
                      <td>{number(result.output.area)}</td>
                    </tr>
                    <tr>
                      <th scope="row">File bytes</th>
                      <td>{number(row!.file.size)}</td>
                      <td>{number(result.blob.size)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <details>
                <summary>Verification details</summary>
                <p>
                  Every face index and exported normal is checked by an independent OBJ reader. Face order and
                  triangle count are checked against the configured geometry.
                </p>
                <p>
                  Maximum corner displacement: {number(result.verification.maxError)} units. Surface area
                  difference: {number(result.verification.areaDifference)} units². Reversed triangles:{' '}
                  {result.verification.reversed}.
                </p>
                <p>{result.verification.tolerance}</p>
              </details>
              {result.warnings.map((w) => (
                <p className="so-notice" key={w}>
                  {w}
                </p>
              ))}
              <div className="so-action-buttons">
                <button className="button" onClick={() => download(result.blob, outName(row!))}>
                  Download OBJ
                </button>
                <button onClick={report}>Download conversion report</button>
                <button disabled={busy} onClick={zip}>
                  Download ZIP ({completed.length})
                </button>
                <button disabled={busy} onClick={() => input.current?.click()}>
                  Convert another file
                </button>
              </div>
              <p>
                Save the file, then choose it in the viewer. <a href="/obj-viewer/">Open in OBJ Viewer</a>
              </p>
            </section>
          )}
          {!result && completed.length > 0 && (
            <button disabled={busy} onClick={zip}>
              Download ZIP ({completed.length} successful files)
            </button>
          )}
        </div>
      </div>
      <p className="so-footnote">
        This tool exports mesh geometry and optional normals. It cannot restore missing textures or repair a
        mesh.
      </p>
    </section>
  );
}
