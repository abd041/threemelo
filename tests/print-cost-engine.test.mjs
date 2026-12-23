import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultInput, calculate, validateInput, money, expectedCost, parseInput,
  filamentGramsFromMeters, filamentMetersFromGrams,
} from '../lib/print-cost/engine.ts';
import { materials, examplePresets, marketplacePresets } from '../lib/print-cost/presets.ts';
import { densities } from '../lib/print-cost.mjs';
import { parseLibrary, writeLibrary, emptyLibrary, printerFromInput, exportLibraryJson, importLibraryJson } from '../lib/print-cost/storage.ts';
import { costCsv, csvCell, reportRows, summary } from '../lib/print-cost/exports.ts';
import { canEncodeWinAnsi, buildVectorPdfBytes } from '../lib/print-cost/pdf.ts';
import { transferUrl, readTransfer, shareUrl, readShare } from '../lib/print-cost/transfer.ts';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const setup = (patch = {}) => ({ ...defaultInput(), level: 'advanced', ...patch });
const ten = () => setup({ materials: [{ ...defaultInput().materials[0], grams: 400 }], watts: 0, purchase: 0, laborItemMinutes: 0 });

test('specified material, power, wear, labor and combined deterministic example', () => {
  const r = calculate(setup({ purchase: 600, laborItemMinutes: 15 }));
  near(r.material, 2.5);
  near(r.energyKwh, 0.75);
  near(r.electricity, 0.1125);
  near(r.depreciationHour, 0.15);
  near(r.machine, 0.75);
  near(r.labor, 5);
  near(r.production, 8.3625);
});

test('no hidden mode-switch cost surprise between Quick Estimate and Business Pricing', () => {
  const q = calculate(defaultInput());
  const adv = calculate({ ...defaultInput(), level: 'advanced' });
  near(q.production, 2.6125);
  near(adv.production, 2.6125);
});

test('quick excludes advanced expenses and preserves input', () => {
  const s = defaultInput();
  s.packagingItem = 100;
  s.failureRate = 0.5;
  s.wasteRate = 0.2;
  near(calculate(s).production, 2.6125);
  near(calculate(s).fees, 0);
  assert.equal(s.packagingItem, 100);
});

test('conventional markup, fee-adjusted markup, target margin and fixed-price loss', () => {
  near(calculate({ ...ten(), markupRate: 0.3 }).price, 13);
  near(calculate({ ...ten(), pricing: 'margin', marginRate: 0.3 }).price, 14.285714285714);
  // Conventional markup with fees > markup produces negative profit (honestly surfaced)
  const loss = calculate({ ...ten(), pricing: 'markup', markupRate: 0.1, marketplaceRate: 0.065, paymentRate: 0.03, transactionItem: 0.2, paymentOrder: 0.25 });
  assert.ok(loss.profit < 0, 'Conventional markup with high fees should expose negative profit');
  // Fee-adjusted markup guarantees exact net profit = totalCost * markupRate
  const adj = calculate({ ...ten(), pricing: 'fee-adjusted-markup', markupRate: 0.3, marketplaceRate: 0.065, paymentRate: 0.03, paymentFeeBase: 'gross', taxRate: 0.08, transactionItem: 0.2, paymentOrder: 0.25 });
  near(adj.profit, 3.0);
  const fixedLoss = calculate({ ...ten(), pricing: 'fixed', fixedPrice: 5 });
  near(fixedLoss.profit, -5);
  near(fixedLoss.margin, -1);
});

