import { defaultInput } from './engine.ts';
import type { CostInput } from './types.ts';
const reference = 'https://www.simplify3d.com/resources/materials-guide/properties-table/';
export const materials = [
  { name: 'PLA', density: 1.24, note: 'General-purpose PLA reference.', source: reference },
  { name: 'PLA+', density: 1.24, note: 'eSUN PLA+ reference; tough PLA blends vary.', source: 'https://www.esun3d.com/uploads/eSUN-3D-Product-Manual2024.pdf' },
  { name: 'PETG', density: 1.23, note: 'Generic reference; many brands are closer to 1.27.', source: reference },
  { name: 'ABS', density: 1.04, note: 'Use the density of your actual spool.', source: reference },
  { name: 'ASA', density: 1.07, note: 'Pigments and formulation can change density.', source: reference },
  { name: 'TPU', density: 1.21, note: 'Midpoint of the flexible-filament reference range 1.19–1.23.', source: reference },
  { name: 'Nylon', density: 1.10, note: 'Midpoint of 1.06–1.14; PA grades and moisture differ.', source: reference },
  { name: 'Polycarbonate', density: 1.20, note: 'PC blends can differ from this reference.', source: reference },
  { name: 'PVA', density: 1.23, note: 'Soluble support material; use its own price and weight.', source: reference },
  { name: 'HIPS', density: 1.04, note: 'Upper end of the 1.03–1.04 reference range.', source: reference },
  { name: 'Carbon-fiber-filled', density: 1.30, note: 'Generic filled reference only. Base polymer and fiber content matter.', source: reference },
  { name: 'Wood-filled', density: 1.20, note: 'Midpoint of 1.15–1.25; filler proportions vary.', source: reference },
  { name: 'Custom filament', density: 1.24, note: 'Replace the illustrative density with your supplier’s value.', source: '' },
];
// Manufacturer describes these as consumption at the listed material settings, not PSU capacity.
export const printers = [
  { name: 'Custom printer', watts: null, note: 'Enter measured average power. The starting 150 W is illustrative, not a specification.', source: '' },
  { name: 'Original Prusa MK4S — PLA', watts: 80, note: 'Manufacturer lists 80 W at PLA settings; actual conditions vary.', source: 'https://www.prusa3d.com/product/original-prusa-mk4s/' },
  { name: 'Original Prusa MK4S — ABS', watts: 120, note: 'Manufacturer lists 120 W at ABS settings; actual conditions vary.', source: 'https://www.prusa3d.com/product/original-prusa-mk4s/' },
];
export const examples = ['Small PLA keychain', 'Phone stand', 'Decorative vase', 'PETG functional bracket', 'Small commercial batch'];
export function exampleInput(index: number): CostInput {
  const s = defaultInput();
  const examplesData = [{ grams: 8, hours: 0, minutes: 25 }, { grams: 60, hours: 3, minutes: 0 }, { grams: 90, hours: 4, minutes: 30 }, { grams: 45, hours: 2, minutes: 10 }, { grams: 20, hours: 5, minutes: 0 }];
  const e = examplesData[index]; if (!e) throw Error('Unknown example.');
  s.project = examples[index]; s.materials[0].grams = e.grams; s.hours = e.hours; s.minutes = e.minutes;
  if (index === 3) { s.materials[0].material = 'PETG'; s.materials[0].density = 1.23; }
  if (index === 4) { s.level = 'advanced'; s.quantity = 10; s.itemsPerJob = 5; s.laborItemMinutes = 3; s.laborBatchMinutes = 15; s.sharedBatch = 5; s.packagingItem = .5; s.pricing = 'margin'; s.marginRate = .2; s.marketplaceRate = .1; }
  return s;
}
