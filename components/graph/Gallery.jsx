'use client';
import {useState} from 'react';
import {PRESETS,equationText,domainText} from '../../lib/graph/presets.mjs';
import {MODES} from '../../lib/graph/config.mjs';
export default function Gallery(){
  const [category,setCategory]=useState('All examples'),[action,setAction]=useState('add');
  return <section className="graph-gallery" aria-labelledby="graph-gallery-title"><div className="graph-section-head"><div><p className="eyebrow">START WITH A SHAPE</p><h2 id="graph-gallery-title">Interactive 3D Graph Examples</h2><p>Explore a familiar surface, or find something unexpected. Every preview comes from its equation.</p></div><label className="graph-field">Plot action<select aria-label="Plot action" value={action} onChange={e=>setAction(e.target.value)}><option value="add">Add to workspace</option><option value="replace">Replace entire workspace</option></select></label></div>
    <div className="graph-categories" aria-label="Example categories">{['All examples',...new Set(PRESETS.map(p=>p.category))].map(c=><button key={c} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}</div>
    <div className="graph-gallery-grid">{PRESETS.filter(p=>category==='All examples'||p.category===category).map(p=><article key={p.id}><img src={`/graph-presets/${p.id}.svg`} width="280" height="170" loading="lazy" alt={`${p.name}: sampled ${MODES[p.graph.mode].toLowerCase()}`}/><div><p className="graph-hint">{MODES[p.graph.mode]}</p><h3>{p.name}</h3><code>{equationText(p.graph)}</code><p>{p.description}</p><small>{domainText(p.graph)} · resolution {p.graph.resolution}</small><button onClick={()=>{window.dispatchEvent(new CustomEvent('threemelo-graph-preset',{detail:{id:p.id,action}}));document.getElementById('graph-workspace')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});}}>Plot {p.name}</button></div></article>)}</div>
  </section>;
}
