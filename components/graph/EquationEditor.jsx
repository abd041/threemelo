'use client';
import {cloneElement,useLayoutEffect,useRef,useState} from 'react';
import {FUNCTIONS,normalize} from '../../lib/graph/parser.mjs';
import {MODES,limits,variables,COLORS,makeGraph} from '../../lib/graph/config.mjs';
import {PRESETS,equationText} from '../../lib/graph/presets.mjs';
export function Field({label,children}){return <label className="graph-field"><span>{label}</span>{cloneElement(children,{'aria-label':children.props['aria-label']||label})}</label>;}
export function Check({label,checked,onChange}){return <label className="graph-check"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/>{label}</label>;}
export default function EquationEditor({graph,onChange,onPlot,error,dirty,busy}) {
  const focused=useRef(null),pendingSelection=useRef(null),[keypad,setKeypad]=useState(false),[suggestions,setSuggestions]=useState([]);
  useLayoutEffect(()=>{const pending=pendingSelection.current;if(pending){pending.element.focus();pending.element.setSelectionRange(pending.position,pending.position);pendingSelection.current=null;}},[graph]);
  const change=(key,value)=>onChange({...graph,[key]:value});
  function insert(text,replaceWord=false){
    const element=focused.current;if(!element)return;
    const key=element.dataset.expression,start=element.selectionStart,end=element.selectionEnd,source=graph[key];
    const from=replaceWord?start-(source.slice(0,start).match(/[a-z]+$/i)?.[0].length||0):start;
    pendingSelection.current={element,position:from+text.length};
    change(key,source.slice(0,from)+text+source.slice(end));setSuggestions([]);
  }
  const fields=['parametric','curve'].includes(graph.mode)?['x','y','z']:['z'];
  const labels=graph.mode==='parametric'?['U minimum','U maximum','V minimum','V maximum']:graph.mode==='curve'?['T minimum','T maximum']:['X minimum','X maximum','Y minimum','Y maximum'];
  const [min,max]=limits(graph.mode);
  function modeChange(mode){const preset=PRESETS.find(p=>p.graph.mode===mode)?.graph||makeGraph({mode});onChange({...graph,...preset,mode,id:graph.id,name:MODES[mode],color:graph.color});}
  return <form className="graph-editor" onSubmit={e=>{e.preventDefault();onPlot();}}>
    <Field label="Expression name"><input value={graph.name} maxLength={60} onChange={e=>change('name',e.target.value)}/></Field>
    <Field label="Graph type"><select value={graph.mode} onChange={e=>modeChange(e.target.value)}>{Object.entries(MODES).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></Field>
    {graph.mode==='points'?<><Field label="Points: x, y, z, optional label"><textarea rows={5} maxLength={16000} value={graph.points} onChange={e=>change('points',e.target.value)} spellCheck={false}/></Field><Check label="Connect points in order" checked={graph.connect} onChange={v=>change('connect',v)}/></>:<>
      <p className="graph-hint">Variables: {variables(graph.mode).join(', ')} · radians</p>
      {fields.map(key=><Field key={key} label={graph.mode==='implicit'?'F(x, y, z) = 0 — enter F':`${key} expression`}><input className="graph-expression" data-expression={key} value={graph[key]} maxLength={300} spellCheck={false} autoComplete="off" autoCapitalize="off" aria-invalid={!!error} aria-describedby={error?'graph-expression-error':'graph-notation'} onFocus={e=>{focused.current=e.currentTarget;}} onChange={e=>{change(key,e.target.value);const word=e.target.value.slice(0,e.target.selectionStart).match(/[a-z]+$/i)?.[0];setSuggestions(word&&word.length>1?Object.keys(FUNCTIONS).filter(f=>f.startsWith(word)).slice(0,5):[]);}}/></Field>)}
      {suggestions.length>0&&<div className="graph-keypad" aria-label="Function suggestions">{suggestions.map(f=><button type="button" key={f} onMouseDown={e=>e.preventDefault()} onClick={()=>insert(f+'(',true)}>{f}(</button>)}</div>}
      <div className="graph-row"><button type="button" onClick={()=>setKeypad(v=>!v)} aria-expanded={keypad}>Math keypad</button><button type="button" onClick={()=>{const key=focused.current?.dataset.expression||'z';change(key,'');focused.current?.focus();}}>Clear input</button></div>
      {keypad&&<div className="graph-keypad" aria-label="Mathematical keypad">{['π','e',...variables(graph.mode),'sin(','cos(','tan(','sqrt(','ln(','exp(','abs(','(',')','^','+','-','*','/'].map((token,i)=><button key={token+i} type="button" onMouseDown={e=>e.preventDefault()} onClick={()=>insert(token)}>{token}</button>)}</div>}
      <output className="graph-equation-preview" aria-label="Equation preview">{normalize(equationText(graph)).split(/(sin|cos|tan|sqrt|exp|ln|log10|pi|\^\d+)/g).map((token,i)=><span className={/^[a-z]+$|^\^/.test(token)?'graph-token':''} key={i}>{token}</span>)}</output>
    </>}
    <p className="graph-hint" id="graph-notation">2x and x² are supported. Powers bind before unary minus; log and ln mean natural logarithm. Use log10 for base 10.</p>
    <details className="graph-details"><summary>Domain & sampling</summary>
      {graph.mode!=='points'&&<><div className="graph-pairs">{(graph.mode==='curve'?['a','b']:['a','b','c','d']).map((key,i)=><Field label={labels[i]} key={key}><input type="number" step="any" value={Number.isNaN(graph[key])?'':graph[key]} onChange={e=>change(key,e.target.value===''?NaN:+e.target.value)}/></Field>)}{graph.mode==='implicit'&&['zmin','zmax'].map((key,i)=><Field key={key} label={i?'Z maximum':'Z minimum'}><input type="number" step="any" value={Number.isNaN(graph[key])?'':graph[key]} onChange={e=>change(key,e.target.value===''?NaN:+e.target.value)}/></Field>)}</div>
      <Field label={`Resolution: ${graph.resolution}${graph.mode==='implicit'?' cells per axis':''}`}><input aria-label="Sampling resolution" type="range" min={min} max={max} step={1} value={graph.resolution} onChange={e=>change('resolution',+e.target.value)}/></Field><p className="graph-hint">{graph.mode==='implicit'?'Implicit surfaces use a bounded numerical tetrahedral isosurface. Narrow features may be missed.':'Higher resolution adds detail and processing. Undefined samples are excluded.'}</p></>}
    </details>
    <details className="graph-details"><summary>Expression appearance</summary><Field label="Graph color"><input type="color" value={graph.color} onChange={e=>change('color',e.target.value)}/></Field><div className="graph-swatches">{COLORS.map(color=><button type="button" key={color} aria-label={`Use color ${color}`} style={{'--swatch':color}} onClick={()=>change('color',color)}><span/></button>)}</div><Field label={`Opacity: ${graph.opacity}`}><input aria-label="Surface opacity" type="range" min="0.1" max="1" step="0.05" value={graph.opacity} onChange={e=>change('opacity',+e.target.value)}/></Field><Check label="Height-based color" checked={graph.gradient} onChange={v=>change('gradient',v)}/>{!['curve','points'].includes(graph.mode)&&<Check label="Wireframe" checked={graph.wireframe} onChange={v=>change('wireframe',v)}/>}</details>
    {graph.mode==='surface'&&<details className="graph-details"><summary>XY contour lines</summary><Check label="Show contours on XY plane" checked={graph.contours} onChange={v=>change('contours',v)}/><Field label="Contour heights, comma separated"><input value={graph.levels} maxLength={150} onChange={e=>change('levels',e.target.value)}/></Field><p className="graph-hint">Numerical contours are extracted only from valid surface triangles, then projected to Z = 0.</p></details>}
    {error&&<p className="graph-error" role="alert" id="graph-expression-error">{error} {dirty?'The previous valid graph is still shown.':''}</p>}
    <button className="button graph-plot" type="submit">{busy?'Plot changes (restarts sampling)':'Plot graph'}</button>
    {dirty&&<p className="graph-hint">Unplotted changes — the viewport shows the last plotted expression.</p>}
  </form>;
}
