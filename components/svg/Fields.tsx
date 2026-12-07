import {useEffect,useState,useId,type ReactNode} from 'react';
export function Panel({title,children,open=false}:{title:string;children:ReactNode;open?:boolean}){return <details className="sx-panel" open={open}><summary>{title}</summary><div className="sx-fields">{children}</div></details>;}
export function NumberField({label,value,min,max,step=1,onChange}:{label:string;value:number;min:number;max:number;step?:number;onChange:(n:number)=>void}) {
  const errorId=useId();
  const [draft,setDraft]=useState(String(value));useEffect(()=>setDraft(String(value)),[value]);
  const valid=draft.trim()!==''&&Number.isFinite(+draft)&&+draft>=min&&+draft<=max;
  return <label className="sx-field">{label}<input aria-label={label} aria-describedby={!valid?errorId:undefined} type="number" inputMode="decimal" min={min} max={max} step={step} value={draft} aria-invalid={!valid} onChange={e=>{setDraft(e.target.value);const n=Number(e.target.value);if(e.target.value.trim()&&Number.isFinite(n)&&n>=min&&n<=max)onChange(n);}} onBlur={()=>{if(!valid)setDraft(String(value));}}/>{!valid&&<small id={errorId} role="status">Enter {min}–{max}. The last valid value is retained.</small>}</label>;
}
export function Check({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){return <label className="sx-check"><input type="checkbox" checked={value} onChange={e=>onChange(e.target.checked)}/>{label}</label>;}
