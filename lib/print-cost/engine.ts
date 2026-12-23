import { currencies } from './types.ts';
import type { CostInput, CostResult, Issue, NumericKey, Currency, FeeBase } from './types.ts';

export const defaultInput = (): CostInput => ({
  project: 'My print project',
  currency: 'USD',
  technology: 'fdm',
  level: 'quick',
  materials: [{ id: 'material-1', material: 'PLA', color: '', grams: 100, priceKg: 25, density: 1.24, extraGrams: 0 }],
  // Resin defaults (illustrative)
  resinName: 'Standard Photopolymer Resin',
  resinMl: 45,
  resinExtraMl: 8,
  resinBottlePrice: 30,
  resinBottleMl: 1000,
  resinDensity: 1.12,
  washCureMinutes: 15,
  washCureWatts: 48,
  ipaMl: 15,
  ipaPriceLiter: 12,
  fepCost: 8,
  fepPrints: 40,
  lcdCost: 90,
  lcdHours: 2000,
  resinConsumablesItem: 0.35,
  // Production & batch
  quantity: 1,
  orders: 1,
  itemsPerJob: 1,
  materialScope: 'item',
  fullLastMaterial: false,
  hours: 5,
  minutes: 0,
  durationScope: 'job',
  lastJobMinutes: 0,
  // Printer & electricity (zero hidden ownership/labor cost surprise on mode switch)
  watts: 150,
  electricityRate: 0.15,
  printerName: 'Custom printer',
  machineMode: 'depreciation',
  purchase: 0,
  residual: 0,
  lifetime: 4000,
  maintenanceHour: 0,
  replacementHour: 0,
  machineHour: 0,
  // Labor
  laborRate: 20,
  laborItemMinutes: 0,
  laborJobMinutes: 0,
  laborBatchMinutes: 0,
  // Waste & failures
  wasteRate: 0,
  failureRate: 0,
  failureCompletion: 1,
  repeatMaterial: true,
  repeatElectricity: true,
  repeatMachine: true,
  repeatLabor: false,
  // Packaging, consumables & shipping
  packagingItem: 0,
  consumablesItem: 0,
  postProcessItem: 0,
  otherItem: 0,
  shippingBatch: 0,
  buyerShippingBatch: 0,
  sharedBatch: 0,
  // Selling price, fees & tax
  pricing: 'markup',
  markupRate: 0.3,
  marginRate: 0.3,
  fixedPrice: 15,
  marketplaceRate: 0,
  marketplaceFeeBase: 'pre-tax',
  paymentRate: 0,
  paymentFeeBase: 'pre-tax',
  transactionItem: 0,
  paymentOrder: 0,
  transactionBatch: 0,
  paymentBatch: 0,
  taxRate: 0,
  fixedTaxInclusive: false,
});

/** Bounds are also used by form controls. Rates are bounded before any division. */
export const bounds: Record<NumericKey, [number, number, boolean?]> = {
  resinMl: [0, 1e6],
  resinExtraMl: [0, 1e6],
  resinBottlePrice: [0, 1e6],
  resinBottleMl: [1, 1e6],
  resinDensity: [0.01, 30],
  washCureMinutes: [0, 100000],
  washCureWatts: [0, 100000],
  ipaMl: [0, 1e6],
  ipaPriceLiter: [0, 1e6],
  fepCost: [0, 1e6],
  fepPrints: [1, 1e6],
  lcdCost: [0, 1e7],
  lcdHours: [1, 1e7],
  resinConsumablesItem: [0, 1e6],
  quantity: [1, 100000, true],
  orders: [1, 100000, true],
  itemsPerJob: [1, 10000, true],
  hours: [0, 100000],
  minutes: [0, 59.999],
  lastJobMinutes: [0, 6000000],
  watts: [0, 100000],
  electricityRate: [0, 10000],
  purchase: [0, 1e7],
  residual: [0, 1e7],
  lifetime: [0, 1e7],
  maintenanceHour: [0, 100000],
  replacementHour: [0, 100000],
  machineHour: [0, 100000],
  laborRate: [0, 100000],
  laborItemMinutes: [0, 100000],
  laborJobMinutes: [0, 100000],
  laborBatchMinutes: [0, 1e7],
  wasteRate: [0, 10],
  failureRate: [0, 0.999],
  failureCompletion: [0.05, 1],
  packagingItem: [0, 1e6],
  consumablesItem: [0, 1e6],
  postProcessItem: [0, 1e6],
  otherItem: [0, 1e6],
  shippingBatch: [0, 1e7],
  buyerShippingBatch: [0, 1e7],
  sharedBatch: [0, 1e7],
  markupRate: [0, 100],
  marginRate: [0, 0.999],
  fixedPrice: [0, 1e9],
  marketplaceRate: [0, 0.999],
  paymentRate: [0, 0.999],
  transactionItem: [0, 1e6],
  paymentOrder: [0, 1e6],
  transactionBatch: [0, 1e6],
  paymentBatch: [0, 1e6],
  taxRate: [0, 1],
};

