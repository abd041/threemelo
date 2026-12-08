'use client';
import { useId } from 'react';
import type { ReactNode } from 'react';
export function NumberField({ label, value, onChange, min = 0, max = 1e6, integer = false, error, hint, percent = false }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; integer?: boolean; error?: string; hint?: string; percent?: boolean }) {
  const id = useId(), factor = percent ? 100 : 1;
  return <div className="pc-field"><label htmlFor={id}>{label}</label><input id={id} type="number" inputMode={integer ? 'numeric' : 'decimal'} min={min * factor} max={max * factor} step={integer ? 1 : 'any'} value={Number.isFinite(value) ? Number((value * factor).toPrecision(12)) : ''} onChange={e => onChange(e.target.value === '' ? NaN : Number(e.target.value) / factor)} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-help` : undefined}/>{(error || hint) && <small id={`${id}-help`} className={error ? 'pc-error' : ''}>{error || hint}</small>}</div>;
}
export function SelectField({ label, value, onChange, children, hint }: { label: string; value: string; onChange: (s: string) => void; children: ReactNode; hint?: string }) {
  const id = useId(); return <div className="pc-field"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={e => onChange(e.target.value)} aria-describedby={hint ? `${id}-help` : undefined}>{children}</select>{hint && <small id={`${id}-help`}>{hint}</small>}</div>;
}
export function TextField({ label, value, onChange, max = 120, type = 'text' }: { label: string; value: string; onChange: (s: string) => void; max?: number; type?: 'text' | 'date' | 'search' }) {
  const id = useId(); return <div className="pc-field"><label htmlFor={id}>{label}</label><input id={id} type={type} value={value} maxLength={max} onChange={e => onChange(e.target.value)}/></div>;
}
export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (b: boolean) => void }) {
  return <label className="pc-check"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)}/><span>{label}</span></label>;
}
export function Section({ title, children, open = false }: { title: string; children: ReactNode; open?: boolean }) {
  return <details className="pc-section" open={open || undefined}><summary>{title}</summary><div className="pc-section-body">{children}</div></details>;
}
