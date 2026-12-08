export const currencies = ['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'PKR', 'INR', 'JPY', 'KWD'] as const;
export type Currency = typeof currencies[number];
export type MaterialRow = { id: string; material: string; color: string; grams: number; priceKg: number; density: number; extraGrams: number };
/** All rates are decimal fractions; duration is hours + minutes, money is the selected denomination. */
export type CostInput = {
  project: string; currency: Currency; level: 'quick' | 'advanced'; materials: MaterialRow[];
  quantity: number; itemsPerJob: number; materialScope: 'item' | 'job'; fullLastMaterial: boolean;
  hours: number; minutes: number; durationScope: 'job' | 'batch'; lastJobMinutes: number;
  watts: number; electricityRate: number; printerName: string;
  machineMode: 'depreciation' | 'manual'; purchase: number; residual: number; lifetime: number;
  maintenanceHour: number; replacementHour: number; machineHour: number;
  laborRate: number; laborItemMinutes: number; laborJobMinutes: number; laborBatchMinutes: number;
  wasteRate: number; failureRate: number; repeatMaterial: boolean; repeatElectricity: boolean; repeatMachine: boolean; repeatLabor: boolean;
  packagingItem: number; consumablesItem: number; postProcessItem: number; otherItem: number; shippingBatch: number; sharedBatch: number;
  pricing: 'markup' | 'margin' | 'fixed'; markupRate: number; marginRate: number; fixedPrice: number;
  marketplaceRate: number; paymentRate: number; transactionBatch: number; paymentBatch: number;
  taxRate: number; fixedTaxInclusive: boolean;
};
export type NumericKey = { [K in keyof CostInput]: CostInput[K] extends number ? K : never }[keyof CostInput];
export type Issue = { field: string; message: string };
export type CostResult = {
  jobs: number; lastItems: number; hours: number; materialGrams: number; energyKwh: number;
  machineHour: number; depreciationHour: number; material: number; waste: number; electricity: number; machine: number; labor: number;
  failure: number; other: number; shared: number; production: number; unitCost: number; shipping: number; packaging: number;
  sellingExpenses: number; totalCost: number; allInUnit: number; price: number; revenue: number; fees: number;
  grossProfit: number; profit: number; margin: number | null; markup: number | null; breakEven: number;
  tax: number; quoteUnitPrice: number; quoteSubtotal: number; quoteTax: number; quoteTotal: number; quoteProfit: number; categories: { label: string; value: number; color: string }[];
};
export type Quote = { business: string; customer: string; reference: string; date: string; validUntil: string; notes: string };
export type Project = { id: string; name: string; input: CostInput };
export type PrinterProfile = { id: string; name: string; watts: number; purchase: number; residual: number; lifetime: number; maintenanceHour: number; replacementHour: number; machineHour: number; machineMode: CostInput['machineMode'] };
export type Library = { version: 1; projects: Project[]; printers: PrinterProfile[] };
