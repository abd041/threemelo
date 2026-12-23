import { calculate, money, percentageKeys } from './engine.ts';
import { trackDownload } from '../analytics.mjs';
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
  const rows: unknown[][] = [
    ['Section', 'Field', 'Value', 'Unit / scope'],
    ['Project', 'Name', s.project, ''],
    ['Project', 'Technology', s.technology.toUpperCase(), 'FDM filament or SLA/MSLA resin'],
    ['Project', 'Currency', s.currency, 'No exchange conversion'],
    ['Project', 'Costing mode', s.level, 'Quick excludes advanced expenses'],
  ];
  const units: Record<NumericKey, string> = {
    resinMl: `mL/${s.level === 'quick' ? 'item' : s.materialScope}`,
    resinExtraMl: `mL/${s.level === 'quick' ? 'item' : s.materialScope}`,
    resinBottlePrice: `${s.currency}/bottle`,
    resinBottleMl: 'mL/bottle',
    resinDensity: 'g/cm3',
    washCureMinutes: 'minutes/job',
    washCureWatts: 'W average',
    ipaMl: 'mL/job',
    ipaPriceLiter: `${s.currency}/liter`,
    fepCost: `${s.currency}/sheet`,
    fepPrints: 'prints/sheet',
    lcdCost: `${s.currency}/screen`,
    lcdHours: 'exposure hours',
    resinConsumablesItem: `${s.currency}/item`,
    quantity: 'items',
    orders: 'sales orders',
    itemsPerJob: 'items/job',
    hours: `hours/${s.level === 'quick' ? 'job' : s.durationScope}`,
    minutes: `minutes/${s.level === 'quick' ? 'job' : s.durationScope}`,
    lastJobMinutes: 'minutes; 0 uses full job duration',
    watts: 'W average',
    electricityRate: `${s.currency}/kWh`,
    purchase: s.currency,
    residual: s.currency,
    lifetime: 'printing hours',
    maintenanceHour: `${s.currency}/hour`,
    replacementHour: `${s.currency}/hour`,
    machineHour: `${s.currency}/hour`,
    laborRate: `${s.currency}/active hour`,
    laborItemMinutes: 'minutes/item',
    laborJobMinutes: 'minutes/job',
    laborBatchMinutes: 'minutes/batch',
    wasteRate: 'decimal fraction',
    failureRate: 'decimal probability',
    failureCompletion: 'decimal fraction of print completed before failure',
    packagingItem: `${s.currency}/item`,
    consumablesItem: `${s.currency}/item`,
    postProcessItem: `${s.currency}/item`,
    otherItem: `${s.currency}/item`,
    shippingBatch: `${s.currency}/batch seller shipping cost`,
    buyerShippingBatch: `${s.currency}/batch billed separately to buyer`,
    sharedBatch: `${s.currency}/batch`,
    markupRate: 'decimal fraction',
    marginRate: 'decimal fraction',
    fixedPrice: `${s.currency}/item`,
    marketplaceRate: 'decimal fraction',
    paymentRate: 'decimal fraction',
    transactionItem: `${s.currency}/item`,
    paymentOrder: `${s.currency}/order`,
    transactionBatch: `${s.currency}/batch`,
    paymentBatch: `${s.currency}/batch`,
    taxRate: 'decimal fraction',
  };
  for (const [k, v] of Object.entries(s)) {
    if (k !== 'materials' && k !== 'project' && k !== 'currency' && k !== 'technology') {
      rows.push(['Input', k, v, percentageKeys.has(k as NumericKey) ? 'decimal fraction' : units[k as NumericKey] || 'option']);
    }
  }
  if (s.technology === 'fdm') {
    s.materials.forEach((m, i) => {
      for (const [k, v] of Object.entries(m)) {
        if (k !== 'id') {
          rows.push([
            `Material ${i + 1}`,
            k,
            v,
            k === 'grams' || k === 'extraGrams'
              ? `g per ${s.level === 'quick' ? 'item' : s.materialScope}`
              : k === 'priceKg' ? `${s.currency}/kg` : k === 'density' ? 'g/cm3' : '',
          ]);
        }
      }
    });
  }
  for (const [k, v] of Object.entries(r)) {
    if (k !== 'categories' && k !== 'technology') {
      rows.push([
        'Result',
        k,
        v ?? 'Undefined (zero denominator)',
        ['margin', 'markup', 'effectiveFeeRate'].includes(k) ? 'decimal fraction' : 'Batch unless unit/price/hour',
      ]);
    }
  }
  for (const c of r.categories) rows.push(['Production breakdown', c.label, c.value, `${s.currency} per batch`]);
  rows.push(
    ['Assumptions', 'Failure model', `Expected retries = (completion ${(s.failureCompletion * 100).toFixed(0)}% * failure rate) / (1 - failure rate) on selected repeatable costs`, ''],
    ['Assumptions', 'Fee bases', `Marketplace: ${s.marketplaceFeeBase}; Payment: ${s.paymentFeeBase}; Fixed: per-item, per-order (${s.orders} orders), and per-batch`, ''],
    ['Assumptions', 'Tax', 'Collected tax excluded from profit; fee-adjusted markup and target margin account for tax-inclusive fee bases when selected', ''],
  );
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}

