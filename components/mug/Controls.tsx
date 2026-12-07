'use client';
import {useEffect,useId,useState,type ReactNode} from 'react';
export function Panel({title,children,open=false}:{title:string;children:ReactNode;open?:boolean}){return <details className="mg-panel" open={open}><summary>{title}</summary><div className="mg-fields">{children}</div></details>;}
export function NumberControl({label,value,min,max,step=1,onChange}:{label:string;value:number;min:number;max:number;step?:number;onChange:(v:number)=>void}){
  const id=useId(),[draft,setDraft]=useState(String(value));useEffect(()=>setDraft(String(value)),[value]);
  function commit(){const n=Number(draft);if(draft.trim()&&Number.isFinite(n))onChange(Math.min(max,Math.max(min,n)));else setDraft(String(value));}
  return <div className="mg-number"><label htmlFor={id}>{label}</label><div><input aria-label={`${label} slider`} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(+e.target.value)}/><input id={id} type="number" min={min} max={max} step={step} value={draft} onChange={e=>setDraft(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter'){commit();e.currentTarget.blur();}}}/></div></div>;
}
export function ColorControl({label,value,onChange}:{label:string;value:string;onChange:(v:string)=>void}){
  const [draft,setDraft]=useState(value);useEffect(()=>setDraft(value),[value]);return <div className="mg-color"><label>{label}<input type="color" value={value} onChange={e=>onChange(e.target.value)}/></label><label><span className="mg-sr">{label} HEX</span><input value={draft} maxLength={7} spellCheck={false} onChange={e=>setDraft(e.target.value)} onBlur={()=>{if(/^#[\da-f]{6}$/i.test(draft))onChange(draft);else setDraft(value);}}/></label></div>;
}
export function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(v:boolean)=>void}){return <label className="mg-toggle"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/>{label}</label>;}
