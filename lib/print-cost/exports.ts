import { calculate, money, percentageKeys } from './engine.ts';
import {trackDownload} from '../analytics.mjs';
import type { CostInput, Quote, NumericKey } from './types.ts';
export type ReportRow = { label: string; value: string; heading?: boolean };
export function csvCell(value: unknown): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `"${value}"` : '""';
  }
  let s = String(value ?? '');
  // Leading whitespace can hide a spreadsheet formula. Prefix all dangerous text.
  if (/^[\s\uFEFF]*[=+\-@]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
export function costCsv(s: CostInput): string {
  const r = calculate(s);
  const rows: unknown[][] = [['Section', 'Field', 'Value', 'Unit / scope'], ['Project', 'Name', s.project, ''], ['Project', 'Currency', s.currency, 'No exchange conversion'], ['Project', 'Costing mode', s.level, 'Quick excludes advanced expenses']];
  const units: Record<NumericKey, string> = {
    quantity: 'items', itemsPerJob: 'items/job', hours: `hours/${s.level === 'quick' ? 'job' : s.durationScope}`, minutes: `minutes/${s.level === 'quick' ? 'job' : s.durationScope}`,
    lastJobMinutes: 'minutes; 0 uses full job duration', watts: 'W average', electricityRate: `${s.currency}/kWh`, purchase: s.currency, residual: s.currency, lifetime: 'printing hours',
    maintenanceHour: `${s.currency}/hour`, replacementHour: `${s.currency}/hour`, machineHour: `${s.currency}/hour`, laborRate: `${s.currency}/active hour`,
    laborItemMinutes: 'minutes/item', laborJobMinutes: 'minutes/job', laborBatchMinutes: 'minutes/batch', wasteRate: 'decimal fraction', failureRate: 'decimal probability',
    packagingItem: `${s.currency}/item`, consumablesItem: `${s.currency}/item`, postProcessItem: `${s.currency}/item`, otherItem: `${s.currency}/item`, shippingBatch: `${s.currency}/order`, sharedBatch: `${s.currency}/batch`,
    markupRate: 'decimal fraction', marginRate: 'decimal fraction', fixedPrice: `${s.currency}/item`, marketplaceRate: 'decimal fraction', paymentRate: 'decimal fraction', transactionBatch: `${s.currency}/order`, paymentBatch: `${s.currency}/order`, taxRate: 'decimal fraction',
  };
  for (const [k, v] of Object.entries(s)) if (k !== 'materials' && k !== 'project' && k !== 'currency') rows.push(['Input', k, v, percentageKeys.has(k as NumericKey) ? 'decimal fraction' : units[k as NumericKey] || 'option']);
  s.materials.forEach((m, i) => { for (const [k, v] of Object.entries(m)) if (k !== 'id') rows.push([`Material ${i + 1}`, k, v, k === 'grams' || k === 'extraGrams' ? `g per ${s.level === 'quick' ? 'item' : s.materialScope}` : k === 'priceKg' ? `${s.currency}/kg` : k === 'density' ? 'g/cm3' : '']); });
  for (const [k, v] of Object.entries(r)) if (k !== 'categories') rows.push(['Result', k, v ?? 'Undefined (zero denominator)', ['margin', 'markup'].includes(k) ? 'decimal fraction' : 'Batch unless unit/price/hour']);
  for (const c of r.categories) rows.push(['Production breakdown', c.label, c.value, `${s.currency} per batch`]);
  rows.push(['Assumptions', 'Failure model', 'Full repeatable cost per failed attempt; shared labor, packaging and shipping never repeated', ''], ['Assumptions', 'Fees', 'Percentages on pre-tax item revenue; fixed transaction/payment charges once per batch order', ''], ['Assumptions', 'Tax', 'Collected tax excluded from profit; all selling expenses included in item prices', '']);
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
export function summary(s: CostInput): string {
  const r = calculate(s), m = (v: number) => money(v, s.currency);
  return `${s.project || 'Print project'}\nCurrency: ${s.currency} (no exchange conversion)\nMaterial: ${s.materials.map(x => x.material + (x.color ? ' / ' + x.color : '')).join(', ')}\nQuantity: ${s.quantity} items / ${r.jobs} jobs\nProduction cost: ${m(r.production)}\nCost per item: ${m(r.unitCost)}\n${s.level === 'advanced' ? `Selling price per item (before tax): ${m(r.price)}\nEstimated batch profit after entered expenses and fees: ${m(r.profit)}` : 'Quick estimate: material and electricity only; selling price is not configured.'}\nBatch electricity: ${r.energyKwh.toFixed(4)} kWh\nAssumptions: ${s.hours} h ${s.minutes} min per ${s.level === 'quick' ? 'job' : s.durationScope}; ${s.watts} W; ${s.electricityRate} ${s.currency}/kWh.\nEstimate, not a slicer or a guarantee of actual costs.`;
}
export function reportRows(s: CostInput, quote: Quote, customer: boolean): ReportRow[] {
  const r = calculate(s), m = (v: number) => money(v, s.currency);
  const inclusive = s.pricing === 'fixed' && s.fixedTaxInclusive;
  if (customer && s.level !== 'advanced') throw Error('Configure Advanced Pricing before creating a customer quotation.');
  const rows: ReportRow[] = [
    { label: quote.business || 'Print quotation', value: '', heading: true },
    { label: customer ? 'CUSTOMER QUOTATION' : 'INTERNAL COST REPORT', value: '' },
    { label: 'Project', value: s.project }, { label: 'Customer', value: quote.customer },
    { label: 'Reference', value: quote.reference }, { label: 'Date', value: quote.date }, { label: 'Valid until', value: quote.validUntil },
    { label: 'Currency', value: s.currency }, { label: 'Material', value: s.materials.map(x => x.material + (x.color ? ` (${x.color})` : '')).join(', ') },
    { label: 'Quantity', value: String(s.quantity) },
  ];
  if (customer) rows.push(
    { label: inclusive ? 'Unit price, including tax' : 'Unit price, before tax', value: m(r.quoteUnitPrice) },
    { label: inclusive ? 'Subtotal, including tax' : 'Subtotal', value: m(r.quoteSubtotal) },
    { label: 'Shipping', value: 'Included in unit price; no separate charge' },
    { label: `${inclusive ? 'Included tax' : 'Tax'} (${(s.taxRate * 100).toFixed(2)}%)`, value: m(r.quoteTax) },
    { label: 'Quotation total', value: m(r.quoteTotal), heading: true },
  );
  else {
    rows.push({ label: 'Costing mode', value: s.level }, { label: 'Print jobs / duration', value: `${r.jobs} / ${r.hours.toFixed(3)} h` }, { label: 'Material usage / energy', value: `${r.materialGrams.toFixed(3)} g / ${r.energyKwh.toFixed(4)} kWh (before failure allowance)` });
    for (const c of r.categories) rows.push({ label: c.label, value: m(c.value) });
    rows.push({ label: 'Production cost / item', value: m(r.unitCost) }, { label: 'Production cost / batch', value: m(r.production), heading: true });
    if (s.level === 'advanced') rows.push({ label: 'Packaging / shipping', value: `${m(r.packaging)} / ${m(r.shipping)}` }, { label: 'Selling fees / batch', value: m(r.fees) }, { label: 'Price / item before tax', value: m(r.price) }, { label: 'Revenue / batch before tax', value: m(r.revenue) }, { label: 'Estimated net profit / batch', value: m(r.profit) }, { label: 'Net margin', value: r.margin === null ? 'Undefined for zero revenue' : `${(r.margin * 100).toFixed(2)}%` }, { label: 'Collected tax (not profit)', value: m(r.tax) });
    rows.push({ label: 'Assumptions', value: `Material scope: ${s.level === 'quick' ? 'item' : s.materialScope}. ${s.watts} W at ${s.electricityRate} ${s.currency}/kWh. Failure allowance repeats only selected production expenses. Quick mode excludes all advanced expenses. See CSV for every input.` });
  }
  if (quote.notes) rows.push({ label: 'Notes', value: quote.notes });
  rows.push({ label: 'Prepared with ThreeMelo', value: 'Amounts are estimates based on supplied assumptions. Confirm specifications and terms before acceptance. Customer quotations multiply the currency-rounded unit price by quantity; analytical costs and margins retain full precision.' });
  return rows.filter(row => row.value || row.heading || row.label.includes('REPORT') || row.label.includes('QUOTATION'));
}
export function safeFilename(name: string, suffix: string) {
  return (name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'print-project') + suffix;
}
export function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); trackDownload(a.download); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