export function summary(s: CostInput): string {
  const r = calculate(s), m = (v: number) => money(v, s.currency);
  const matLabel = s.technology === 'resin'
    ? `${s.resinName} (${r.resinUsedMl.toFixed(1)} mL)`
    : s.materials.map(x => x.material + (x.color ? ' / ' + x.color : '')).join(', ');
  return [
    s.project || 'Print project',
    `Process: ${s.technology === 'resin' ? 'Resin (SLA/MSLA/DLP)' : 'Filament (FDM/FFF)'}`,
    `Currency: ${s.currency} (no exchange conversion)`,
    `Material: ${matLabel}`,
    `Quantity: ${s.quantity} items / ${r.jobs} jobs${s.level === 'advanced' ? ` / ${s.orders} order${s.orders === 1 ? '' : 's'}` : ''}`,
    `Production cost: ${m(r.production)}`,
    `Cost per item: ${m(r.unitCost)}`,
    s.level === 'advanced'
      ? `Selling price per item (before tax): ${m(r.price)}\nBreak-even unit price: ${m(r.breakEven)}\nSelling fees: ${m(r.fees)}\nEstimated batch net profit: ${m(r.profit)}${r.margin !== null ? ` (${(r.margin * 100).toFixed(1)}% net margin)` : ''}`
      : 'Quick estimate: material and electricity only; selling price is not configured.',
    `Batch electricity: ${r.energyKwh.toFixed(4)} kWh`,
    `Assumptions: ${s.hours} h ${s.minutes} min per ${s.level === 'quick' ? 'job' : s.durationScope}; ${s.watts} W; ${s.electricityRate} ${s.currency}/kWh.`,
    'Estimate, not a slicer or a guarantee of actual costs.',
  ].join('\n');
}

