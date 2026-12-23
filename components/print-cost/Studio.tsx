'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Field, NumberInput, issueFor } from './Fields.tsx';
import Results from './Results.tsx';
import {
  bounds, calculate, defaultInput, money, validateInput,
  filamentGramsFromMeters, filamentMetersFromGrams,
} from '../../lib/print-cost/engine.ts';
import { currencies } from '../../lib/print-cost/types.ts';
import type { BusinessHeader, CostInput, Currency, Library, MaterialRow, Quote, Technology } from '../../lib/print-cost/types.ts';
import { materials, resinMaterials, examplePresets } from '../../lib/print-cost/quick-presets.ts';
import { emptyLibrary, parseLibrary, printerFromInput, STORAGE_KEY, STORAGE_LIMIT, writeLibrary } from '../../lib/print-cost/storage.ts';
import { readShare, readTransfer } from '../../lib/print-cost/transfer.ts';
import type { Transfer } from '../../lib/print-cost/transfer.ts';

const ImportPanel = dynamic(() => import('./ImportPanel.tsx'), {
  ssr: false,
  loading: () => <p className="pc-hint">Loading local file importer…</p>,
});

const BusinessSections = dynamic(() => import('./BusinessSections.tsx'), {
  ssr: false,
  loading: () => <p className="pc-hint">Loading business pricing controls…</p>,
});

const emptyQuote = (): Quote => ({
  business: '',
  customer: '',
  reference: '',
  date: '',
  validUntil: '',
  notes: '',
});

