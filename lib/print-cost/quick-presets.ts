import { defaultInput } from './engine.ts';
import type { CostInput } from './types.ts';

const simplify3dRef = 'https://www.simplify3d.com/resources/materials-guide/properties-table/';
const prusaPetgRef = 'https://prusament.com/materials/prusament-petg/';

export const materials = [
  { name: 'PLA', density: 1.24, note: 'General-purpose PLA reference (1.24 g/cm³).', source: simplify3dRef },
  { name: 'PLA+', density: 1.24, note: 'eSUN PLA+ reference; tough PLA blends vary.', source: 'https://www.esun3d.com/uploads/eSUN-3D-Product-Manual2024.pdf' },
  { name: 'PETG', density: 1.27, note: 'Standard PETG datasheet reference (1.27 g/cm³), matching ThreeMelo STL Volume Calculator.', source: prusaPetgRef },
  { name: 'ABS', density: 1.04, note: 'Representative ABS density; check your spool datasheet.', source: simplify3dRef },
  { name: 'ASA', density: 1.07, note: 'Pigments and additives can change actual density.', source: simplify3dRef },
  { name: 'TPU', density: 1.21, note: 'Midpoint of flexible TPU reference range (1.19–1.23 g/cm³).', source: simplify3dRef },
  { name: 'Nylon', density: 1.10, note: 'Midpoint of 1.06–1.14 g/cm³; PA6/PA12 grades differ.', source: simplify3dRef },
  { name: 'Polycarbonate', density: 1.20, note: 'PC blends can differ from this reference.', source: simplify3dRef },
  { name: 'PVA', density: 1.23, note: 'Soluble support material; enter its own spool price and grams.', source: simplify3dRef },
  { name: 'HIPS', density: 1.04, note: 'Representative HIPS support/structural reference.', source: simplify3dRef },
  { name: 'Carbon-fiber-filled', density: 1.30, note: 'Generic filled reference; base polymer and fiber % matter.', source: simplify3dRef },
  { name: 'Wood-filled', density: 1.20, note: 'Midpoint of 1.15–1.25 g/cm³; wood filler % varies.', source: simplify3dRef },
  { name: 'Custom filament', density: 1.24, note: 'Replace with the density listed on your filament spool.', source: '' },
];

export const resinMaterials = [
  { name: 'Standard Photopolymer Resin', density: 1.12, bottlePrice: 28, bottleMl: 1000, note: 'General-purpose 405 nm UV resin (~1.10–1.15 g/cm³).' },
  { name: 'ABS-Like Resin', density: 1.13, bottlePrice: 34, bottleMl: 1000, note: 'Tougher miniature and functional parts resin.' },
  { name: 'Water-Washable Resin', density: 1.12, bottlePrice: 32, bottleMl: 1000, note: 'Reduces IPA use; still requires proper contaminated-water disposal.' },
  { name: 'Tough / Engineering Resin', density: 1.15, bottlePrice: 55, bottleMl: 1000, note: 'Higher-strength mechanical photopolymer.' },
  { name: 'Castable Wax Resin', density: 1.10, bottlePrice: 120, bottleMl: 1000, note: 'Jewelry and investment casting resin.' },
  { name: 'Flexible / Elastomeric Resin', density: 1.12, bottlePrice: 65, bottleMl: 1000, note: 'Elastic resin for gaskets and flexible prototypes.' },
  { name: 'Custom Resin', density: 1.12, bottlePrice: 30, bottleMl: 1000, note: 'Enter your bottle price, volume, and datasheet density.' },
];

export type ExamplePreset = {
  id: string;
  label: string;
  badge: string;
  summary: string;
  build: () => CostInput;
};

