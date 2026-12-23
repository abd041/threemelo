'use client';
import { useRef, useState } from 'react';
import { Field, NumberInput, Section, issueFor } from './Fields.tsx';
import type { SetDraft } from './Fields.tsx';
import { bounds, money } from '../../lib/print-cost/engine.ts';
import { printers, marketplacePresets } from '../../lib/print-cost/presets.ts';
import { exportLibraryJson, importLibraryJson } from '../../lib/print-cost/storage.ts';
import { downloadFile } from '../../lib/print-cost/exports.ts';
import type { CostInput, CostResult, FeeBase, Issue, Library, PricingMethod } from '../../lib/print-cost/types.ts';

export default function BusinessSections({
  input, result, issues, drafts, setDraft, update,
  library, selectedProject, setSelectedProject, selectedPrinter, setSelectedPrinter,
  printerProfileName, setPrinterProfileName,
  onSaveProject, onUpdateProject, onLoadProject, onRenameProject, onDeleteProject, onClearHistory,
  onSavePrinter, onUpdatePrinter, onLoadPrinter, onRenamePrinter, onDeletePrinter, onReplaceLibrary,
  onStatus,
}: {
  input: CostInput;
  result: CostResult | null;
  issues: Issue[];
  drafts: Record<string, string>;
  setDraft: SetDraft;
  update: <K extends keyof CostInput>(key: K, value: CostInput[K]) => void;
  library: Library;
  selectedProject: string;
  setSelectedProject: (id: string) => void;
  selectedPrinter: string;
  setSelectedPrinter: (id: string) => void;
  printerProfileName: string;
  setPrinterProfileName: (v: string) => void;
  onSaveProject: () => void;
  onUpdateProject: () => void;
  onLoadProject: () => void;
  onRenameProject: () => void;
  onDeleteProject: () => void;
  onClearHistory: () => void;
  onSavePrinter: () => void;
  onUpdatePrinter: () => void;
  onLoadPrinter: () => void;
  onRenamePrinter: () => void;
  onDeletePrinter: () => void;
  onReplaceLibrary: (next: Library, msg: string) => void;
  onStatus: (msg: string) => void;
}) {
  const [presetQuery, setPresetQuery] = useState('');
  const [activeMarketId, setActiveMarketId] = useState('direct');
  const backupRef = useRef<HTMLInputElement>(null);

  const numProps = <K extends keyof typeof bounds>(key: K, label: string, extra: Record<string, unknown> = {}) => {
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
  };

  const filteredPrinters = printers.filter(p =>
    (p.technology === input.technology || p.watts === null) &&
    p.name.toLowerCase().includes(presetQuery.trim().toLowerCase()),
  );
  const currentMarket = marketplacePresets.find(m => m.id === activeMarketId);
  const fmt = (n: number) => money(n, input.currency);

  function applyMarketPreset(id: string) {
    setActiveMarketId(id);
    const p = marketplacePresets.find(m => m.id === id);
    if (!p) return;
    update('marketplaceRate', p.marketplaceRate);
    update('marketplaceFeeBase', p.marketplaceFeeBase);
    update('paymentRate', p.paymentRate);
    update('paymentFeeBase', p.paymentFeeBase);
    update('transactionItem', p.transactionItem);
    update('paymentOrder', p.paymentOrder);
    update('transactionBatch', 0);
    update('paymentBatch', 0);
    onStatus(`Applied ${p.name} fee preset (verified ${p.verifiedDate}). All values remain editable.`);
  }

  function exportBackup() {
    const json = exportLibraryJson(library);
    downloadFile(new Blob([json], { type: 'application/json' }), 'threemelo-print-cost-backup.json');
    onStatus(`Exported ${library.projects.length} saved calculation(s) and ${library.printers.length} printer profile(s).`);
  }

  async function handleBackupUpload(file: File) {
    try {
      if (file.size > 500000) throw Error('Backup file exceeds the 500 KB limit.');
      const text = await file.text();
      const merged = importLibraryJson(text, library, 'merge');
      onReplaceLibrary(merged, `Restored backup (${merged.projects.length} calculation(s), ${merged.printers.length} printer profile(s)).`);
    } catch (e) {
      onStatus(e instanceof Error ? e.message : 'Could not restore backup file.');
    }
  }

  const machineBadge = result ? fmt(result.machine + result.resinWearCost + result.washCureCost) : undefined;
  const laborBadge = result ? fmt(result.labor + result.shared + result.other + result.sellingExpenses) : undefined;
  const failBadge = result ? fmt(result.failure + result.waste) : undefined;
  const priceBadge = result ? `${fmt(result.price)} / ea` : undefined;

  return (
    <div className="pc-business-sections">
      <Section title="1. Batch, plate & material scope" badge={`${input.quantity} items · ${result?.jobs ?? 1} jobs`}>
        <div className="pc-grid">
          <NumberInput {...numProps('itemsPerJob', 'Items per build plate / job', { unit: 'items/plate', hint: 'Number of parts printed together on one plate.' })} />
          <Field id="pc-mat-scope" label="Entered material quantity applies to">
            <select id="pc-mat-scope" value={input.materialScope} onChange={e => update('materialScope', e.target.value as CostInput['materialScope'])}>
              <option value="item">Each individual item</option>
              <option value="job">One full build plate / job</option>
            </select>
          </Field>
          <Field id="pc-dur-scope" label="Entered print time applies to">
            <select id="pc-dur-scope" value={input.durationScope} onChange={e => update('durationScope', e.target.value as CostInput['durationScope'])}>
              <option value="job">Each build plate / job</option>
              <option value="batch">Entire batch combined</option>
            </select>
          </Field>
          <NumberInput {...numProps('lastJobMinutes', 'Partial final plate time', { unit: 'min', hint: 'Leave 0 to use full plate duration when the last plate is only partly full.' })} />
        </div>
        {input.materialScope === 'job' && (
          <label className="pc-check">
            <input type="checkbox" checked={input.fullLastMaterial} onChange={e => update('fullLastMaterial', e.target.checked)} />
            Charge full plate material on a partially filled final plate
          </label>
        )}
      </Section>

      <Section title="2. Printer wear, electricity & presets" badge={machineBadge}>
        <div className="pc-grid">
          <Field id="pc-machine-mode" label="Machine wear method">
            <select id="pc-machine-mode" value={input.machineMode} onChange={e => update('machineMode', e.target.value as CostInput['machineMode'])}>
              <option value="depreciation">Purchase price depreciation + maintenance</option>
              <option value="manual">Single flat hourly machine rate</option>
            </select>
          </Field>
          {input.machineMode === 'manual' ? (
            <NumberInput {...numProps('machineHour', 'Hourly machine rate', { unit: `${input.currency}/hr`, hint: 'Replaces depreciation, maintenance and parts.' })} />
          ) : (
            <>
              <NumberInput {...numProps('purchase', 'Printer purchase price', { unit: input.currency, hint: 'Set 0 to exclude depreciation.' })} />
              <NumberInput {...numProps('residual', 'Resale / residual value', { unit: input.currency })} />
              <NumberInput {...numProps('lifetime', 'Expected printing lifetime', { unit: 'hours', hint: 'Typical hobby/prosumer printers: 2,500–4,500 h.' })} />
              <NumberInput {...numProps('maintenanceHour', 'Maintenance & nozzles', { unit: `${input.currency}/hr` })} />
              <NumberInput {...numProps('replacementHour', 'Replacement parts reserve', { unit: `${input.currency}/hr` })} />
            </>
          )}
        </div>

        {input.technology === 'resin' && (
          <div className="pc-subsection">
            <h3>Resin post-processing, cleaning &amp; consumables</h3>
            <p className="pc-hint">
              Dedicated resin wear &amp; cleaning fields — avoid adding FEP or LCD costs again in maintenance/hour above.
            </p>
            <div className="pc-grid">
              <NumberInput {...numProps('washCureMinutes', 'Wash & UV cure time', { unit: 'min/plate' })} />
              <NumberInput {...numProps('washCureWatts', 'Wash & cure station power', { unit: 'W' })} />
              <NumberInput {...numProps('ipaMl', 'IPA / cleaning solvent used', { unit: 'mL/plate' })} />
              <NumberInput {...numProps('ipaPriceLiter', 'IPA / cleaner price', { unit: `${input.currency}/L` })} />
              <NumberInput {...numProps('fepCost', 'Release film (FEP/ACF) cost', { unit: `${input.currency}/sheet` })} />
              <NumberInput {...numProps('fepPrints', 'Prints per release film', { unit: 'plates' })} />
              <NumberInput {...numProps('lcdCost', 'Replacement LCD screen cost', { unit: input.currency })} />
              <NumberInput {...numProps('lcdHours', 'LCD expected exposure life', { unit: 'hours', hint: 'Monochrome LCD screens are typically ~2,000 h.' })} />
              <NumberInput {...numProps('resinConsumablesItem', 'Gloves, filters & paper towels', { unit: `${input.currency}/item` })} />
              <NumberInput {...numProps('resinDensity', 'Resin density', { unit: 'g/cm³', hint: 'Used for gram equivalents and STL volume conversion.' })} />
            </div>
          </div>
        )}

        <details className="pc-subdetails">
          <summary>Printer presets &amp; saved profiles</summary>
          <Field id="pc-preset-search" label="Search printer presets" hint="Wattages are illustrative steady printing averages — never peak PSU maximums.">
            <input id="pc-preset-search" placeholder="Search Bambu, Prusa, Creality, Elegoo, Anycubic…" value={presetQuery} onChange={e => setPresetQuery(e.target.value)} />
          </Field>
          <div className="pc-preset-list">
            {filteredPrinters.map(p => (
              <button
                key={p.name}
                type="button"
                title={p.note}
                onClick={() => {
                  update('printerName', p.name);
                  if (p.watts !== null) update('watts', p.watts);
                  if (p.purchase !== undefined) update('purchase', p.purchase);
                  if (p.lifetime !== undefined) update('lifetime', p.lifetime);
                  onStatus(`Applied ${p.name}${p.watts !== null ? ` (${p.watts} W avg)` : ''}. ${p.note}`);
                }}
              >
                {p.name}{p.watts !== null ? ` · ${p.watts} W` : ''}
              </button>
            ))}
          </div>
          <div className="pc-grid">
            <Field id="pc-printer-profile-name" label="Printer profile name">
              <input id="pc-printer-profile-name" maxLength={120} value={printerProfileName} onChange={e => setPrinterProfileName(e.target.value)} />
            </Field>
            <Field id="pc-saved-printers" label="Saved printer profiles">
              <select id="pc-saved-printers" value={selectedPrinter} onChange={e => setSelectedPrinter(e.target.value)}>
                <option value="">Choose saved printer…</option>
                {library.printers.map(p => <option key={p.id} value={p.id}>{p.name} ({p.watts} W)</option>)}
              </select>
            </Field>
          </div>
          <div className="pc-actions">
            <button type="button" onClick={onSavePrinter}>Save printer profile</button>
            <button type="button" disabled={!selectedPrinter} onClick={onLoadPrinter}>Load printer</button>
            <button type="button" disabled={!selectedPrinter} onClick={onUpdatePrinter}>Update printer</button>
            <button type="button" disabled={!selectedPrinter} onClick={onRenamePrinter}>Rename printer</button>
            <button type="button" disabled={!selectedPrinter} onClick={onDeletePrinter}>Delete printer</button>
          </div>
        </details>
      </Section>

      <Section title="3. Labor, packaging & additional expenses" badge={laborBadge}>
        <div className="pc-grid">
          <NumberInput {...numProps('laborRate', 'Your hourly labor rate', { unit: `${input.currency}/hr` })} />
          <NumberInput {...numProps('laborItemMinutes', 'Hands-on labor per item', { unit: 'min/item', hint: 'Support removal, cleanup, inspection.' })} />
          <NumberInput {...numProps('laborJobMinutes', 'Setup / plate prep per job', { unit: 'min/plate' })} />
          <NumberInput {...numProps('laborBatchMinutes', 'Slicing / design / admin per batch', { unit: 'min/batch' })} />
          <NumberInput {...numProps('packagingItem', 'Packaging per item', { unit: `${input.currency}/item` })} />
          <NumberInput {...numProps('consumablesItem', 'Hardware / inserts / glue per item', { unit: `${input.currency}/item` })} />
          <NumberInput {...numProps('postProcessItem', 'Sanding / painting per item', { unit: `${input.currency}/item` })} />
          <NumberInput {...numProps('otherItem', 'Other variable cost per item', { unit: `${input.currency}/item` })} />
          <NumberInput {...numProps('shippingBatch', 'Your shipping cost (batch)', { unit: `${input.currency}/batch`, hint: 'Actual postage/courier cost you pay.' })} />
          <NumberInput {...numProps('buyerShippingBatch', 'Shipping billed separately to buyer', { unit: `${input.currency}/batch`, hint: 'Leave 0 if shipping is built into item price. Affects shipping-inclusive platform fees.' })} />
          <NumberInput {...numProps('sharedBatch', 'Other fixed batch cost (CAD/tooling)', { unit: `${input.currency}/batch` })} />
        </div>
      </Section>

      <Section title="4. Failed prints & material waste" badge={failBadge}>
        <div className="pc-grid">
          <NumberInput {...numProps('wasteRate', 'Extra material waste', { unit: '%', percent: true, hint: 'Spool ends, test extrusions, drips (0% if already in purge/supports).' })} />
          <NumberInput {...numProps('failureRate', 'Expected failed print rate', { unit: '%', percent: true, hint: 'Expected retry multiplier: (completion × f) / (1 − f).' })} />
          <NumberInput {...numProps('failureCompletion', 'Average % completed before failure', { unit: '%', percent: true, hint: '100% = full-loss failure; 50% = failures caught halfway on average.' })} />
        </div>
        <p className="pc-hint">Costs repeated when a print fails (shared design, packaging &amp; shipping are never repeated):</p>
        <div className="pc-check-grid">
          <label className="pc-check"><input type="checkbox" checked={input.repeatMaterial} onChange={e => update('repeatMaterial', e.target.checked)} /> Material &amp; waste</label>
          <label className="pc-check"><input type="checkbox" checked={input.repeatElectricity} onChange={e => update('repeatElectricity', e.target.checked)} /> Electricity</label>
          <label className="pc-check"><input type="checkbox" checked={input.repeatMachine} onChange={e => update('repeatMachine', e.target.checked)} /> Printer &amp; resin wear</label>
          <label className="pc-check"><input type="checkbox" checked={input.repeatLabor} onChange={e => update('repeatLabor', e.target.checked)} /> Active labor</label>
        </div>
      </Section>

      <Section title="5. Selling price, marketplace fees & profit" badge={priceBadge} open>
        <div className="pc-grid">
          <Field id="pc-market-preset" label="Marketplace / payment fee preset" hint={currentMarket ? `${currentMarket.note} (Verified ${currentMarket.verifiedDate})` : undefined}>
            <select id="pc-market-preset" value={activeMarketId} onChange={e => applyMarketPreset(e.target.value)}>
              {marketplacePresets.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </Field>
          <Field id="pc-pricing" label="Pricing method" hint="Fee-adjusted markup & target net margin automatically solve for platform fees and tax-inclusive fee bases.">
            <select id="pc-pricing" value={input.pricing} onChange={e => update('pricing', e.target.value as PricingMethod)}>
              <option value="markup">Conventional markup (% over cost)</option>
              <option value="fee-adjusted-markup">Fee-adjusted markup (net profit = markup × cost)</option>
              <option value="margin">Target net profit margin (% of revenue)</option>
              <option value="fixed">Custom selling price</option>
            </select>
          </Field>

          {(input.pricing === 'markup' || input.pricing === 'fee-adjusted-markup') && (
            <NumberInput {...numProps('markupRate', input.pricing === 'fee-adjusted-markup' ? 'Target markup after fees' : 'Markup over all-in cost', { unit: '%', percent: true })} />
          )}
          {input.pricing === 'margin' && (
            <NumberInput {...numProps('marginRate', 'Target net profit margin', { unit: '%', percent: true, hint: 'Net profit ÷ pre-tax item revenue after all fees.' })} />
          )}
          {input.pricing === 'fixed' && (
            <NumberInput {...numProps('fixedPrice', 'Selling price per item', { unit: input.currency })} />
          )}

          <NumberInput {...numProps('orders', 'Separate sales orders in batch', { unit: 'orders', hint: 'Use 1 for a single B2B order, or match item count for individual retail orders.' })} />
          <NumberInput {...numProps('taxRate', 'Sales tax / VAT rate', { unit: '%', percent: true, hint: 'Collected from buyer and remitted (never counted as profit).' })} />
        </div>

        {input.pricing === 'fixed' && (
          <label className="pc-check">
            <input type="checkbox" checked={input.fixedTaxInclusive} onChange={e => update('fixedTaxInclusive', e.target.checked)} />
            Entered selling price already includes sales tax / VAT
          </label>
        )}

        <div className="pc-grid">
          <NumberInput {...numProps('marketplaceRate', 'Marketplace / referral fee', { unit: '%', percent: true })} />
          <Field id="pc-market-base" label="Marketplace % fee applies to">
            <select id="pc-market-base" value={input.marketplaceFeeBase} onChange={e => update('marketplaceFeeBase', e.target.value as FeeBase)}>
              <option value="pre-tax">Item price only (excl. tax &amp; shipping)</option>
              <option value="pre-tax-shipping">Item + buyer shipping (excl. tax — e.g., US Etsy)</option>
              <option value="gross">Gross checkout incl. shipping &amp; tax (e.g., eBay)</option>
            </select>
          </Field>
          <NumberInput {...numProps('paymentRate', 'Payment processing fee', { unit: '%', percent: true })} />
          <Field id="pc-payment-base" label="Payment % fee applies to">
            <select id="pc-payment-base" value={input.paymentFeeBase} onChange={e => update('paymentFeeBase', e.target.value as FeeBase)}>
              <option value="pre-tax">Item price only (excl. tax &amp; shipping)</option>
              <option value="pre-tax-shipping">Item + buyer shipping (excl. tax)</option>
              <option value="gross">Gross checkout incl. shipping &amp; tax (Etsy/Stripe/Shopify)</option>
            </select>
          </Field>
          <NumberInput {...numProps('transactionItem', 'Fixed listing / item fee', { unit: `${input.currency}/item`, hint: 'e.g., $0.20 Etsy listing fee per item sold.' })} />
          <NumberInput {...numProps('paymentOrder', 'Fixed payment fee per order', { unit: `${input.currency}/order`, hint: 'e.g., $0.25 Etsy Payments or $0.30 Stripe/Shopify.' })} />
          <NumberInput {...numProps('transactionBatch', 'Fixed batch transaction fee', { unit: `${input.currency}/batch` })} />
          <NumberInput {...numProps('paymentBatch', 'Fixed batch payment fee', { unit: `${input.currency}/batch` })} />
        </div>
      </Section>

      <Section title="Save, load & back up calculations" badge={`${library.projects.length} saved`}>
        <p className="pc-hint">Stored privately in your browser’s localStorage. Customer names and quotation notes are never saved.</p>
        <div className="pc-grid">
          <Field id="pc-saved-projects" label="Saved calculations">
            <select id="pc-saved-projects" value={selectedProject} onChange={e => setSelectedProject(e.target.value)}>
              <option value="">Choose saved calculation…</option>
              {library.projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.input.technology.toUpperCase()} · {p.input.currency})
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="pc-actions">
          <button type="button" onClick={onSaveProject}>Save calculation</button>
          <button type="button" disabled={!selectedProject} onClick={onLoadProject}>Load calculation</button>
          <button type="button" disabled={!selectedProject} onClick={onUpdateProject}>Update saved</button>
          <button type="button" disabled={!selectedProject} onClick={onRenameProject}>Rename</button>
          <button type="button" disabled={!selectedProject} onClick={onDeleteProject}>Delete</button>
          <button type="button" disabled={!library.projects.length} onClick={onClearHistory}>Clear history</button>
        </div>
        <div className="pc-actions">
          <button type="button" onClick={exportBackup}>Export backup JSON</button>
          <button type="button" onClick={() => backupRef.current?.click()}>Import backup JSON</button>
          <input
            ref={backupRef}
            type="file"
            accept=".json,application/json"
            className="pc-sr"
            aria-label="Import backup JSON file"
            onChange={e => {
              const f = e.target.files?.[0];
              if (f) handleBackupUpload(f);
              e.target.value = '';
            }}
          />
        </div>
      </Section>
    </div>
  );
}