const enums = {
  technology: ['fdm', 'resin'],
  level: ['quick', 'advanced'],
  materialScope: ['item', 'job'],
  durationScope: ['job', 'batch'],
  machineMode: ['depreciation', 'manual'],
  pricing: ['markup', 'fee-adjusted-markup', 'margin', 'fixed'],
  marketplaceFeeBase: ['pre-tax', 'pre-tax-shipping', 'gross'],
  paymentFeeBase: ['pre-tax', 'pre-tax-shipping', 'gross'],
  currency: currencies,
};

export const percentageKeys = new Set<NumericKey>([
  'wasteRate', 'failureRate', 'failureCompletion', 'markupRate', 'marginRate', 'marketplaceRate', 'paymentRate', 'taxRate',
]);

const formatters = new Map<Currency, Intl.NumberFormat>();
function formatter(currency: Currency) {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat('en-US', { style: 'currency', currency });
    formatters.set(currency, f);
  }
  return f;
}

const booleans = ['fullLastMaterial', 'repeatMaterial', 'repeatElectricity', 'repeatMachine', 'repeatLabor', 'fixedTaxInclusive'];

/** Effective revenue-linked fee slope for a given rate, base and tax rate. */
export function effectiveFeeMultiplier(rate: number, base: FeeBase, taxRate: number) {
  return base === 'gross' ? rate * (1 + taxRate) : rate;
}

/** Shipping-linked fee contribution when buyer pays shipping separately. */
function shippingFeeMultiplier(rate: number, base: FeeBase, taxRate: number) {
  if (base === 'pre-tax') return 0;
  return base === 'gross' ? rate * (1 + taxRate) : rate;
}

/** Fills missing v2 fields from defaults so legacy v1 stored objects upgrade seamlessly. */
function withDefaults(value: Record<string, unknown>): Record<string, unknown> {
  const base = defaultInput() as unknown as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...base };
  for (const key of Object.keys(base)) {
    if (key in value) merged[key] = value[key];
  }
  return merged;
}