test('independent marketplace and payment fee bases (pre-tax, shipping-inclusive, tax-inclusive gross)', () => {
  // Etsy US: 6.5% on pre-tax + buyerShipping, 3% on gross (incl. 10% tax + buyerShipping), $0.20/item + $0.25/order
  const s = {
    ...ten(),
    pricing: 'margin',
    marginRate: 0.2,
    marketplaceRate: 0.065,
    marketplaceFeeBase: 'pre-tax-shipping',
    paymentRate: 0.03,
    paymentFeeBase: 'gross',
    transactionItem: 0.2,
    paymentOrder: 0.25,
    taxRate: 0.1,
  };
  const r = calculate(s);
  near(r.effectiveFeeRate, 0.065 + 0.03 * 1.1);
  near(r.margin, 0.2);
  near(r.marketplaceFee, r.revenue * 0.065);
  near(r.paymentFee, r.grossCollected * 0.03);
  near(r.fixedFees, 0.45);
  // Plugging breakEven back as fixedPrice yields exact 0 profit
  const be = calculate({ ...s, pricing: 'fixed', fixedPrice: r.breakEven });
  near(be.profit, 0, 1e-7);
});

test('separate production quantity vs sales order count and per-item vs per-order fixed fees', () => {
  const oneOrder = calculate({ ...ten(), quantity: 10, orders: 1, transactionItem: 0.2, paymentOrder: 0.25 });
  const tenOrders = calculate({ ...ten(), quantity: 10, orders: 10, transactionItem: 0.2, paymentOrder: 0.25 });
  near(oneOrder.fixedFees, 2.25);
  near(tenOrders.fixedFees, 4.5);
  near(calculate({ ...ten(), quantity: 10, transactionBatch: 2 }).fees, 2);
});

test('full and partial failure retry models and expected post-failure quantities', () => {
  near(expectedCost(10, 0.1, 1), 11.111111111111);
  near(expectedCost(10, 0.2, 0.5), 11.25);
  const full = calculate({
    ...ten(),
    hours: 4,
    watts: 100,
    electricityRate: 0.2,
    failureRate: 0.1,
    failureCompletion: 1,
    packagingItem: 2,
    shippingBatch: 5,
    sharedBatch: 10,
    laborBatchMinutes: 60,
  });
  near(full.expectedMaterialGrams, 400 / 0.9);
  near(full.expectedHours, 4 / 0.9);
  near(full.expectedEnergyKwh, 0.4 / 0.9);

  // Toggling repeatMachine off keeps expectedHours at nominal while repeatMaterial still scales grams
  const partial = calculate({
    ...ten(),
    hours: 4,
    failureRate: 0.2,
    failureCompletion: 0.5,
    repeatMaterial: true,
    repeatMachine: false,
  });
  near(partial.failure, 1.25);
  near(partial.expectedMaterialGrams, 450);
  near(partial.expectedHours, 4);
});

test('10 item batch with two dollar variable cost and ten dollar shared cost', () => {
  const s = ten();
  s.materials[0].grams = 80;
  const r = calculate({ ...s, quantity: 10, sharedBatch: 10 });
  near(r.production, 30);
  near(r.unitCost, 3);
});

test('partial final plate scales material but never silently scales duration', () => {
  const s = ten();
  s.materials[0].grams = 100;
  const r = calculate({ ...s, quantity: 12, itemsPerJob: 5, materialScope: 'job', hours: 2 });
  assert.equal(r.jobs, 3);
  assert.equal(r.lastItems, 2);
  near(r.material, 6);
  near(r.hours, 6);
  near(calculate({ ...s, quantity: 12, itemsPerJob: 5, materialScope: 'job', fullLastMaterial: true, hours: 2, lastJobMinutes: 30 }).hours, 4.5);
  near(calculate({ ...s, quantity: 12, itemsPerJob: 5, durationScope: 'batch', hours: 2 }).hours, 2);
});

test('multi-material extras and waste are separately accounted', () => {
  const s = ten();
  s.materials = [{ ...s.materials[0], grams: 100, extraGrams: 10 }, { ...s.materials[0], id: 'two', grams: 50, priceKg: 40 }];
  const r = calculate({ ...s, wasteRate: 0.1 });
  near(r.material, 4.75);
  near(r.waste, 0.475);
  near(r.materialGrams, 176);
});

