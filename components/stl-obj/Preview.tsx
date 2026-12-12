'use client';
import { useEffect, useRef, useState } from 'react';
import { createViewer } from '../stl/engine.js';
import type { Preview as Model } from '../../lib/stl-obj/geometry.ts';
type Camera = {
  position: number[];
  target: number[];
  projection: string;
  zoom: number;
  top: number;
  bottom: number;
};
export default function Preview({ model, other, label }: { model: Model; other?: Model; label: string }) {
  const panel = useRef<HTMLDivElement>(null),
    left = useRef<HTMLDivElement>(null),
    right = useRef<HTMLDivElement>(null),
    engines = useRef<ReturnType<typeof createViewer>[]>([]);
  const [ready, setReady] = useState(false),
    [error, setError] = useState(''),
    [status, setStatus] = useState(''),
    [mode, setMode] = useState('solid'),
    [projection, setProjection] = useState('perspective'),
    [grid, setGrid] = useState(true),
    [axes, setAxes] = useState(true),
    [box, setBox] = useState(false),
    [color, setColor] = useState('#b4a0ef'),
    [full, setFull] = useState(false);
  useEffect(() => {
    setError('');
    setStatus('');
    try {
      const hosts = other ? [left.current, right.current] : [left.current];
      engines.current = [];
      hosts.forEach((host, index) =>
        engines.current.push(
          createViewer(host, {
            measurements: () => {},
            status: setStatus,
            camera: (camera: Camera) =>
              engines.current.forEach((e, j) => {
                if (j !== index) e.setCamera(camera);
              }),
          }),
        ),
      );
      setReady(true);
    } catch {
      engines.current.forEach((e) => e.dispose());
      engines.current = [];
      setError('WebGL preview is unavailable. Statistics, conversion and downloads still work.');
      setReady(false);
    }
    const onFull = () => setFull(document.fullscreenElement === panel.current);
    document.addEventListener('fullscreenchange', onFull);
    return () => {
      document.removeEventListener('fullscreenchange', onFull);
      engines.current.forEach((e) => e.dispose());
      engines.current = [];
    };
  }, [!!other]);
  useEffect(() => {
    if (!ready) return;
    const models = other ? [model, other] : [model];
    // Rebase in double precision before rendering. Independent tabs always fit the
    // local mesh. Split views share a world frame, including scale and translation.
    const origin = model.center,
      scale = other
        ? Math.max(model.size, other.size, ...origin.map((v, i) => Math.abs(v - other.center[i])))
        : model.size;
    const views = models.map((m) => {
      const project = (v: number, i: number) => (m.center[i] - origin[i] + v * m.size) / scale;
      const min = m.metrics.min.map(project),
        max = m.metrics.max.map(project);
      const positions = other ? m.positions.map((v, i) => project(v, i % 3)) : m.positions;
      return { min, max, positions, normals: m.normals };
    });
    const frame = {
      min: origin.map((_, i) => Math.min(...views.map((v) => v.min[i]))),
      max: origin.map((_, i) => Math.max(...views.map((v) => v.max[i]))),
    };
    views.forEach((m, i) => engines.current[i]?.setPositions(m.positions, m.normals, { ...m, frame }));
  }, [model, other, ready]);
  useEffect(() => {
    const update = () =>
      engines.current.forEach((e, index) =>
        e.update({
          mode,
          projection,
          grid,
          axes,
          dimensions: box,
          color,
          shading: (index === 1 ? other : model)?.normals ? 'exported' : 'flat',
          source: 'unitless',
          display: 'unitless',
          background:
            getComputedStyle(document.documentElement).getPropertyValue('--secondary').trim() || '#111827',
        }),
      );
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, [mode, projection, grid, axes, box, color, ready, model, other]);
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (panel.current?.requestFullscreen) await panel.current.requestFullscreen();
      else setStatus('Fullscreen is not supported in this browser.');
    } catch {
      setStatus('Fullscreen could not open.');
    }
  }
  return (
    <div className="so-preview" ref={panel}>
      <div className="so-toolbar">
        <label>
          Display
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="solid">Solid</option>
            <option value="wireframe">Wireframe</option>
            <option value="triangles">Solid + wireframe</option>
          </select>
        </label>
        <label>
          Camera
          <select value={projection} onChange={(e) => setProjection(e.target.value)}>
            <option value="perspective">Perspective</option>
            <option value="orthographic">Orthographic</option>
          </select>
        </label>
        <label>
          Model color
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
        <button onClick={fullscreen}>{full ? 'Exit fullscreen' : 'Fullscreen'}</button>
      </div>
      <div className={'so-canvases ' + (other ? 'so-split' : '')}>
        <div>
          <strong>{other ? 'Original STL' : label}</strong>
          <div className="so-canvas" ref={left} />
        </div>
        {other && (
          <div>
            <strong>Exported OBJ</strong>
            <div className="so-canvas" ref={right} />
          </div>
        )}
      </div>
      {error && <p role="status">{error}</p>}
      <div className="so-toolbar">
        <button disabled={!ready} onClick={() => engines.current.forEach((e) => e.fit())}>
          Fit / reset camera
        </button>
        {['Front', 'Back', 'Left', 'Right', 'Top', 'Bottom', 'Isometric'].map((view) => (
          <button key={view} disabled={!ready} onClick={() => engines.current.forEach((e) => e.fit(view))}>
            {view}
          </button>
        ))}
        <button disabled={!ready} aria-label="Zoom in" onClick={() => engines.current[0]?.zoom(1.25)}>
          +
        </button>
        <button disabled={!ready} aria-label="Zoom out" onClick={() => engines.current[0]?.zoom(0.8)}>
          −
        </button>
      </div>
      <div className="so-toolbar">
        {[
          [grid, setGrid, 'Grid'],
          [axes, setAxes, 'Axes'],
          [box, setBox, 'Bounding box'],
        ].map(([value, setter, name]) => (
          <label className="so-check" key={name as string}>
            <input
              type="checkbox"
              checked={value as boolean}
              onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
            />
            {name as string}
          </label>
        ))}
      </div>
      <p className="so-help">
        Drag to orbit · right-drag or two fingers to pan · scroll or pinch to zoom. Keyboard: arrow keys and
        +/−. {other ? 'Cameras and framing are synchronized. ' : ''}Use the bounding box to check each mesh
        against its measured dimensions below.
      </p>
      {model.reduced && (
        <p className="so-notice">
          Reduced-detail preview: at most 50,000 sampled triangles. Export includes all{' '}
          {model.total.toLocaleString()} triangles.
        </p>
      )}
      <p className="so-help" role="status">
        {status}
      </p>
    </div>
  );
}