export const examplePresets: ExamplePreset[] = [
  {
    id: 'beginner-pla',
    label: 'Beginner PLA print',
    badge: 'FDM · Quick',
    summary: '60 g PLA phone stand, 3 h print at $22/kg & $0.15/kWh',
    build: () => {
      const s = defaultInput();
      s.project = 'PLA phone stand';
      s.technology = 'fdm';
      s.level = 'quick';
      s.materials = [{ id: 'material-1', material: 'PLA', color: 'Matte Black', grams: 60, priceKg: 22, density: 1.24, extraGrams: 0 }];
      s.hours = 3;
      s.minutes = 0;
      s.watts = 95;
      s.electricityRate = 0.15;
      s.printerName = 'Bambu Lab A1 — PLA (est. avg)';
      return s;
    },
  },
  {
    id: 'multi-material',
    label: 'Multi-material print',
    badge: 'FDM · 2 spools',
    summary: '45 g PLA + 18 g PETG accent + 14 g purge tower, 4 h 30 m',
    build: () => {
      const s = defaultInput();
      s.project = 'Two-color desk organizer';
      s.technology = 'fdm';
      s.level = 'advanced';
      s.materials = [
        { id: 'material-1', material: 'PLA', color: 'White', grams: 45, priceKg: 24, density: 1.24, extraGrams: 10 },
        { id: 'material-2', material: 'PETG', color: 'Violet', grams: 18, priceKg: 28, density: 1.27, extraGrams: 4 },
      ];
      s.hours = 4;
      s.minutes = 30;
      s.watts = 105;
      s.purchase = 599;
      s.lifetime = 4000;
      s.laborItemMinutes = 5;
      s.failureRate = 0.05;
      s.pricing = 'markup';
      s.markupRate = 0.5;
      s.printerName = 'Bambu Lab P1S — PLA (est. avg)';
      return s;
    },
  },
  {
    id: 'small-business-batch',
    label: 'Small business batch',
    badge: 'Etsy · 10 items',
    summary: '10 PETG brackets (5/plate), Etsy US fees, 30% net margin',
    build: () => {
      const s = defaultInput();
      s.project = 'PETG mounting brackets (10-pack)';
      s.technology = 'fdm';
      s.level = 'advanced';
      s.materials = [{ id: 'material-1', material: 'PETG', color: 'Black', grams: 35, priceKg: 26, density: 1.27, extraGrams: 3 }];
      s.quantity = 10;
      s.orders = 10;
      s.itemsPerJob = 5;
      s.materialScope = 'item';
      s.hours = 4;
      s.minutes = 0;
      s.watts = 105;
      s.electricityRate = 0.16;
      s.purchase = 799;
      s.lifetime = 4500;
      s.maintenanceHour = 0.15;
      s.laborRate = 24;
      s.laborItemMinutes = 3;
      s.laborBatchMinutes = 15;
      s.failureRate = 0.08;
      s.packagingItem = 0.85;
      s.pricing = 'margin';
      s.marginRate = 0.30;
      s.marketplaceRate = 0.065;
      s.marketplaceFeeBase = 'pre-tax-shipping';
      s.paymentRate = 0.03;
      s.paymentFeeBase = 'gross';
      s.transactionItem = 0.20;
      s.paymentOrder = 0.25;
      s.taxRate = 0.08;
      s.printerName = 'Original Prusa MK4S — PLA';
      return s;
    },
  },
  {
    id: 'resin-miniature',
    label: 'Resin miniature',
    badge: 'Resin · MSLA',
    summary: '4 tabletop minis on 1 plate: 38 mL + 12 mL supports, IPA & FEP wear',
    build: () => {
      const s = defaultInput();
      s.project = '32 mm tabletop miniatures (plate of 4)';
      s.technology = 'resin';
      s.level = 'advanced';
      s.resinName = 'ABS-Like Resin';
      s.resinMl = 38;
      s.resinExtraMl = 12;
      s.resinBottlePrice = 34;
      s.resinBottleMl = 1000;
      s.resinDensity = 1.13;
      s.quantity = 4;
      s.orders = 1;
      s.itemsPerJob = 4;
      s.materialScope = 'job';
      s.hours = 3;
      s.minutes = 15;
      s.watts = 65;
      s.electricityRate = 0.15;
      s.purchase = 399;
      s.lifetime = 2500;
      s.washCureMinutes = 15;
      s.washCureWatts = 48;
      s.ipaMl = 25;
      s.ipaPriceLiter = 12;
      s.fepCost = 8;
      s.fepPrints = 40;
      s.lcdCost = 90;
      s.lcdHours = 2000;
      s.resinConsumablesItem = 0.30;
      s.laborRate = 20;
      s.laborItemMinutes = 4;
      s.laborJobMinutes = 10;
      s.failureRate = 0.10;
      s.packagingItem = 0.60;
      s.pricing = 'margin';
      s.marginRate = 0.35;
      s.printerName = 'Elegoo Saturn 4 Ultra (MSLA Resin)';
      return s;
    },
  },
];

export const examples = examplePresets.map(e => e.label);
export function exampleInput(index: number): CostInput {
  const preset = examplePresets[index];
  if (!preset) throw Error('Unknown example.');
  return preset.build();
}