const uid = () => typeof crypto !== 'undefined' && crypto.randomUUID
  ? crypto.randomUUID()
  : `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function Studio() {
  const [input, setInput] = useState<CostInput>(() => defaultInput());
  const [tab, setTab] = useState<'quick' | 'advanced' | 'import'>('quick');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState('Showing editable example defaults — enter your own weight, print time and filament price or import a sliced file.');
  const [library, setLibrary] = useState<Library>(() => emptyLibrary());
  const [selectedProject, setSelectedProject] = useState('');
  const [selectedPrinter, setSelectedPrinter] = useState('');
  const [printerProfileName, setPrinterProfileName] = useState('');
  const [quote, setQuote] = useState<Quote>(() => emptyQuote());
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [autoSampleImport, setAutoSampleImport] = useState(false);
  const [lengthHelperOpen, setLengthHelperOpen] = useState<string | null>(null);
  const [helperMeters, setHelperMeters] = useState('10');
  const [helperDiameter, setHelperDiameter] = useState('1.75');
  const nextRow = useRef(2);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        const loaded = parseLibrary(raw);
        setLibrary(loaded);
        if (loaded.businessHeader) {
          setQuote(q => ({
            ...q,
            business: q.business || loaded.businessHeader!.business,
            reference: q.reference || loaded.businessHeader!.referencePrefix,
            notes: q.notes || loaded.businessHeader!.defaultNotes,
          }));
        }
      }
    } catch {
      setStatus('Saved browser history could not be read; starting with a clean session without deleting storage.');
    }

    const hash = window.location.hash;
    try {
      const shared = readShare(hash);
      if (shared) {
        setInput(shared);
        setTab(shared.level);
        setDirty(true);
        setStatus('Restored non-PII shared estimate link. All numbers are editable.');
        window.history.replaceState(null, '', window.location.pathname);
        return;
      }
      const incoming = readTransfer(hash);
      if (incoming) {
        setTransfer(incoming);
        setStatus('Review the transferred estimate below before applying it.');
      }
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Incoming link data was invalid and ignored.');
    }
  }, []);

  const issues = useMemo(() => validateInput(input), [input]);
  const hasDraftErrors = Object.keys(drafts).length > 0;
  const result = useMemo(() => {
    if (hasDraftErrors || issues.length) return null;
    try { return calculate(input); } catch { return null; }
  }, [hasDraftErrors, issues, input]);

  function update<K extends keyof CostInput>(key: K, value: CostInput[K]) {
    setDirty(true);
    setInput(prev => ({ ...prev, [key]: value }));
  }

  function setDraft(key: string, raw: string, apply: (v: number) => void, min: number, max: number, integer?: boolean) {
    setDirty(true);
    const trimmed = raw.trim();
    const num = Number(trimmed);
    const ok = Boolean(trimmed) && Number.isFinite(num) && num >= min && num <= max && (!integer || Number.isInteger(num));
    if (ok) {
      setDrafts(prev => { if (!(key in prev)) return prev; const next = { ...prev }; delete next[key]; return next; });
      apply(num);
    } else {
      setDrafts(prev => ({ ...prev, [key]: raw }));
    }
  }

  function numProps<K extends keyof typeof bounds>(key: K, label: string, extra: Record<string, unknown> = {}) {
    const [min, max, integer] = bounds[key];
    return {
      id: `pc-${key}`,
      label,
      value: input[key] as number,
      drafts,
      field: key,
      min,
      max,
      integer,
      error: issueFor(issues, key),
      onDraft: (field: string, raw: string, _a: (v: number) => void, lo: number, hi: number, isInt?: boolean) =>
        setDraft(field, raw, v => update(key, (extra.percent ? v / 100 : v) as CostInput[K]), lo, hi, isInt),
      ...extra,
    };
  }

  function switchTechnology(nextTech: Technology) {
    if (nextTech === input.technology) return;
    setDirty(true);
    setInput(prev => ({
      ...prev,
      technology: nextTech,
      watts: nextTech === 'resin' && prev.watts === 150 ? 65 : nextTech === 'fdm' && prev.watts === 65 ? 150 : prev.watts,
    }));
    setStatus(nextTech === 'resin'
      ? 'Switched to Resin (SLA/MSLA/DLP) mode. Your FDM filament values remain saved if you switch back.'
      : 'Switched to Filament (FDM/FFF) mode. Your resin settings remain saved if you switch back.');
  }

  function switchTab(next: 'quick' | 'advanced' | 'import') {
    setTab(next);
    if (next === 'quick' || next === 'advanced') {
      setInput(prev => ({ ...prev, level: next }));
    }
  }

  function updateMaterial(index: number, patch: Partial<MaterialRow>) {
    setDirty(true);
    setInput(prev => ({
      ...prev,
      materials: prev.materials.map((m, i) => i === index ? { ...m, ...patch } : m),
    }));
  }

  function addMaterial() {
    if (input.materials.length >= 16) return;
    const id = `material-${nextRow.current++}`;
    setDirty(true);
    setInput(prev => ({
      ...prev,
      materials: [...prev.materials, { id, material: 'PLA', color: '', grams: 25, priceKg: 25, density: 1.24, extraGrams: 0 }],
    }));
  }

  function removeMaterial(index: number) {
    if (input.materials.length <= 1) return;
    const prefix = `materials.${index}.`;
    setDrafts(prev => Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith(prefix))));
    setDirty(true);
    setInput(prev => ({ ...prev, materials: prev.materials.filter((_, i) => i !== index) }));
  }

  function persist(next: Library, okMessage: string) {
    try {
      writeLibrary(window.localStorage, next);
      setLibrary(next);
      setStatus(okMessage);
      return true;
    } catch {
      setStatus('Browser storage is unavailable or full; your current calculation stays active in this tab.');
      return false;
    }
  }

  function saveProject() {
    if (!result) return;
    if (library.projects.length >= STORAGE_LIMIT) { setStatus(`Limit of ${STORAGE_LIMIT} saved calculations reached.`); return; }
    const id = uid(), name = input.project.trim().slice(0, 120) || 'Saved print calculation';
    const next: Library = { ...library, projects: [...library.projects, { id, name, input, savedAt: new Date().toISOString() }] };
    if (persist(next, `Saved "${name}" locally.`)) setSelectedProject(id);
  }
  function updateProject() {
    if (!result || !selectedProject) return;
    const next: Library = { ...library, projects: library.projects.map(p => p.id === selectedProject ? { ...p, input, savedAt: new Date().toISOString() } : p) };
    persist(next, 'Updated saved calculation.');
  }
  function loadProject() {
    const found = library.projects.find(p => p.id === selectedProject);
    if (!found) return;
    setDrafts({});
    setInput(found.input);
    setTab(found.input.level);
    setDirty(true);
    setStatus(`Loaded "${found.name}".`);
  }
  function renameProject() {
    const name = input.project.trim().slice(0, 120);
    if (!selectedProject || !name) return;
    persist({ ...library, projects: library.projects.map(p => p.id === selectedProject ? { ...p, name, input: { ...p.input, project: name } } : p) }, `Renamed saved calculation to "${name}".`);
  }
  function deleteProject() {
    if (!selectedProject) return;
    if (persist({ ...library, projects: library.projects.filter(p => p.id !== selectedProject) }, 'Deleted saved calculation.')) setSelectedProject('');
  }
  function clearHistory() {
    if (!library.projects.length || !window.confirm('Remove all saved calculations from this browser?')) return;
    if (persist({ ...library, projects: [] }, 'Cleared saved calculation history.')) setSelectedProject('');
  }

  function savePrinter() {
    if (!result) return;
    if (library.printers.length >= STORAGE_LIMIT) { setStatus(`Limit of ${STORAGE_LIMIT} saved printer profiles reached.`); return; }
    const id = uid(), name = (printerProfileName || input.printerName).trim().slice(0, 120) || 'Custom printer';
    const profile = printerFromInput(input, id, name);
    if (persist({ ...library, printers: [...library.printers, profile] }, `Saved printer profile "${name}".`)) setSelectedPrinter(id);
  }
  function updatePrinter() {
    if (!result || !selectedPrinter) return;
    const found = library.printers.find(p => p.id === selectedPrinter);
    if (!found) return;
    const updated = printerFromInput(input, found.id, found.name);
    persist({ ...library, printers: library.printers.map(p => p.id === found.id ? updated : p) }, `Updated printer profile "${found.name}".`);
  }
  function loadPrinter() {
    const p = library.printers.find(x => x.id === selectedPrinter);
    if (!p) return;
    setDrafts({});
    setDirty(true);
    setInput(prev => ({
      ...prev,
      printerName: p.name,
      watts: p.watts,
      purchase: p.purchase,
      residual: p.residual,
      lifetime: p.lifetime,
      maintenanceHour: p.maintenanceHour,
      replacementHour: p.replacementHour,
      machineHour: p.machineHour,
      machineMode: p.machineMode,
    }));
    setStatus(`Loaded printer profile "${p.name}".`);
  }
  function renamePrinter() {
    const name = printerProfileName.trim().slice(0, 120);
    if (!selectedPrinter || !name) return;
    persist({ ...library, printers: library.printers.map(p => p.id === selectedPrinter ? { ...p, name } : p) }, `Renamed printer profile to "${name}".`);
  }
  function deletePrinter() {
    if (!selectedPrinter) return;
    if (persist({ ...library, printers: library.printers.filter(p => p.id !== selectedPrinter) }, 'Deleted printer profile.')) setSelectedPrinter('');
  }

  function saveBusinessHeader(header: BusinessHeader) {
    if (!header.business && !header.referencePrefix && !header.defaultNotes) {
      setStatus('Enter a business name, reference prefix, or default terms before saving.');
      return;
    }
    persist({ ...library, businessHeader: header }, 'Saved business header locally (never includes customer details).');
  }

  function clearBusinessHeader() {
    const next: Library = { version: 1, projects: library.projects, printers: library.printers };
    persist(next, 'Cleared saved business header.');
  }

  function applyExample(presetIndex: number) {
    const preset = examplePresets[presetIndex];
    if (!preset) return;
    if (dirty && !window.confirm(`Load the "${preset.label}" example and replace your current inputs?`)) return;
    const next = preset.build();
    setDrafts({});
    setInput(next);
    setTab(next.level);
    setDirty(false);
    setStatus(`Loaded example: ${preset.label} (${preset.summary}).`);
  }

  function resetDefaults() {
    setDrafts({});
    setInput(defaultInput());
    setTab('quick');
    setDirty(false);
    setTransfer(null);
    setStatus('Reset to starter example defaults.');
  }

  function applyTransfer() {
    if (!transfer) return;
    const patch: Partial<CostInput> = {};
    if (transfer.grams !== undefined) {
      patch.materials = input.materials.map((m, i) => i ? m : {
        ...m,
        grams: Math.round(transfer.grams! * 1000) / 1000,
        density: transfer.density ?? m.density,
      });
      patch.materialScope = 'item';
    }
    if (transfer.hours !== undefined) {
      patch.hours = Math.floor(transfer.hours);
      patch.minutes = Math.round(((transfer.hours % 1) * 60) * 100) / 100;
      patch.durationScope = 'job';
    }
    setDrafts({});
    setDirty(true);
    setInput(prev => ({ ...prev, ...patch }));
    setTransfer(null);
    window.history.replaceState(null, '', window.location.pathname);
    setStatus(`Applied reviewed estimate from ${transfer.source === 'stl-volume' ? 'STL Volume Calculator' : 'G-code Viewer'}.`);
  }

  const hasSavedAdvancedValues = input.level === 'quick' && (
    input.purchase > 0 || input.machineHour > 0 || input.laborItemMinutes > 0 || input.laborJobMinutes > 0 ||
    input.failureRate > 0 || input.marketplaceRate > 0 || input.paymentRate > 0 || input.packagingItem > 0
  );

  return (
    <div className="pc-studio">
      {/* Top control strip: Technology switcher + Workflow tabs */}
      <div className="pc-topbar">
        <div className="pc-tech-switch" role="group" aria-label="3D printing process">
          <button
            type="button"
            aria-pressed={input.technology === 'fdm'}
            onClick={() => switchTechnology('fdm')}
          >
            Filament (FDM / FFF)
          </button>
          <button
            type="button"
            aria-pressed={input.technology === 'resin'}
            onClick={() => switchTechnology('resin')}
          >
            Resin (SLA / MSLA)
          </button>
        </div>

        <div className="pc-modes" role="group" aria-label="Calculator workflow">
          <button type="button" aria-pressed={tab === 'quick'} onClick={() => switchTab('quick')}>
            Quick Estimate
          </button>
          <button type="button" aria-pressed={tab === 'advanced'} onClick={() => switchTab('advanced')}>
            Business Pricing
          </button>
          <button type="button" aria-pressed={tab === 'import'} onClick={() => switchTab('import')}>
            Import Print File
          </button>
        </div>
      </div>

      {/* Onboarding examples & defaults indicator */}
      <div className="pc-onboarding">
        <span className={`pc-state-pill${dirty ? ' is-custom' : ''}`}>
          {dirty ? 'Your custom values' : 'Example defaults'}
        </span>
        <div className="pc-examples" role="group" aria-label="One-click illustrative examples">
          {examplePresets.map((ex, i) => (
            <button key={ex.id} type="button" className="pc-chip" title={ex.summary} onClick={() => applyExample(i)}>
              {ex.label}
            </button>
          ))}
          <button
            type="button"
            className="pc-chip"
            onClick={() => { setTab('import'); setAutoSampleImport(true); }}
          >
            Import sample file
          </button>
        </div>
      </div>

      <p className="pc-notice" role="status" aria-live="polite">{status}</p>

      {transfer && (
        <section className="pc-transfer" aria-label="Transferred estimate">
          <h2>Review transferred estimate ({transfer.source === 'stl-volume' ? 'STL Volume Calculator' : 'G-code Viewer'})</h2>
          <p className="pc-hint">
            {transfer.grams !== undefined && `Estimated solid weight: ${transfer.grams.toFixed(3)} g. `}
            {transfer.hours !== undefined && `Reported print time: ${transfer.hours.toFixed(3)} hours. `}
            Review before applying — STL solid weight assumes 100% solid material.
          </p>
          <div className="pc-actions">
            <button type="button" className="pc-primary" onClick={applyTransfer}>Apply reviewed estimate</button>
            <button type="button" onClick={() => { setTransfer(null); window.history.replaceState(null, '', window.location.pathname); }}>Dismiss</button>
          </div>
        </section>
      )}

      {tab === 'import' && (
        <ImportPanel
          input={input}
          autoSample={autoSampleImport}
          onAutoSampleConsumed={() => setAutoSampleImport(false)}
          onStatus={setStatus}
          onApply={(patch, msg) => {
            setDrafts({});
            setDirty(true);
            setInput(prev => ({ ...prev, ...patch }));
            setTab(input.level);
            setStatus(msg);
          }}
        />
      )}

      <div className="pc-layout">
        <div className="pc-inputs">
          <section className="pc-basics" aria-label="Core print inputs">
            <div className="pc-section-heading">
              <h2>{input.technology === 'resin' ? 'Resin print details' : 'Print & filament details'}</h2>
              <span>Currency symbol only — no FX conversion</span>
            </div>

            <div className="pc-grid">
              <Field id="pc-project" label="Project name">
                <input
                  id="pc-project"
                  maxLength={120}
                  value={input.project}
                  onChange={e => update('project', e.target.value)}
                />
              </Field>
              <Field id="pc-currency" label="Display currency">
                <select
                  id="pc-currency"
                  value={input.currency}
                  onChange={e => update('currency', e.target.value as Currency)}
                >
                  {currencies.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
            </div>

            {input.technology === 'fdm' ? (
              <div className="pc-materials-wrap">
                {input.materials.map((m, i) => {
                  const scopeLabel = input.level === 'quick' ? 'item' : input.materialScope;
                  const gKey = `materials.${i}.grams`;
                  const pKey = `materials.${i}.priceKg`;
                  const dKey = `materials.${i}.density`;
                  const eKey = `materials.${i}.extraGrams`;
                  const matRef = materials.find(x => x.name === m.material);
                  const metersEst = filamentMetersFromGrams(m.grams, Number(helperDiameter) || 1.75, m.density);
                  return (
                    <fieldset key={m.id} className="pc-material">
                      <legend>
                        {input.materials.length > 1 ? `Material ${i + 1}` : 'Filament spool'}
                      </legend>
                      <div className="pc-grid">
                        <Field id={`pc-mat-type-${i}`} label={`Material ${i + 1} type`} hint={matRef?.note}>
                          <select
                            id={`pc-mat-type-${i}`}
                            value={m.material}
                            onChange={e => {
                              const nextName = e.target.value;
                              const ref = materials.find(x => x.name === nextName);
                              updateMaterial(i, { material: nextName, ...(ref ? { density: ref.density } : {}) });
                            }}
                          >
                            {materials.map(x => <option key={x.name} value={x.name}>{x.name}</option>)}
                            {!materials.some(x => x.name === m.material) && <option value={m.material}>{m.material}</option>}
                          </select>
                        </Field>
                        <NumberInput
                          id={`pc-mat-grams-${i}`}
                          label={`Filament weight ${i + 1}`}
                          unit={`g / ${scopeLabel}`}
                          value={m.grams}
                          drafts={drafts}
                          field={gKey}
                          min={0}
                          max={1e6}
                          error={issueFor(issues, gKey)}
                          onDraft={(f, raw, _a, lo, hi) => setDraft(f, raw, v => updateMaterial(i, { grams: v }), lo, hi)}
                          hint={`≈ ${metersEst.toFixed(1)} m at ${helperDiameter} mm · ${m.density} g/cm³`}
                        />
                        <NumberInput
                          id={`pc-mat-price-${i}`}
                          label={`Spool price ${i + 1}`}
                          unit={`${input.currency} / kg`}
                          value={m.priceKg}
                          drafts={drafts}
                          field={pKey}
                          min={0}
                          max={1e6}
                          error={issueFor(issues, pKey)}
                          onDraft={(f, raw, _a, lo, hi) => setDraft(f, raw, v => updateMaterial(i, { priceKg: v }), lo, hi)}
                        />
                        {input.level === 'advanced' ? (
                          <NumberInput
                            id={`pc-mat-extra-${i}`}
                            label={`Supports & purge tower ${i + 1}`}
                            unit={`g / ${scopeLabel}`}
                            value={m.extraGrams}
                            drafts={drafts}
                            field={eKey}
                            min={0}
                            max={1e6}
                            error={issueFor(issues, eKey)}
                            onDraft={(f, raw, _a, lo, hi) => setDraft(f, raw, v => updateMaterial(i, { extraGrams: v }), lo, hi)}
                            hint="AMS/MMU flush, prime tower or sacrificial supports."
                          />
                        ) : (
                          <Field id={`pc-mat-color-${i}`} label="Color / brand (optional)">
                            <input
                              id={`pc-mat-color-${i}`}
                              maxLength={120}
                              placeholder="e.g. Matte Black"
                              value={m.color}
                              onChange={e => updateMaterial(i, { color: e.target.value })}
                            />
                          </Field>
                        )}
                      </div>

                      <div className="pc-material-footer">
                        <div className="pc-inline-tools">
                          <button
                            type="button"
                            className="pc-link-btn"
                            onClick={() => setLengthHelperOpen(lengthHelperOpen === m.id ? null : m.id)}
                          >
                            {lengthHelperOpen === m.id ? 'Hide length ↔ weight helper' : 'Convert meters → grams'}
                          </button>
                          {input.level === 'advanced' && (
                            <label className="pc-mini-density">
                              Density:
                              <input
                                aria-label={`Density ${i + 1} (g/cm³)`}
                                type="number"
                                step="0.01"
                                min={0.01}
                                max={30}
                                value={drafts[dKey] ?? String(m.density)}
                                onChange={e => setDraft(dKey, e.target.value, v => updateMaterial(i, { density: v }), 0.01, 30)}
                              />
                              g/cm³
                            </label>
                          )}
                        </div>
                        {input.materials.length > 1 && (
                          <button type="button" onClick={() => removeMaterial(i)}>Remove material {i + 1}</button>
                        )}
                      </div>

                      {lengthHelperOpen === m.id && (
                        <div className="pc-length-helper">
                          <div className="pc-grid">
                            <Field id={`pc-len-m-${i}`} label="Filament length" unit="meters">
                              <input id={`pc-len-m-${i}`} type="number" step="any" min={0} max={100000} value={helperMeters} onChange={e => setHelperMeters(e.target.value)} />
                            </Field>
                            <Field id={`pc-len-dia-${i}`} label="Diameter" unit="mm">
                              <select id={`pc-len-dia-${i}`} value={helperDiameter} onChange={e => setHelperDiameter(e.target.value)}>
                                <option value="1.75">1.75 mm</option>
                                <option value="2.85">2.85 mm</option>
                              </select>
                            </Field>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const meters = Number(helperMeters);
                              const dia = Number(helperDiameter);
                              if (!Number.isFinite(meters) || meters < 0) return;
                              const g = Math.round(filamentGramsFromMeters(meters, dia, m.density) * 100) / 100;
                              updateMaterial(i, { grams: g });
                              setLengthHelperOpen(null);
                              setStatus(`Converted ${meters} m (${dia} mm, ${m.density} g/cm³) → ${g} g.`);
                            }}
                          >
                            Apply {Number.isFinite(Number(helperMeters)) && Number(helperMeters) >= 0
                              ? `${filamentGramsFromMeters(Number(helperMeters), Number(helperDiameter) || 1.75, m.density).toFixed(2)} g`
                              : 'converted weight'}
                          </button>
                        </div>
                      )}
                    </fieldset>
                  );
                })}
                {input.materials.length < 16 && (
                  <button type="button" onClick={addMaterial}>+ Add another filament / color</button>
                )}
              </div>
            ) : (
              <fieldset className="pc-material">
                <legend>Photopolymer resin</legend>
                <div className="pc-grid">
                  <Field id="pc-resin-type" label="Resin type">
                    <select
                      id="pc-resin-type"
                      value={input.resinName}
                      onChange={e => {
                        const chosen = resinMaterials.find(r => r.name === e.target.value);
                        update('resinName', e.target.value);
                        if (chosen) {
                          update('resinDensity', chosen.density);
                          update('resinBottlePrice', chosen.bottlePrice);
                          update('resinBottleMl', chosen.bottleMl);
                        }
                      }}
                    >
                      {resinMaterials.map(r => <option key={r.name} value={r.name}>{r.name}</option>)}
                      {!resinMaterials.some(r => r.name === input.resinName) && <option value={input.resinName}>{input.resinName}</option>}
                    </select>
                  </Field>
                  <NumberInput {...numProps('resinMl', 'Model resin volume', { unit: `mL / ${input.level === 'quick' ? 'item' : input.materialScope}`, hint: 'From Lychee, Chitubox, or PrusaSlicer.' })} />
                  <NumberInput {...numProps('resinExtraMl', 'Supports, raft & drain waste', { unit: `mL / ${input.level === 'quick' ? 'item' : input.materialScope}`, hint: 'Uncured resin stuck to model + supports.' })} />
                  <NumberInput {...numProps('resinBottlePrice', 'Resin bottle price', { unit: `${input.currency} / bottle` })} />
                  <NumberInput {...numProps('resinBottleMl', 'Bottle volume', { unit: 'mL', hint: 'Common bottles: 500 mL or 1,000 mL.' })} />
                </div>
              </fieldset>
            )}

            <div className="pc-grid pc-core-grid">
              <NumberInput {...numProps('hours', 'Print time (hours)', { unit: `hr / ${input.level === 'quick' ? 'job' : input.durationScope}` })} />
              <NumberInput {...numProps('minutes', 'Additional minutes', { unit: 'min' })} />
              <NumberInput {...numProps('watts', 'Average printer power', { unit: 'W', hint: 'Steady average draw — not peak PSU wattage.' })} />
              <NumberInput {...numProps('electricityRate', 'Electricity rate', { unit: `${input.currency} / kWh` })} />
              <NumberInput {...numProps('quantity', 'Number of items', { unit: 'items', hint: 'Total good parts in this estimate.' })} />
            </div>

            {hasSavedAdvancedValues && (
              <p className="pc-callout">
                Your Business Pricing settings (machine wear, labor, failures, or selling fees) are preserved and excluded from Quick Estimate. Switch back to <strong>Business Pricing</strong> anytime to include them.
              </p>
            )}
          </section>

          {input.level === 'advanced' && (
            <BusinessSections
              input={input}
              result={result}
              issues={issues}
              drafts={drafts}
              setDraft={setDraft}
              update={update}
              library={library}
              selectedProject={selectedProject}
              setSelectedProject={setSelectedProject}
              selectedPrinter={selectedPrinter}
              setSelectedPrinter={setSelectedPrinter}
              printerProfileName={printerProfileName}
              setPrinterProfileName={setPrinterProfileName}
              onSaveProject={saveProject}
              onUpdateProject={updateProject}
              onLoadProject={loadProject}
              onRenameProject={renameProject}
              onDeleteProject={deleteProject}
              onClearHistory={clearHistory}
              onSavePrinter={savePrinter}
              onUpdatePrinter={updatePrinter}
              onLoadPrinter={loadPrinter}
              onRenamePrinter={renamePrinter}
              onDeletePrinter={deletePrinter}
              onReplaceLibrary={(next, msg) => { persist(next, msg); }}
              onStatus={setStatus}
            />
          )}

          <div className="pc-reset">
            <span>Local calculations only · No account required</span>
            <button type="button" onClick={resetDefaults}>Reset defaults</button>
          </div>
        </div>

        <Results
          input={input}
          result={result}
          quote={quote}
          setQuote={setQuote}
          savedHeader={library.businessHeader}
          onSaveHeader={saveBusinessHeader}
          onClearHeader={clearBusinessHeader}
          onStatus={setStatus}
        />
      </div>

      {/* Compact sticky live-result bar for mobile screens (safe-area aware, never obscures fields) */}
      <div className="pc-sticky-mobile" role="region" aria-label="Live cost summary">
        <div className="pc-sticky-nums">
          {result ? (
            <>
              <div>
                <span>Production</span>
                <strong>{money(result.production, input.currency)}</strong>
              </div>
              {input.level === 'advanced' && (
                <div>
                  <span>Sell price</span>
                  <strong className={result.profit < 0 ? 'pc-error' : ''}>{money(result.price, input.currency)}</strong>
                </div>
              )}
            </>
          ) : (
            <strong className="pc-error">Check invalid inputs</strong>
          )}
        </div>
        <a href="#pc-results" className="pc-sticky-btn">Breakdown ↓</a>
      </div>
    </div>
  );
}