test('resin calculation mode: material, wash/cure, IPA, FEP, LCD wear and consumables without double-counting', () => {
  const s = setup({
    technology: 'resin',
    resinMl: 40,
    resinExtraMl: 10,
    resinBottlePrice: 40,
    resinBottleMl: 1000,
    resinDensity: 1.12,
    quantity: 4,
    itemsPerJob: 4,
    materialScope: 'job',
    hours: 4,
    minutes: 0,
    watts: 50,
    electricityRate: 0.2,
    purchase: 400,
    lifetime: 2000,
    washCureMinutes: 30,
    washCureWatts: 40,
    ipaMl: 50,
    ipaPriceLiter: 10,
    fepCost: 10,
    fepPrints: 50,
    lcdCost: 100,
    lcdHours: 2000,
    resinConsumablesItem: 0.25,
    failureRate: 0,
  });
  const r = calculate(s);
  near(r.material, 2.0); // 50 mL * $40/1000
  near(r.resinUsedMl, 50);
  near(r.materialGrams, 56); // 50 * 1.12
  near(r.electricity, 0.04); // 50W * 4h * 0.20
  near(r.washCureCost, 0.004 + 0.5); // 40W * 0.5h * 0.20 + 50mL/1000 * $10
  near(r.resinWearCost, 0.2 + 0.2); // FEP $10/50 + LCD $100/2000*4h
  near(r.machine, 0.8); // $400/2000 * 4h
  near(r.other, 1.0); // $0.25 * 4 items
  near(r.production, 2.0 + 0.04 + 0.504 + 0.4 + 0.8 + 1.0);
});

test('cross-tool PETG material density parity and filament length/weight converter', () => {
  const petgPreset = materials.find(m => m.name === 'PETG');
  assert.equal(petgPreset.density, 1.27);
  assert.equal(densities.PETG, 1.27);
  const meters = filamentMetersFromGrams(1000, 1.75, 1.24);
  near(meters, 335.28, 0.05);
  near(filamentGramsFromMeters(meters, 1.75, 1.24), 1000, 1e-6);
});

test('worked examples in presets and Guide match engine calculations exactly', () => {
  const [pla, multi, etsyBatch, resinMini] = examplePresets.map(p => calculate(p.build()));
  near(pla.production, 1.36275);
  near(multi.production, 4.4885, 1e-3);
  near(etsyBatch.production, 31.7335, 1e-3);
  near(etsyBatch.price, 7.4234, 1e-3);
  near(etsyBatch.margin, 0.3, 1e-6);
  near(resinMini.production, 13.0536, 1e-3);
  near(resinMini.price, 5.9437, 1e-3);
  near(resinMini.margin, 0.35, 1e-6);
  assert.ok(marketplacePresets.some(m => m.id === 'etsy-us' && m.verifiedDate === '2026-12-23'));
});

test('manual machine rate replaces all depreciation and maintenance', () => {
  const r = calculate(setup({ machineMode: 'manual', machineHour: 2, maintenanceHour: 999, replacementHour: 999, lifetime: 0 }));
  near(r.machine, 10);
});

test('tax collected is excluded from profit, inclusive and exclusive fixed prices', () => {
  const a = calculate({ ...ten(), pricing: 'fixed', fixedPrice: 22, fixedTaxInclusive: true, taxRate: 0.1 });
  const b = calculate({ ...ten(), pricing: 'fixed', fixedPrice: 20, taxRate: 0.1 });
  near(a.price, 20);
  near(a.tax, 2);
  near(a.profit, 10);
  near(a.quoteTotal, b.quoteTotal);
});

test('customer quote uses rounded unit prices so batch invoice lines reconcile', () => {
  const r = calculate({ ...ten(), pricing: 'margin', marginRate: 0.3, quantity: 100 });
  near(r.price, 1000 / 100 / 0.7);
  near(r.quoteUnitPrice, 14.29);
  near(r.quoteSubtotal, 1429);
  near(r.quoteTotal, 1429);
  near(r.quoteProfit, 429);
});

