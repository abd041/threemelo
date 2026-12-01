'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { ranges } from '../../lib/text/config.ts';
export function NumberField({ name, label, value, onChange, onCommit, onStart, min, max, step }) {
    const limits = ranges[name] || [min, max, step], lo = min ?? limits[0], hi = max ?? limits[1], increment = step ?? limits[2], whole = ['bevelSegments','curveSegments'].includes(name), id = useId();
    const [draft, setDraft] = useState(String(value)), [invalid, setInvalid] = useState(false);
    useEffect(() => { setDraft(String(Number(value.toFixed(4)))); setInvalid(false); }, [value]);
    function apply() { const n = Number(draft); if (draft.trim() === '' || !Number.isFinite(n) || n < lo || n > hi || (whole && !Number.isInteger(n))) {
        setInvalid(true);
        return;
    } onChange(n); onCommit?.(); }
    return <div className="tx-field"><label htmlFor={id}>{label}</label><div className="tx-number"><input aria-label={`${label} slider`} type="range" min={lo} max={hi} step={increment} value={value} onChange={e => onChange(Number(e.target.value))} onPointerDown={onStart} onPointerUp={onCommit} onPointerCancel={onCommit} onBlur={onCommit} onKeyDown={e=>{if(!e.repeat&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))onStart?.();}} onKeyUp={onCommit}/><input id={id} type="number" min={lo} max={hi} step={whole?1:"any"} value={draft} aria-invalid={invalid} onChange={e => setDraft(e.target.value)} onBlur={apply} onKeyDown={e => { if (e.key === 'Enter') {
        apply();
        e.currentTarget.blur();
    } }}/></div>{invalid && <span className="tx-invalid" role="alert">Enter {lo} to {hi}{whole ? ' in whole numbers' : ''}.</span>}</div>;
}
export function ColorField({ label, value, onChange }) { const id = useId(), [draft, setDraft] = useState(value), [invalid, setInvalid] = useState(false); useEffect(() => { setDraft(value); setInvalid(false); }, [value]); return <div className="tx-field"><label htmlFor={id}>{label}</label><div className="tx-color"><input type="color" aria-label={`${label} picker`} value={value} onChange={e => onChange(e.target.value)}/><input id={id} value={draft} maxLength={7} spellCheck={false} aria-invalid={invalid} onChange={e => setDraft(e.target.value)} onBlur={() => { if (/^#[a-f0-9]{6}$/i.test(draft)) {
    onChange(draft.toLowerCase());
    setInvalid(false);
}
else
    setInvalid(true); }}/></div>{invalid && <span role="alert" className="tx-invalid">Use a color such as #a78bfa.</span>}</div>; }
export function Select({ label, value, onChange, children }) { const id = useId(); return <div className="tx-field"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={e => onChange(e.target.value)}>{children}</select></div>; }
export function Check({ label, value, onChange }) { return <label className="tx-check"><input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)}/>{label}</label>; }
export function Modal({ title, onClose, children }) { const dialog = useRef(null), id = useId(), close = useRef(onClose); close.current = onClose; useEffect(() => { const opener = document.activeElement, d = dialog.current; d.showModal(); return () => { d.close(); opener?.focus(); }; }, []); return <dialog className="tx-dialog" ref={dialog} aria-labelledby={id} onCancel={e => { e.preventDefault(); close.current(); }} onKeyDown={e => { if (e.key !== 'Tab')
    return; const elements = [...dialog.current.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')].filter(n => !n.disabled && n.getClientRects().length), first = elements[0], last = elements.at(-1); if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last?.focus();
}
else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first?.focus();
} }}><div className="tx-dialog-head"><h2 id={id}>{title}</h2><button onClick={onClose} aria-label={`Close ${title}`}>Close</button></div>{children}</dialog>; }
