import {defaults,presets,type Settings as Values} from '../../lib/svg/config';
import {Check,NumberField,Panel} from './Fields';
export default function Settings({value:s,change,reset}:{value:Values;change:(v:Partial<Values>)=>void;reset:()=>void}) {
  function dimension(key:'width'|'height',value:number){const other=key==='width'?'height':'width',linked=value*s[other]/s[key];if(s.locked&&(linked<.5||linked>300))return;change(s.locked?{[key]:value,[other]:Number(linked.toFixed(4))}:{[key]:value});}
  return <>
    <Panel title="Dimensions & extrusion" open>
      <p className="sx-help">Size is the occupied artwork bounds. Import the STL into your slicer as millimeters.</p>
      <div className="sx-two"><NumberField label="Width (mm)" value={s.width} min={.5} max={300} step={.5} onChange={v=>dimension('width',v)}/><NumberField label="Height (mm)" value={s.height} min={.5} max={300} step={.5} onChange={v=>dimension('height',v)}/></div>
      <Check label="Lock aspect ratio" value={s.locked} onChange={locked=>change({locked})}/>
      <NumberField label="Extrusion thickness (mm)" value={s.depth} min={.5} max={50} step={.5} onChange={depth=>change({depth})}/>
      <label className="sx-field">Conversion preset<select value="" onChange={e=>change({depth:+e.target.value})}><option value="">Custom / choose a starting point</option>{presets.map(p=><option key={p.name} value={p.depth}>{p.name} · {p.depth} mm</option>)}</select></label>
      <p className="sx-help">Presets are editable starting points, not printability recommendations.</p>
      <label className="sx-field">Curve resolution<select value={s.detail} onChange={e=>change({detail:+e.target.value})}>{[6,12,24,48].map(v=><option key={v} value={v}>{v===6?'Draft':v===12?'Standard':v===24?'Fine':'Extra fine'} · {v} segments</option>)}</select></label>
    </Panel>
    <Panel title="Advanced geometry">
      <Check label="Merge overlapping filled shapes" value={s.merge} onChange={merge=>change({merge})}/>
      <NumberField label="Simplification tolerance (mm)" value={s.simplify} min={0} max={.1} step={.005} onChange={simplify=>change({simplify})}/>
      <p className="sx-help">Zero preserves sampled outlines. Higher values remove nearby or nearly collinear points and can remove very small details.</p>
      <Check label="Center in the artwork plane" value={s.center} onChange={center=>change({center})}/><Check label="Align extrusion to ground" value={s.ground} onChange={ground=>change({ground})}/>
      <label className="sx-field">Export orientation<select value={s.orientation} onChange={e=>change({orientation:e.target.value==='y'?'y':'z'})}><option value="z">Z up · slicer convention</option><option value="y">Y up · modeling convention</option></select></label>
      <p className="sx-help">Disconnected pieces are preserved. Zero-area triangles are removed. Bevels are unavailable because arbitrary narrow outlines cannot be offset safely.</p>
      <button onClick={()=>change({merge:defaults.merge,simplify:0,center:true,ground:true,orientation:'z'})}>Reset advanced settings</button>
    </Panel>
    <button onClick={reset}>Reset conversion settings</button>
  </>;
}