test('inclusive fixed quote preserves the intended customer price through tax rounding', () => {
  const r = calculate({ ...ten(), pricing: 'fixed', fixedPrice: 9.99, fixedTaxInclusive: true, taxRate: 0.2, quantity: 3 });
  near(r.quoteUnitPrice, 9.99);
  near(r.quoteSubtotal, 29.97);
  near(r.quoteTotal, 29.97);
  near(r.quoteTax, 5);
  near(r.quoteProfit, 24.97 - 30);
});

test('inclusive fixed quote with separate buyer shipping reconciles consistently with analytical tax', () => {
  const r = calculate({ ...ten(), pricing: 'fixed', fixedPrice: 22, fixedTaxInclusive: true, taxRate: 0.1, buyerShippingBatch: 5, shippingBatch: 5, quantity: 1 });
  near(r.price, 20);
  near(r.tax, 2.5); // $2 item tax + $0.50 shipping tax
  near(r.quoteTax, 2.5);
  near(r.quoteTotal, 27.5); // $22 tax-incl item + $5 shipping + $0.50 shipping tax
  near(r.quoteProfit, r.profit);
});

test('invalid input matrix rejects impossible pricing combinations and tax-inclusive fee overflows', () => {
  for (const patch of [
    { quantity: 0 }, { quantity: 1.5 }, { orders: 0 }, { hours: NaN }, { watts: Infinity }, { watts: -1 }, { hours: '' },
    { purchase: 1e100 }, { lifetime: 0 }, { purchase: 500, residual: 601 }, { failureRate: 1 }, { failureRate: -0.1 },
    { failureCompletion: 0 }, { marginRate: 1 }, { marketplaceRate: 0.9, paymentRate: 0.1 },
    { pricing: 'margin', marginRate: 0.9, paymentRate: 0.1 },
    // Tax-inclusive gross fee pushing effective fees + margin >= 100% must be rejected!
    { pricing: 'margin', marginRate: 0.85, paymentRate: 0.14, paymentFeeBase: 'gross', taxRate: 0.2 },
    { pricing: 'fee-adjusted-markup', marketplaceRate: 0.92, marketplaceFeeBase: 'gross', taxRate: 0.1 },
  ]) {
    assert.throws(() => calculate(setup(patch)), JSON.stringify(patch));
  }
});

test('zero cost, zero revenue and near-denominator limit never leak nonfinite results', () => {
  const s = ten();
  s.materials[0].grams = 0;
  const r = calculate({ ...s, pricing: 'fixed', fixedPrice: 0 });
  assert.equal(r.margin, null);
  assert.equal(r.markup, null);
  near(r.production, 0);
  const edge = calculate({ ...ten(), pricing: 'margin', marginRate: 0.999 });
  assert.ok(Number.isFinite(edge.price));
  assert.throws(() => calculate({ ...ten(), pricing: 'margin', marginRate: 0.999, paymentRate: 0.00001 }));
});

test('currency conventions and safe formatting', () => {
  assert.equal(money(1.25, 'JPY'), '¥1');
  assert.equal(money(1.2345, 'KWD'), 'KWD\u00a01.235');
  assert.equal(money(12.5, 'CHF'), 'CHF\u00a012.50');
  assert.equal(money(NaN, 'USD'), 'Unavailable');
});

test('versioned storage roundtrip, v1 backward compatibility, JSON backup and corrupted fallback', () => {
  const library = emptyLibrary();
  library.projects.push({ id: '1', name: 'Example', input: setup() });
  library.printers.push(printerFromInput(setup(), 'p', 'My printer'));
  library.businessHeader = { business: 'Acme Prints', referencePrefix: 'Q-', defaultNotes: 'Net 15' };
  assert.deepEqual(parseLibrary(JSON.stringify(library)), library);

  // Backup export & merge restore
  const backup = exportLibraryJson(library);
  const merged = importLibraryJson(backup, emptyLibrary(), 'merge');
  assert.equal(merged.projects.length, 1);
  assert.equal(merged.businessHeader.business, 'Acme Prints');

  for (const raw of ['{', 'null', '{"version":2}', '{"version":1,"projects":[{}],"printers":[]}']) {
    assert.throws(() => parseLibrary(raw));
  }
  assert.throws(() => writeLibrary({ setItem() { throw Error('Quota exceeded'); } }, library));
  assert.deepEqual(parseLibrary(null), emptyLibrary());
});

