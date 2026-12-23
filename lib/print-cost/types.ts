export const currencies = [
  'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'JPY',
  'INR', 'PKR', 'KWD', 'AED', 'SAR', 'SGD', 'HKD', 'SEK',
  'NOK', 'DKK', 'PLN', 'CZK', 'MXN', 'BRL', 'ZAR', 'KRW', 'TRY',
] as const;
export type Currency = typeof currencies[number];
export type Technology = 'fdm' | 'resin';
export type PricingMethod = 'markup' | 'fee-adjusted-markup' | 'margin' | 'fixed';
export type FeeBase = 'pre-tax' | 'pre-tax-shipping' | 'gross';
export type MaterialRow = {
  id: string;
  material: string;
  color: string;
  grams: number;
  priceKg: number;
  density: number;
  extraGrams: number;
};

/** All rates are decimal fractions; duration is hours + minutes, money is the selected denomination. */
export type CostInput = {
  project: string;
  currency: Currency;
  technology: Technology;
  level: 'quick' | 'advanced';
  materials: MaterialRow[];
  // Resin inputs (active when technology === 'resin')
  resinName: string;
  resinMl: number;
  resinExtraMl: number;
  resinBottlePrice: number;
  resinBottleMl: number;
  resinDensity: number;
  washCureMinutes: number;
  washCureWatts: number;
  ipaMl: number;
  ipaPriceLiter: number;
  fepCost: number;
  fepPrints: number;
  lcdCost: number;
  lcdHours: number;
  resinConsumablesItem: number;
  // Production & batch
  quantity: number;
  orders: number;
  itemsPerJob: number;
  materialScope: 'item' | 'job';
  fullLastMaterial: boolean;
  hours: number;
  minutes: number;
  durationScope: 'job' | 'batch';
  lastJobMinutes: number;
  // Printer & electricity
  watts: number;
  electricityRate: number;
  printerName: string;
  machineMode: 'depreciation' | 'manual';
  purchase: number;
  residual: number;
  lifetime: number;
  maintenanceHour: number;
  replacementHour: number;
  machineHour: number;
  // Labor
  laborRate: number;
  laborItemMinutes: number;
  laborJobMinutes: number;
  laborBatchMinutes: number;
  // Waste & failures
  wasteRate: number;
  failureRate: number;
  failureCompletion: number;
  repeatMaterial: boolean;
  repeatElectricity: boolean;
  repeatMachine: boolean;
  repeatLabor: boolean;
  // Packaging, consumables & shipping
  packagingItem: number;
  consumablesItem: number;
  postProcessItem: number;
  otherItem: number;
  shippingBatch: number;
  buyerShippingBatch: number;
  sharedBatch: number;
  // Selling price, fees & tax
  pricing: PricingMethod;
  markupRate: number;
  marginRate: number;
  fixedPrice: number;
  marketplaceRate: number;
  marketplaceFeeBase: FeeBase;
  paymentRate: number;
  paymentFeeBase: FeeBase;
  transactionItem: number;
  paymentOrder: number;
  transactionBatch: number;
  paymentBatch: number;
  taxRate: number;
  fixedTaxInclusive: boolean;
};

export type NumericKey = { [K in keyof CostInput]: CostInput[K] extends number ? K : never }[keyof CostInput];
export type Issue = { field: string; message: string };
export type CostResult = {
  technology: Technology;
  jobs: number;
  lastItems: number;
  hours: number;
  expectedHours: number;
  materialGrams: number;
  expectedMaterialGrams: number;
  resinUsedMl: number;
  expectedResinMl: number;
  energyKwh: number;
  expectedEnergyKwh: number;
  machineHour: number;
  depreciationHour: number;
  material: number;
  waste: number;
  electricity: number;
  washCureCost: number;
  resinWearCost: number;
  machine: number;
  labor: number;
  failure: number;
  other: number;
  shared: number;
  production: number;
  unitCost: number;
  shipping: number;
  buyerShipping: number;
  packaging: number;
  sellingExpenses: number;
  totalCost: number;
  allInUnit: number;
  price: number;
  revenue: number;
  grossCollected: number;
  marketplaceFee: number;
  paymentFee: number;
  fixedFees: number;
  fees: number;
  effectiveFeeRate: number;
  grossProfit: number;
  profit: number;
  margin: number | null;
  markup: number | null;
  breakEven: number;
  tax: number;
  quoteUnitPrice: number;
  quoteSubtotal: number;
  quoteTax: number;
  quoteTotal: number;
  quoteProfit: number;
  categories: { label: string; value: number; color: string }[];
};

export type Quote = { business: string; customer: string; reference: string; date: string; validUntil: string; notes: string };
export type BusinessHeader = { business: string; referencePrefix: string; defaultNotes: string };
export type Project = { id: string; name: string; input: CostInput; savedAt?: string };
export type PrinterProfile = {
  id: string;
  name: string;
  technology?: Technology;
  watts: number;
  purchase: number;
  residual: number;
  lifetime: number;
  maintenanceHour: number;
  replacementHour: number;
  machineHour: number;
  machineMode: CostInput['machineMode'];
};
export type Library = {
  version: 1;
  projects: Project[];
  printers: PrinterProfile[];
  businessHeader?: BusinessHeader;
};
