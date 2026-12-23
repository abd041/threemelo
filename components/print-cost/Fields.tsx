'use client';
import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { Issue } from '../../lib/print-cost/types.ts';

export type SetDraft = (key: string, raw: string, apply: (value: number) => void, min: number, max: number, integer?: boolean) => void;
export const issueFor = (issues: Issue[], field: string) => issues.find(i => i.field === field)?.message;

export function Field({ id, label, hint, error, unit, children }: {
  id: string; label: string; hint?: string; error?: string; unit?: string; children: ReactNode;
}) {
  return (
    <div className="pc-field">
      <label htmlFor={id}>
        <span>{label}</span>
        {unit && <span className="pc-unit-tag">{unit}</span>}
      </label>
      {children}
      {error ? (
        <small id={`${id}-err`} className="pc-error" role="alert">{error}</small>
      ) : hint ? (
        <small id={`${id}-hint`}>{hint}</small>
      ) : null}
    </div>
  );
}

export function NumberInput({ id, label, value, drafts, field, onDraft, min, max, step = 'any', integer, percent, hint, unit, error }: {
  id: string; label: string; value: number; drafts: Record<string, string>; field: string; onDraft: SetDraft;
  min: number; max: number; step?: string; integer?: boolean; percent?: boolean; hint?: string; unit?: string; error?: string;
}) {
  const display = percent ? String(Math.round(value * 100000) / 1000) : String(value);
  const [text, setText] = useState(drafts[field] ?? display);
  useEffect(() => { setText(drafts[field] ?? display); }, [drafts, field, display]);
  const shown = error || (field in drafts ? 'Enter a valid number within the allowed range.' : undefined);
  return (
    <Field id={id} label={label} hint={hint} error={shown} unit={unit}>
      <input
        id={id}
        type="number"
        inputMode={integer ? 'numeric' : 'decimal'}
        min={percent ? min * 100 : min}
        max={percent ? max * 100 : max}
        step={step}
        value={text}
        aria-invalid={Boolean(shown) || undefined}
        aria-describedby={shown ? `${id}-err` : hint ? `${id}-hint` : undefined}
        onChange={e => {
          const raw = e.target.value;
          setText(raw);
          onDraft(field, raw, () => {}, percent ? min * 100 : min, percent ? max * 100 : max, integer);
        }}
      />
    </Field>
  );
}

export function Section({ title, badge, open = false, children }: {
  title: string; badge?: string; open?: boolean; children: ReactNode;
}) {
  return (
    <details className="pc-section" open={open}>
      <summary>
        <span>{title}</span>
        {badge && <span className="pc-sec-badge">{badge}</span>}
      </summary>
      <div className="pc-section-body">{children}</div>
    </details>
  );
}
