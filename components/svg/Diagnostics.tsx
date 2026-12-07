import type {Result} from '../../lib/svg/config';
export default function Diagnostics({result:r}:{result:Result}) {
  const m=r.metrics,d=m.diagnostics!;
  return <section className="sx-diagnostics" aria-label="Geometry diagnostics"><h3>{r.status==='passed'?'Mesh passed the available geometry checks.':'Geometry needs your attention.'}</h3>
    <dl className="sx-stats"><div><dt>Actual X × Y × Z</dt><dd>{m.dimensions.map(n=>n.toFixed(3)).join(' × ')} mm</dd></div><div><dt>Triangles / unique vertices</dt><dd>{m.triangles.toLocaleString()} / {d.uniqueVertices.toLocaleString()}</dd></div><div><dt>Components</dt><dd>{d.components}</dd></div><div><dt>Surface area</dt><dd>{m.area.toFixed(2)} mm²</dd></div><div><dt>Estimated volume</dt><dd>{m.volume===null?'Unavailable':m.volume.toFixed(2)+' mm³'}</dd></div><div><dt>Conversion time</dt><dd>{Math.round(r.duration)} ms</dd></div></dl>
    <details><summary>Detailed mesh checks</summary><dl className="sx-stats"><div><dt>Open boundary edges</dt><dd>{d.boundaryEdges}</dd></div><div><dt>Non-manifold edges</dt><dd>{d.nonManifoldEdges}</dd></div><div><dt>Inconsistent edge winding</dt><dd>{d.inconsistentEdges}</dd></div><div><dt>Degenerate triangles</dt><dd>{m.degenerate}</dd></div><div><dt>Duplicate faces</dt><dd>{r.duplicates}</dd></div><div><dt>Invalid coordinates</dt><dd>0</dd></div></dl><p className="sx-help">Vertex comparison uses rounded cells at {d.tolerance.toExponential(2)} mm. {d.closed?'Closed under the implemented edge checks.':'Not closed under the implemented edge checks.'} {m.volumeReason} Planar intersections are resolved in merge mode; general 3D self-intersections are not tested.</p></details>
    {r.warnings.length>0&&<ul className="sx-warnings">{r.warnings.map(w=><li key={w}>{w}</li>)}</ul>}
    <p className="sx-help">Geometry checks do not certify manufacturability. Inspect wall thickness, supports, disconnected pieces and material suitability in your slicer.</p>
  </section>;
}