export function reportRows(s: CostInput, quote: Quote, customer: boolean): ReportRow[] {
  const r = calculate(s), m = (v: number) => money(v, s.currency);
  const inclusive = s.pricing === 'fixed' && s.fixedTaxInclusive;
  if (customer && s.level !== 'advanced') throw Error('Configure Business Pricing before creating a customer quotation.');
  const matLabel = s.technology === 'resin'
    ? `${s.resinName} (Resin)`
    : s.materials.map(x => x.material + (x.color ? ` (${x.color})` : '')).join(', ');
  const rows: ReportRow[] = [
    { label: quote.business || 'Print quotation', value: '', heading: true },
    { label: customer ? 'CUSTOMER QUOTATION' : 'INTERNAL COST REPORT', value: '' },
    { label: 'Project', value: s.project },
    { label: 'Customer', value: quote.customer },
    { label: 'Reference', value: quote.reference },
    { label: 'Date', value: quote.date },
    { label: 'Valid until', value: quote.validUntil },
    { label: 'Currency', value: s.currency },
    { label: 'Process & material', value: `${s.technology === 'resin' ? 'Resin' : 'FDM'} — ${matLabel}` },
    { label: 'Quantity', value: String(s.quantity) },
  ];
  if (customer) {
    rows.push(
      { label: inclusive ? 'Unit price, including tax' : 'Unit price, before tax', value: m(r.quoteUnitPrice) },
      { label: inclusive ? 'Subtotal, including tax' : 'Subtotal', value: m(r.quoteSubtotal) },
      { label: 'Shipping', value: r.buyerShipping > 0 ? m(r.buyerShipping) : 'Included in unit price; no separate charge' },
      { label: `${inclusive ? 'Included tax' : 'Tax'} (${(s.taxRate * 100).toFixed(2)}%)`, value: m(r.quoteTax) },
      { label: 'Quotation total', value: m(r.quoteTotal), heading: true },
    );
  } else {
    const usageLine = s.technology === 'resin'
      ? `${r.resinUsedMl.toFixed(1)} mL nominal (${r.expectedResinMl.toFixed(1)} mL expected) / ${r.energyKwh.toFixed(4)} kWh`
      : `${r.materialGrams.toFixed(2)} g nominal (${r.expectedMaterialGrams.toFixed(2)} g expected) / ${r.energyKwh.toFixed(4)} kWh`;
    rows.push(
      { label: 'Costing mode', value: s.level === 'advanced' ? 'Business Pricing' : 'Quick Estimate' },
      { label: 'Print jobs / machine hours', value: `${r.jobs} jobs / ${r.hours.toFixed(2)} h nominal (${r.expectedHours.toFixed(2)} h expected)` },
      { label: 'Material usage / energy', value: usageLine },
    );
    for (const c of r.categories) if (c.value > 0 || c.label === 'Material' || c.label === 'Resin material' || c.label === 'Electricity') {
      rows.push({ label: c.label, value: m(c.value) });
    }
    rows.push(
      { label: 'Production cost / item', value: m(r.unitCost) },
      { label: 'Production cost / batch', value: m(r.production), heading: true },
    );
    if (s.level === 'advanced') {
      rows.push(
        { label: 'Packaging / seller shipping', value: `${m(r.packaging)} / ${m(r.shipping)}` },
        { label: 'Selling fees / batch', value: `${m(r.fees)} (Marketplace ${m(r.marketplaceFee)} + Payment ${m(r.paymentFee)} + Fixed ${m(r.fixedFees)})` },
        { label: 'Break-even unit price', value: m(r.breakEven) },
        { label: 'Price / item before tax', value: m(r.price) },
        { label: 'Revenue / batch before tax', value: m(r.revenue) },
        { label: 'Estimated net profit / batch', value: m(r.profit) },
        { label: 'Net margin', value: r.margin === null ? 'Undefined for zero revenue' : `${(r.margin * 100).toFixed(2)}%` },
        { label: 'Collected tax (not profit)', value: m(r.tax) },
      );
    }
    rows.push({
      label: 'Assumptions',
      value: `Material scope: ${s.level === 'quick' ? 'item' : s.materialScope}. ${s.watts} W at ${s.electricityRate} ${s.currency}/kWh. Failure allowance (${(s.failureRate * 100).toFixed(1)}% rate, ${(s.failureCompletion * 100).toFixed(0)}% completion) repeats only selected production costs. See CSV for every input.`,
    });
  }
  if (quote.notes) rows.push({ label: 'Notes', value: quote.notes });
  rows.push({
    label: 'Prepared with ThreeMelo',
    value: 'Amounts are estimates based on supplied assumptions. Confirm specifications and terms before acceptance. Customer quotations multiply the currency-rounded unit price by quantity; analytical costs and margins retain full precision.',
  });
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
