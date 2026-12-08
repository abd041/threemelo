import { currencies } from './types.ts';
import type { CostInput, CostResult, Issue, NumericKey, Currency } from './types.ts';
export const defaultInput = (): CostInput => ({
  project: 'My print project', currency: 'USD', level: 'quick', materials: [{ id: 'material-1', material: 'PLA', color: '', grams: 100, priceKg: 25, density: 1.24, extraGrams: 0 }],
  quantity: 1, itemsPerJob: 1, materialScope: 'item', fullLastMaterial: false,
  hours: 5, minutes: 0, durationScope: 'job', lastJobMinutes: 0, watts: 150, electricityRate: .15, printerName: 'Custom printer',
  machineMode: 'depreciation', purchase: 600, residual: 0, lifetime: 4000, maintenanceHour: 0, replacementHour: 0, machineHour: 0,
  laborRate: 20, laborItemMinutes: 15, laborJobMinutes: 0, laborBatchMinutes: 0,
  wasteRate: 0, failureRate: 0, repeatMaterial: true, repeatElectricity: true, repeatMachine: true, repeatLabor: false,
  packagingItem: 0, consumablesItem: 0, postProcessItem: 0, otherItem: 0, shippingBatch: 0, sharedBatch: 0,
  pricing: 'markup', markupRate: .3, marginRate: .3, fixedPrice: 15, marketplaceRate: 0, paymentRate: 0, transactionBatch: 0, paymentBatch: 0,
  taxRate: 0, fixedTaxInclusive: false,
});
/** Bounds are also used by form controls. Rates are bounded before any division. */
export const bounds: Record<NumericKey, [number, number, boolean?]> = {
  quantity: [1, 100000, true], itemsPerJob: [1, 10000, true], hours: [0, 100000], minutes: [0, 59.999], lastJobMinutes: [0, 6000000],
  watts: [0, 100000], electricityRate: [0, 10000], purchase: [0, 1e7], residual: [0, 1e7], lifetime: [0, 1e7],
  maintenanceHour: [0, 100000], replacementHour: [0, 100000], machineHour: [0, 100000], laborRate: [0, 100000],
  laborItemMinutes: [0, 100000], laborJobMinutes: [0, 100000], laborBatchMinutes: [0, 1e7],
  wasteRate: [0, 10], failureRate: [0, .999], packagingItem: [0, 1e6], consumablesItem: [0, 1e6], postProcessItem: [0, 1e6], otherItem: [0, 1e6],
  shippingBatch: [0, 1e7], sharedBatch: [0, 1e7], markupRate: [0, 100], marginRate: [0, .999], fixedPrice: [0, 1e9],
  marketplaceRate: [0, .999], paymentRate: [0, .999], transactionBatch: [0, 1e6], paymentBatch: [0, 1e6], taxRate: [0, 1],
};
const enums = { level: ['quick', 'advanced'], materialScope: ['item', 'job'], durationScope: ['job', 'batch'], machineMode: ['depreciation', 'manual'], pricing: ['markup', 'margin', 'fixed'], currency: currencies };
export const percentageKeys = new Set<NumericKey>(['wasteRate', 'failureRate', 'markupRate', 'marginRate', 'marketplaceRate', 'paymentRate', 'taxRate']);
const formatters = new Map<Currency, Intl.NumberFormat>();
function formatter(currency: Currency) {
  let f = formatters.get(currency);
  if (!f) { f = new Intl.NumberFormat('en-US', { style: 'currency', currency }); formatters.set(currency, f); }
  return f;
}
const booleans = ['fullLastMaterial', 'repeatMaterial', 'repeatElectricity', 'repeatMachine', 'repeatLabor', 'fixedTaxInclusive'];
export function validateInput(value: unknown): Issue[] {
  const issues: Issue[] = [], add = (field: string, message: string) => issues.push({ field, message });
  if (!value || typeof value !== 'object') return [{ field: 'project', message: 'Invalid calculation data.' }];
  const s = value as Record<string, unknown>;
  for (const [key, [min, max, integer]] of Object.entries(bounds)) {
    const v = s[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v))) add(key, percentageKeys.has(key as NumericKey) ? `Enter a percentage from ${min * 100}% to ${max * 100}%.` : `Enter ${integer ? 'a whole number' : 'a number'} from ${min} to ${max}.`);
  }
  for (const [key, values] of Object.entries(enums)) if (!values.some(v => v === s[key])) add(key, 'Choose a supported option.');
  for (const key of booleans) if (typeof s[key] !== 'boolean') add(key, 'Invalid on/off setting.');
  for (const key of ['project', 'printerName']) if (typeof s[key] !== 'string' || (s[key] as string).length > 120) add(key, 'Use at most 120 characters.');
  if (!Array.isArray(s.materials) || !s.materials.length || s.materials.length > 16) add('materials', 'Use 1 to 16 material rows.');
  else {
    const ids = new Set();
    s.materials.forEach((row: unknown, i) => {
      if (!row || typeof row !== 'object') { add('materials', 'Invalid material row.'); return; }
      const m = row as Record<string, unknown>;
      for (const k of ['id', 'material', 'color']) if (typeof m[k] !== 'string' || (m[k] as string).length > 120) add(`materials.${i}.${k}`, 'Use at most 120 characters.');
      if (ids.has(m.id)) add('materials', 'Material identifiers must be unique.'); ids.add(m.id);
      for (const [k, min, max] of [['grams', 0, 1e6], ['extraGrams', 0, 1e6], ['priceKg', 0, 1e6], ['density', .01, 30]] as const) if (typeof m[k] !== 'number' || !Number.isFinite(m[k]) || (m[k] as number) < min || (m[k] as number) > max) add(`materials.${i}.${k}`, `Enter a number from ${min} to ${max}.`);
    });
  }
  if (s.level === 'advanced') {
    if (s.machineMode === 'depreciation' && !(Number(s.lifetime) > 0)) add('lifetime', 'Useful printing hours must be greater than zero.');
    if (s.machineMode === 'depreciation' && Number(s.residual) > Number(s.purchase)) add('residual', 'Residual value cannot exceed purchase price.');
    const fees = Number(s.marketplaceRate) + Number(s.paymentRate);
    if (fees >= 1) add('marketplaceRate', 'Combined selling fees must be below 100%.');
    if (s.pricing === 'margin' && 1 - fees - Number(s.marginRate) < .001 - 1e-12) add('marginRate', 'Leave at least 0.1% between combined fees + margin and 100%.');
  }
  return issues;
}
export function parseInput(value: unknown): CostInput {
  const issues = validateInput(value);
  if (issues.length) throw Error(issues[0].message);
  // Runtime validation above covers every typed property. Drop unknown properties when restoring storage.
  const v = value as CostInput, out = defaultInput();
  for (const key of Object.keys(out) as (keyof CostInput)[]) Object.assign(out, { [key]: v[key] });
  out.materials = v.materials.map(({ id, material, color, grams, priceKg, density, extraGrams }) => ({ id, material, color, grams, priceKg, density, extraGrams }));
  return out;
}
export const materialCost = (grams: number, priceKg: number) => grams * priceKg / 1000;
export const electricityCost = (watts: number, hours: number, rate: number) => watts / 1000 * hours * rate;
export function depreciationRate(purchase: number, residual: number, lifetime: number) {
  if (![purchase, residual, lifetime].every(Number.isFinite) || lifetime <= 0 || residual < 0 || purchase < residual) throw Error('Invalid depreciation assumptions.');
  return (purchase - residual) / lifetime;
}
export const laborCost = (minutes: number, rate: number) => minutes / 60 * rate;
export function expectedCost(cost: number, failure: number) {
  if (!Number.isFinite(failure) || failure < 0 || failure >= 1) throw Error('Failure rate must be below 100%.');
  return cost / (1 - failure);
}
export function calculate(input: CostInput): CostResult {
  const s = parseInput(input), advanced = s.level === 'advanced', q = s.quantity;
  const capacity = advanced ? s.itemsPerJob : 1, jobs = Math.ceil(q / capacity), lastItems = q - (jobs - 1) * capacity;
  const duration = s.hours + s.minutes / 60;
  const hours = advanced && s.durationScope === 'batch' ? duration : duration * (jobs - 1) + (advanced && lastItems < capacity && s.lastJobMinutes > 0 ? s.lastJobMinutes / 60 : duration);
  const factor = advanced && s.materialScope === 'job' ? (s.fullLastMaterial ? jobs : q / capacity) : q;
  const nominal = s.materials.reduce((a, m) => a + materialCost(m.grams, m.priceKg), 0) * factor;
  const extra = advanced ? s.materials.reduce((a, m) => a + materialCost(m.extraGrams, m.priceKg), 0) * factor : 0;
  const waste = advanced ? (nominal + extra) * s.wasteRate : 0, material = nominal + extra;
  const materialGrams = s.materials.reduce((a, m) => a + m.grams + (advanced ? m.extraGrams : 0), 0) * factor * (1 + (advanced ? s.wasteRate : 0));
  const energyKwh = s.watts / 1000 * hours, electricity = electricityCost(s.watts, hours, s.electricityRate);
  const depreciationHour = advanced && s.machineMode === 'depreciation' ? depreciationRate(s.purchase, s.residual, s.lifetime) : 0;
  const machineHour = advanced ? s.machineMode === 'manual' ? s.machineHour : depreciationHour + s.maintenanceHour + s.replacementHour : 0;
  const machine = machineHour * hours;
  const activeLabor = advanced ? laborCost(s.laborItemMinutes * q + s.laborJobMinutes * jobs, s.laborRate) : 0;
  const shared = advanced ? laborCost(s.laborBatchMinutes, s.laborRate) + s.sharedBatch : 0;
  const repeatable = advanced ? (s.repeatMaterial ? material + waste : 0) + (s.repeatElectricity ? electricity : 0) + (s.repeatMachine ? machine : 0) + (s.repeatLabor ? activeLabor : 0) : 0;
  const failure = advanced ? expectedCost(repeatable, s.failureRate) - repeatable : 0;
  const other = advanced ? (s.consumablesItem + s.postProcessItem + s.otherItem) * q : 0;
  const production = material + waste + electricity + machine + activeLabor + shared + failure + other;
  const packaging = advanced ? s.packagingItem * q : 0, shipping = advanced ? s.shippingBatch : 0;
  const sellingExpenses = packaging + shipping, totalCost = production + sellingExpenses, allInUnit = totalCost / q;
  const feeRate = advanced ? s.marketplaceRate + s.paymentRate : 0, fixedFees = advanced ? s.transactionBatch + s.paymentBatch : 0;
  const costWithFixedFees = allInUnit + fixedFees / q;
  const taxRate = advanced ? s.taxRate : 0;
  const price = !advanced ? allInUnit : s.pricing === 'fixed' ? s.fixedPrice / (s.fixedTaxInclusive ? 1 + taxRate : 1) : s.pricing === 'margin' ? costWithFixedFees / (1 - feeRate - s.marginRate) : allInUnit * (1 + s.markupRate);
  const revenue = price * q, fees = revenue * feeRate + fixedFees, grossProfit = revenue - production, profit = revenue - totalCost - fees;
  const tax = revenue * taxRate;
  // A customer quote bills the displayed unit price, so large batches cannot multiply hidden fractions.
  const digits = formatter(s.currency).resolvedOptions().maximumFractionDigits ?? 2;
  const round = (n: number) => Math.round((n + Number.EPSILON * Math.abs(n)) * 10 ** digits) / 10 ** digits;
  const quoteInclusive = advanced && s.pricing === 'fixed' && s.fixedTaxInclusive;
  const quoteUnitPrice = round(quoteInclusive ? s.fixedPrice : price), quoteSubtotal = round(quoteUnitPrice * q);
  const quoteTax = round(quoteInclusive ? quoteSubtotal * taxRate / (1 + taxRate) : quoteSubtotal * taxRate);
  const quoteTotal = quoteInclusive ? quoteSubtotal : round(quoteSubtotal + quoteTax);
  const quoteProfit = (quoteInclusive ? quoteSubtotal - quoteTax : quoteSubtotal) * (1 - feeRate) - fixedFees - totalCost;
  const categories = [
    { label: 'Material', value: material, color: '#8b5cf6' }, { label: 'Material waste', value: waste, color: '#c084fc' },
    { label: 'Electricity', value: electricity, color: '#0891b2' }, { label: 'Machine', value: machine, color: '#2563eb' },
    { label: 'Active labor', value: activeLabor, color: '#059669' }, { label: 'Failure allowance', value: failure, color: '#d97706' },
    { label: 'Other production', value: other, color: '#db2777' }, { label: 'Shared batch', value: shared, color: '#64748b' },
  ];
  const result = { jobs, lastItems, hours, materialGrams, energyKwh, machineHour, depreciationHour, material, waste, electricity, machine, labor: activeLabor, failure, other, shared, production, unitCost: production / q, packaging, shipping, sellingExpenses, totalCost, allInUnit, price, revenue, fees, grossProfit, profit, margin: revenue > 0 ? profit / revenue : null, markup: totalCost > 0 ? (revenue - totalCost) / totalCost : null, breakEven: costWithFixedFees / (1 - feeRate), tax, quoteUnitPrice, quoteSubtotal, quoteTax, quoteTotal, quoteProfit, categories };
  if (Object.values(result).some(v => typeof v === 'number' && (!Number.isFinite(v) || Math.abs(v) > 1e14))) throw Error('This estimate exceeds supported totals. Reduce the batch size or input amounts.');
  return result;
}
export function money(value: number, currency: Currency) {
  if (!Number.isFinite(value)) return 'Unavailable';
  return formatter(currency).format(value);
}