test('restored unknown data is dropped and malformed materials rejected', () => {
  const s = parseInput({ ...setup(), customer: 'private' });
  assert.equal(s.customer, undefined);
  assert.ok(validateInput({ ...setup(), materials: [{}] }).length > 0);
});

test('CSV escaping and injection protection', () => {
  assert.equal(csvCell(' =1+1'), '"\' =1+1"');
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  const s = { ...ten(), project: '=HYPERLINK("evil")' };
  assert.ok(costCsv(s).includes('"\'=HYPERLINK'));
  assert.ok(costCsv(s).includes('"production","10"'));
  assert.match(summary(s), /Production cost: \$10\.00/);
});

test('CSV monetary rate units differ from percentage fractions', () => {
  const csv = costCsv(setup());
  assert.ok(csv.includes('"electricityRate","0.15","USD/kWh"'));
  assert.ok(csv.includes('"laborRate","20","USD/active hour"'));
  assert.ok(csv.includes('"markupRate","0.3","decimal fraction"'));
  assert.match(validateInput(setup({ failureRate: 1 })).find(i => i.field === 'failureRate').message, /99\.9%/);
});

test('customer report excludes internal costs; vector PDF handles WinAnsi and detects Unicode fallback', () => {
  const latinQuote = { business: 'Maker Studio', customer: 'Client', reference: 'Q1', date: '2026-12-07', validUntil: '', notes: 'Standard terms' };
  const latinRows = reportRows(ten(), latinQuote, true);
  assert.equal(canEncodeWinAnsi(latinRows), true);
  const pdfBytes = buildVectorPdfBytes(latinRows);
  const pdfText = new TextDecoder('latin1').decode(pdfBytes);
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('/BaseFont /Helvetica'));
  assert.ok(pdfText.includes('(Maker Studio) Tj'));

  const unicodeQuote = { ...latinQuote, business: '工作室', notes: 'Long note '.repeat(500) };
  const rows = reportRows(ten(), unicodeQuote, true);
  assert.equal(canEncodeWinAnsi(rows), false);
  assert.ok(rows.some(r => r.label === '工作室'));
  assert.ok(rows.some(r => r.label === 'Quotation total'));
  assert.ok(!rows.some(r => /profit|Production|Failure|fees/.test(r.label)));
  assert.ok(reportRows(ten(), unicodeQuote, false).some(r => /profit/.test(r.label)));
  assert.throws(() => reportRows(defaultInput(), unicodeQuote, true));
});

test('reviewable fragment transfers and non-PII share links validate payloads and strip names', () => {
  const data = { source: 'stl-volume', grams: 1.24, density: 1.24, volume: 1 };
  const url = transferUrl(data);
  assert.ok(!url.includes('?'));
  assert.deepEqual(readTransfer(url.slice(url.indexOf('#'))), data);
  assert.throws(() => readTransfer('#estimate=' + encodeURIComponent('v=1&source=gcode-viewer&grams=NaN')));

  const privateInput = setup({ project: 'Secret Client Prototype', printerName: 'Lab Printer #4', quantity: 5, technology: 'resin', resinMl: 62 });
  const shared = shareUrl(privateInput, 'https://threemelo.com');
  assert.ok(!shared.includes('Secret'));
  assert.ok(!shared.includes('Lab Printer'));
  const restored = readShare(shared.slice(shared.indexOf('#')));
  assert.equal(restored.project, 'Shared estimate');
  assert.equal(restored.technology, 'resin');
  assert.equal(restored.resinMl, 62);
  assert.equal(restored.quantity, 5);
  assert.throws(() => readShare('#share=' + 'a'.repeat(3000)));
  assert.throws(() => readShare('#share=not-json'));
});
