import {useId} from 'react';
import {ranges, bounded} from '../../lib/logo/config.ts';
export function NumberField({name, label, value, onChange}) {
  const id = useId(), [min, max, step] = ranges[name];
  return <div className="lg-field"><label htmlFor={id}>{label}</label><div className="lg-number"><input aria-label={`${label} slider`} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange({[name]: bounded(name, +e.target.value)})}/><input id={id} type="number" min={min} max={max} step={step} value={value} onChange={e => { if (e.target.value !== '') onChange({[name]: bounded(name, +e.target.value)}); }}/></div></div>;
}
export function Select({label, value, options, onChange}) { const id = useId(); return <div className="lg-field"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={e => onChange(e.target.value)}>{options.map(option => { const [v, title] = Array.isArray(option) ? option : [option, option]; return <option key={v} value={v}>{title}</option>; })}</select></div>; }
export function Color({label, value, onChange}) { return <label className="lg-color">{label}<input type="color" value={value} onChange={e => onChange(e.target.value)}/></label>; }
export function Check({label, value, onChange}) { return <label className="lg-check"><input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)}/>{label}</label>; }
export function Section({title, children, open = false}) { return <details className="lg-section" open={open}><summary>{title}</summary><div>{children}</div></details>; }