export function validateInput(value: unknown): Issue[] {
  const issues: Issue[] = [], add = (field: string, message: string) => issues.push({ field, message });
  if (!value || typeof value !== 'object') return [{ field: 'project', message: 'Invalid calculation data.' }];
  const s = withDefaults(value as Record<string, unknown>);
  for (const [key, [min, max, integer]] of Object.entries(bounds)) {
    const v = s[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v))) {
      add(
        key,
        percentageKeys.has(key as NumericKey)
          ? `Enter a percentage from ${Math.round(min * 1000) / 10}% to ${Math.round(max * 1000) / 10}%.`
          : `Enter ${integer ? 'a whole number' : 'a number'} from ${min} to ${max}.`,
      );
    }
  }
  for (const [key, values] of Object.entries(enums)) if (!values.some(v => v === s[key])) add(key, 'Choose a supported option.');
  for (const key of booleans) if (typeof s[key] !== 'boolean') add(key, 'Invalid on/off setting.');
  for (const key of ['project', 'printerName', 'resinName']) if (typeof s[key] !== 'string' || (s[key] as string).length > 120) add(key, 'Use at most 120 characters.');
  if (!Array.isArray(s.materials) || !s.materials.length || s.materials.length > 16) add('materials', 'Use 1 to 16 material rows.');
  else {
    const ids = new Set();
    s.materials.forEach((row: unknown, i) => {
      if (!row || typeof row !== 'object') { add('materials', 'Invalid material row.'); return; }
      const m = row as Record<string, unknown>;
      for (const k of ['id', 'material', 'color']) if (typeof m[k] !== 'string' || (m[k] as string).length > 120) add(`materials.${i}.${k}`, 'Use at most 120 characters.');
      if (ids.has(m.id)) add('materials', 'Material identifiers must be unique.');
      ids.add(m.id);
      for (const [k, min, max] of [['grams', 0, 1e6], ['extraGrams', 0, 1e6], ['priceKg', 0, 1e6], ['density', 0.01, 30]] as const) {
        if (typeof m[k] !== 'number' || !Number.isFinite(m[k]) || (m[k] as number) < min || (m[k] as number) > max) {
          add(`materials.${i}.${k}`, `Enter a number from ${min} to ${max}.`);
        }
      }
    });
  }
  if (s.level === 'advanced') {
    if (s.machineMode === 'depreciation' && Number(s.purchase) > 0 && !(Number(s.lifetime) > 0)) add('lifetime', 'Useful printing hours must be greater than zero.');
    if (s.machineMode === 'depreciation' && Number(s.purchase) === 0 && !(Number(s.lifetime) > 0)) add('lifetime', 'Useful printing hours must be greater than zero.');
    if (s.machineMode === 'depreciation' && Number(s.residual) > Number(s.purchase)) add('residual', 'Residual value cannot exceed purchase price.');
    const taxRate = Number(s.taxRate) || 0;
    const mBase = (s.marketplaceFeeBase as FeeBase) || 'pre-tax';
    const pBase = (s.paymentFeeBase as FeeBase) || 'pre-tax';
    const effectiveFees =
      effectiveFeeMultiplier(Number(s.marketplaceRate) || 0, mBase, taxRate) +
      effectiveFeeMultiplier(Number(s.paymentRate) || 0, pBase, taxRate);
    if (effectiveFees >= 1 - 1e-12) add('marketplaceRate', 'Combined effective selling fees (including any tax-inclusive fee base) must stay below 100%.');
    if (s.pricing === 'fee-adjusted-markup' && 1 - effectiveFees < 0.001 - 1e-12) add('marketplaceRate', 'Combined effective selling fees are too high for fee-adjusted markup.');
    if (s.pricing === 'margin' && 1 - effectiveFees - Number(s.marginRate) < 0.001 - 1e-12) {
      add('marginRate', 'Impossible pricing combination: effective selling fees + target net margin must leave at least 0.1% below 100%.');
    }
  }
  return issues;
}

export function parseInput(value: unknown): CostInput {
  const issues = validateInput(value);
  if (issues.length) throw Error(issues[0].message);
  // Runtime validation above covers every typed property. Drop unknown properties when restoring storage.
  const merged = withDefaults(value as Record<string, unknown>) as unknown as CostInput;
  const out = defaultInput();
  for (const key of Object.keys(out) as (keyof CostInput)[]) Object.assign(out, { [key]: merged[key] });
  out.materials = merged.materials.map(({ id, material, color, grams, priceKg, density, extraGrams }) => ({
    id, material, color, grams, priceKg, density, extraGrams,
  }));
  return out;
}

export const materialCost = (grams: number, priceKg: number) => grams * priceKg / 1000;
export const resinCost = (ml: number, bottlePrice: number, bottleMl: number) => {
  if (![ml, bottlePrice, bottleMl].every(Number.isFinite) || bottleMl <= 0) throw Error('Bottle volume must be greater than zero.');
  return (ml / bottleMl) * bottlePrice;
};
export const filamentGramsFromMeters = (meters: number, diameterMm: number, densityGcm3: number) => {
  if (![meters, diameterMm, densityGcm3].every(Number.isFinite) || meters < 0 || diameterMm <= 0 || densityGcm3 <= 0) {
    throw Error('Enter positive filament length, diameter, and density.');
  }
  const volumeCm3 = meters * 1000 * Math.PI * (diameterMm / 2) ** 2 / 1000;
  return volumeCm3 * densityGcm3;
};
export const filamentMetersFromGrams = (grams: number, diameterMm: number, densityGcm3: number) => {
  if (![grams, diameterMm, densityGcm3].every(Number.isFinite) || grams < 0 || diameterMm <= 0 || densityGcm3 <= 0) {
    throw Error('Enter positive filament weight, diameter, and density.');
  }
  const areaMm2 = Math.PI * (diameterMm / 2) ** 2;
  return grams / (densityGcm3 * areaMm2);
};
export const electricityCost = (watts: number, hours: number, rate: number) => watts / 1000 * hours * rate;
export function depreciationRate(purchase: number, residual: number, lifetime: number) {
  if (![purchase, residual, lifetime].every(Number.isFinite) || lifetime <= 0 || residual < 0 || purchase < residual) throw Error('Invalid depreciation assumptions.');
  return (purchase - residual) / lifetime;
}
export const laborCost = (minutes: number, rate: number) => minutes / 60 * rate;

