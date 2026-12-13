'use client';
import { useEffect, useRef, useState, cloneElement, isValidElement, memo, type ReactElement, type ReactNode, type PointerEvent } from 'react';
import { paintFace, type Assets } from '../../lib/box/artwork.ts';
import { faceSize, type Config, type Face, type Placement, type Template } from '../../lib/box/config.ts';
export function Field({ label, children }: {
    label: string;
    children: ReactNode;
}) { return <label className="bx-field"><span>{label}</span>{isValidElement(children) && children.type !== 'span' ? cloneElement(children as ReactElement<{
    'aria-label': string;
}>, { 'aria-label': label }) : children}</label>; }
export function Range({ label, value, min, max, step = .01, onChange }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    onChange: (v: number) => void;
}) { return <Field label={label}><span className="bx-range"><input aria-label={label} type="range" value={value} min={min} max={max} step={step} onChange={e => onChange(+e.target.value)}/><output>{Number(value.toFixed(2))}</output></span></Field>; }
export function Numeric({ label, value, min, max, step = 1, onChange }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    onChange: (v: number) => void;
}) { const [draft, setDraft] = useState(String(value)); useEffect(() => setDraft(String(value)), [value]); return <Field label={label}><input type="number" value={draft} min={min} max={max} step={step} onChange={e => setDraft(e.target.value)} onBlur={() => { if (draft !== String(value) && draft.trim() && Number.isFinite(+draft))
    onChange(+draft); setDraft(String(value)); }} onKeyDown={e => { if (e.key === 'Enter')
    e.currentTarget.blur(); }}/></Field>; }
export function Check({ label, value, onChange }: {
    label: string;
    value: boolean;
    onChange: (v: boolean) => void;
}) { return <label className="bx-check"><input type="checkbox" checked={value} onChange={e => onChange(e.target.checked)}/>{label}</label>; }
export function Panel({ title, open = false, children }: {
    title: string;
    open?: boolean;
    children: ReactNode;
}) { return <details className="bx-panel" open={open || undefined}><summary>{title}</summary><div>{children}</div></details>; }
export function Dialog({ title, onClose, children }: {
    title: string;
    onClose: () => void;
    children: ReactNode;
}) { const ref = useRef<HTMLDialogElement>(null); useEffect(() => { const opener = document.activeElement as HTMLElement, node = ref.current; node?.showModal(); return () => { node?.close(); opener?.focus(); }; }, []); return <dialog ref={ref} className="bx-dialog" aria-labelledby="bx-dialog-title" onCancel={e => { e.preventDefault(); onClose(); }}><header><h2 id="bx-dialog-title">{title}</h2><button type="button" aria-label="Close dialog" onClick={onClose}>×</button></header>{children}</dialog>; }
export function TemplateThumb({ template: t }: {
    template: Template;
}) { const max = Math.max(...Object.values(t.dimensions)), w = 40 * t.dimensions.width / max + 14, h = 40 * t.dimensions.height / max + 10, d = 12 * t.dimensions.depth / max + 5, x = (100 - w - d) / 2, y = (76 - h - d) / 2; return <svg width="100" height="76" viewBox="0 0 100 76" aria-hidden="true"><ellipse cx="50" cy="69" rx="29" ry="3" fill="currentColor" opacity=".12"/><g stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round"><path d={`M${x} ${y + d}l${d} -${d}h${w}v${h}l-${d} ${d}h-${w}z`} fill="currentColor" fillOpacity=".12"/><path d={`M${x} ${y + d}h${w}l${d} -${d}M${x + w} ${y + d}v${h}`} fill="none"/>{t.geometry === 'rigid' && <path d={`M${x} ${y + d + h * .22}h${w}l${d} -${d}`} fill="none"/>}{t.geometry === 'mailer' && <path d={`M${x} ${y + d + 5}h${w}m-${w * .65} -5v8h${w * .3}v-8`} fill="none"/>}{['sleeve', 'drawer'].includes(t.geometry) && <rect x={x + 3} y={y + d + 3} width={w - 6} height={h - 6} fill="none"/>}<path d={`M${x + 5} ${y + d + h * .4}h${w * .6}m-${w * .6} 5h${w * .4}`} opacity=".7"/></g></svg>; }
function FaceCanvasView({ config, face, assets, revision, onChange }: {
    config: Config;
    face: Face;
    assets: Assets;
    revision: number;
    onChange?: (p: Partial<Placement>) => void;
}) {
    const ref = useRef<HTMLCanvasElement>(null), drag = useRef<{
        x: number;
        y: number;
        px: number;
        py: number;
    } | null>(null);
    const [w, h] = faceSize(face, config.dimensions);
    useEffect(() => { const c = ref.current; if (!c)
        return; const p = paintFace(config, face, assets, 480); c.width = p.width; c.height = p.height; c.getContext('2d')!.drawImage(p, 0, 0); p.width = p.height = 1; }, [config, face, assets, revision]);
    function move(e: PointerEvent<HTMLCanvasElement>) { if (!drag.current || !onChange)
        return; const rect = e.currentTarget.getBoundingClientRect(); onChange({ x: Math.max(-100, Math.min(100, drag.current.px + (e.clientX - drag.current.x) / rect.width * 100)), y: Math.max(-100, Math.min(100, drag.current.py + (e.clientY - drag.current.y) / rect.height * 100)) }); }
    return <canvas ref={ref} className={onChange ? 'bx-face-canvas bx-draggable' : 'bx-face-canvas'} style={{ aspectRatio: w / h }} role="img" aria-label={`${face} artwork ${onChange ? 'positioning preview; use position controls for keyboard editing' : 'preview'}`} onPointerDown={e => { if (!onChange)
        return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: config.faces[face].x, py: config.faces[face].y }; }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}/>;
}

// Placement callbacks read the current model through the studio ref. Unrelated
// camera, material and export edits do not need to repaint the face canvases.
export const FaceCanvas = memo(FaceCanvasView, (a, b) => a.face === b.face && a.assets === b.assets && a.config.faces[a.face] === b.config.faces[b.face] && a.config.dimensions === b.config.dimensions && Boolean(a.onChange) === Boolean(b.onChange));