/**
 * Expected cost under geometric retry failures.
 * When completion = 1 (full-loss failure), equals cost / (1 - failure).
 * When 0 < completion < 1 (average fraction completed before abort), equals cost * (1 + completion * failure / (1 - failure)).
 */
export function expectedCost(cost: number, failure: number, completion = 1) {
  if (!Number.isFinite(failure) || failure < 0 || failure >= 1) throw Error('Failure rate must be below 100%.');
  if (!Number.isFinite(completion) || completion <= 0 || completion > 1) throw Error('Failure completion fraction must be between 0 and 1.');
  return cost + cost * (completion * failure) / (1 - failure);
}

export function calculate(input: CostInput): CostResult {
  const s = parseInput(input), advanced = s.level === 'advanced', resin = s.technology === 'resin', q = s.quantity;
  const capacity = advanced ? s.itemsPerJob : 1, jobs = Math.ceil(q / capacity), lastItems = q - (jobs - 1) * capacity;
  const duration = s.hours + s.minutes / 60;
  const hours = advanced && s.durationScope === 'batch'
    ? duration
    : duration * (jobs - 1) + (advanced && lastItems < capacity && s.lastJobMinutes > 0 ? s.lastJobMinutes / 60 : duration);
  const factor = advanced && s.materialScope === 'job' ? (s.fullLastMaterial ? jobs : q / capacity) : q;

  let nominal = 0, extra = 0, materialGrams = 0, resinUsedMl = 0;
  if (resin) {
    const baseMl = s.resinMl * factor;
    const supportMl = s.resinExtraMl * factor;
    nominal = resinCost(baseMl, s.resinBottlePrice, s.resinBottleMl);
    extra = resinCost(supportMl, s.resinBottlePrice, s.resinBottleMl);
    resinUsedMl = (baseMl + supportMl) * (1 + (advanced ? s.wasteRate : 0));
    materialGrams = resinUsedMl * s.resinDensity;
  } else {
    nominal = s.materials.reduce((a, m) => a + materialCost(m.grams, m.priceKg), 0) * factor;
    extra = advanced ? s.materials.reduce((a, m) => a + materialCost(m.extraGrams, m.priceKg), 0) * factor : 0;
    materialGrams = s.materials.reduce((a, m) => a + m.grams + (advanced ? m.extraGrams : 0), 0) * factor * (1 + (advanced ? s.wasteRate : 0));
  }
  const waste = advanced ? (nominal + extra) * s.wasteRate : 0;
  const material = nominal + extra;

  const printerEnergyKwh = s.watts / 1000 * hours;
  const washCureHours = resin && advanced ? (s.washCureMinutes / 60) * jobs : 0;
  const washCureEnergyKwh = resin && advanced ? (s.washCureWatts / 1000) * washCureHours : 0;
  const energyKwh = printerEnergyKwh + washCureEnergyKwh;
  const electricity = electricityCost(s.watts, hours, s.electricityRate);
  const washCureElectricity = resin && advanced ? electricityCost(s.washCureWatts, washCureHours, s.electricityRate) : 0;
  const ipaCost = resin && advanced ? (s.ipaMl / 1000) * s.ipaPriceLiter * jobs : 0;
  const washCureCost = washCureElectricity + ipaCost;

  const fepWear = resin && advanced ? (s.fepCost / s.fepPrints) * jobs : 0;
  const lcdWear = resin && advanced ? (s.lcdCost / s.lcdHours) * hours : 0;
  const resinWearCost = fepWear + lcdWear;

  const depreciationHour = advanced && s.machineMode === 'depreciation' ? depreciationRate(s.purchase, s.residual, s.lifetime) : 0;
  const machineHour = advanced ? (s.machineMode === 'manual' ? s.machineHour : depreciationHour + s.maintenanceHour + s.replacementHour) : 0;
  const machine = machineHour * hours;
  const activeLabor = advanced ? laborCost(s.laborItemMinutes * q + s.laborJobMinutes * jobs, s.laborRate) : 0;
  const shared = advanced ? laborCost(s.laborBatchMinutes, s.laborRate) + s.sharedBatch : 0;

  const retryFactor = advanced ? (s.failureCompletion * s.failureRate) / (1 - s.failureRate) : 0;
  const repeatable = advanced
    ? (s.repeatMaterial ? material + waste : 0)
      + (s.repeatElectricity ? electricity : 0)
      + (s.repeatMachine ? machine + resinWearCost : 0)
      + (s.repeatLabor ? activeLabor : 0)
    : 0;
  const failure = advanced ? expectedCost(repeatable, s.failureRate, s.failureCompletion) - repeatable : 0;

  const expectedMaterialGrams = materialGrams * (1 + (advanced && s.repeatMaterial ? retryFactor : 0));
  const expectedResinMl = resinUsedMl * (1 + (advanced && s.repeatMaterial ? retryFactor : 0));
  const expectedHours = hours * (1 + (advanced && s.repeatMachine ? retryFactor : 0));
  const expectedEnergyKwh = printerEnergyKwh * (1 + (advanced && s.repeatElectricity ? retryFactor : 0)) + washCureEnergyKwh;

  const resinConsumables = resin && advanced ? s.resinConsumablesItem * q : 0;
  const other = advanced ? (s.consumablesItem + s.postProcessItem + s.otherItem) * q + resinConsumables : 0;
  const production = material + waste + electricity + washCureCost + resinWearCost + machine + activeLabor + shared + failure + other;

  const packaging = advanced ? s.packagingItem * q : 0;
  const shipping = advanced ? s.shippingBatch : 0;
  const buyerShipping = advanced ? s.buyerShippingBatch : 0;
  const sellingExpenses = packaging + shipping;
  const totalCost = production + sellingExpenses;
  const allInUnit = totalCost / q;

  const taxRate = advanced ? s.taxRate : 0;
  const mSlope = advanced ? effectiveFeeMultiplier(s.marketplaceRate, s.marketplaceFeeBase, taxRate) : 0;
  const pSlope = advanced ? effectiveFeeMultiplier(s.paymentRate, s.paymentFeeBase, taxRate) : 0;
  const effectiveFeeRate = mSlope + pSlope;
  const mShipFee = advanced ? shippingFeeMultiplier(s.marketplaceRate, s.marketplaceFeeBase, taxRate) * buyerShipping : 0;
  const pShipFee = advanced ? shippingFeeMultiplier(s.paymentRate, s.paymentFeeBase, taxRate) * buyerShipping : 0;
  const fixedFees = advanced
    ? s.transactionItem * q + s.paymentOrder * s.orders + s.transactionBatch + s.paymentBatch
    : 0;
  const constantFees = fixedFees + mShipFee + pShipFee;
  const netCostToRecover = totalCost - buyerShipping + constantFees;

  let price: number;
  if (!advanced) {
    price = allInUnit;
  } else if (s.pricing === 'fixed') {
    price = s.fixedPrice / (s.fixedTaxInclusive ? 1 + taxRate : 1);
  } else if (s.pricing === 'margin') {
    price = Math.max(0, netCostToRecover) / (q * (1 - effectiveFeeRate - s.marginRate));
  } else if (s.pricing === 'fee-adjusted-markup') {
    price = Math.max(0, totalCost * (1 + s.markupRate) - buyerShipping + constantFees) / (q * (1 - effectiveFeeRate));
  } else {
    price = allInUnit * (1 + s.markupRate);
  }

  const revenue = price * q;
  const tax = (revenue + buyerShipping) * taxRate;
  const grossCollected = revenue + buyerShipping + tax;
  const marketplaceFee = revenue * mSlope + mShipFee;
  const paymentFee = revenue * pSlope + pShipFee;
  const fees = marketplaceFee + paymentFee + fixedFees;
  const grossProfit = revenue + buyerShipping - production;
  const profit = revenue + buyerShipping - totalCost - fees;
  const breakEven = netCostToRecover <= 0 ? 0 : netCostToRecover / (q * (1 - effectiveFeeRate));

  // A customer quote bills the displayed unit price, so large batches cannot multiply hidden fractions.
  const digits = formatter(s.currency).resolvedOptions().maximumFractionDigits ?? 2;
  const round = (n: number) => Math.round((n + Number.EPSILON * Math.abs(n)) * 10 ** digits) / 10 ** digits;
  const quoteInclusive = advanced && s.pricing === 'fixed' && s.fixedTaxInclusive;
  const quoteUnitPrice = round(quoteInclusive ? s.fixedPrice : price);
  const quoteSubtotal = round(quoteUnitPrice * q);
  const quoteShipping = round(buyerShipping);
  // Keep buyerShipping consistently pre-tax in both analytical and quotation totals.
  const quoteItemTax = quoteInclusive ? quoteSubtotal * taxRate / (1 + taxRate) : quoteSubtotal * taxRate;
  const quoteShipTax = quoteShipping * taxRate;
  const quoteTax = round(quoteItemTax + quoteShipTax);
  const quoteTotal = quoteInclusive ? round(quoteSubtotal + quoteShipping + quoteShipTax) : round(quoteSubtotal + quoteShipping + quoteTax);
  const quoteRevenueNet = quoteInclusive ? quoteSubtotal - round(quoteItemTax) : quoteSubtotal;
  const quoteFees = quoteRevenueNet * effectiveFeeRate + constantFees;
  const quoteProfit = quoteRevenueNet + buyerShipping - totalCost - quoteFees;

  const categories = [
    { label: resin ? 'Resin material' : 'Material', value: material, color: '#8b5cf6' },
    { label: 'Material waste', value: waste, color: '#c084fc' },
    { label: 'Electricity', value: electricity, color: '#0891b2' },
    ...(resin ? [
      { label: 'Wash & cure + IPA', value: washCureCost, color: '#14b8a6' },
      { label: 'Release film & LCD wear', value: resinWearCost, color: '#3b82f6' },
    ] : []),
    { label: 'Machine', value: machine, color: '#2563eb' },
    { label: 'Active labor', value: activeLabor, color: '#059669' },
    { label: 'Failure allowance', value: failure, color: '#d97706' },
    { label: resin ? 'Consumables & post-process' : 'Other production', value: other, color: '#db2777' },
    { label: 'Shared batch', value: shared, color: '#64748b' },
  ];

  const result: CostResult = {
    technology: s.technology,
    jobs,
    lastItems,
    hours,
    expectedHours,
    materialGrams,
    expectedMaterialGrams,
    resinUsedMl,
    expectedResinMl,
    energyKwh,
    expectedEnergyKwh,
    machineHour,
    depreciationHour,
    material,
    waste,
    electricity,
    washCureCost,
    resinWearCost,
    machine,
    labor: activeLabor,
    failure,
    other,
    shared,
    production,
    unitCost: production / q,
    packaging,
    shipping,
    buyerShipping,
    sellingExpenses,
    totalCost,
    allInUnit,
    price,
    revenue,
    grossCollected,
    marketplaceFee,
    paymentFee,
    fixedFees,
    fees,
    effectiveFeeRate,
    grossProfit,
    profit,
    margin: revenue > 0 ? profit / revenue : null,
    markup: totalCost > 0 ? (revenue + buyerShipping - totalCost) / totalCost : null,
    breakEven,
    tax,
    quoteUnitPrice,
    quoteSubtotal,
    quoteTax,
    quoteTotal,
    quoteProfit,
    categories,
  };
  if (Object.values(result).some(v => typeof v === 'number' && (!Number.isFinite(v) || Math.abs(v) > 1e14))) {
    throw Error('This estimate exceeds supported totals. Reduce the batch size or input amounts.');
  }
  return result;
}

export function money(value: number, currency: Currency) {
  if (!Number.isFinite(value)) return 'Unavailable';
  return formatter(currency).format(value);
}
