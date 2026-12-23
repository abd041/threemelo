import type { FeeBase, Technology } from './types.ts';
export { materials, resinMaterials, examplePresets, examples, exampleInput } from './quick-presets.ts';
export type { ExamplePreset } from './quick-presets.ts';

export type PrinterPreset = {
  name: string;
  technology: Technology;
  watts: number | null;
  purchase?: number;
  lifetime?: number;
  note: string;
  source: string;
};

// All wattages represent typical average printing power (NOT PSU rated maximums).
export const printers: PrinterPreset[] = [
  { name: 'Custom printer', technology: 'fdm', watts: null, note: 'Enter measured average power. Rated PSU maximums overestimate steady printing draw.', source: '' },
  { name: 'Bambu Lab A1 Mini — PLA (est. avg)', technology: 'fdm', watts: 65, purchase: 249, lifetime: 3500, note: 'Illustrative steady PLA average (~55–80 W); 150 W PSU max is peak heat-up only.', source: 'https://bambulab.com/en/a1-mini/tech-specs' },
  { name: 'Bambu Lab A1 — PLA (est. avg)', technology: 'fdm', watts: 95, purchase: 339, lifetime: 3500, note: 'Illustrative steady PLA average (~80–110 W); AC heated bed draws more only during warm-up.', source: 'https://bambulab.com/en/a1/tech-specs' },
  { name: 'Bambu Lab P1S — PLA (est. avg)', technology: 'fdm', watts: 105, purchase: 599, lifetime: 4000, note: 'Illustrative steady PLA average (~95–120 W); not the 1000 W/350 W heat-up peak.', source: 'https://bambulab.com/en/p1/tech-specs' },
  { name: 'Bambu Lab X1-Carbon — PLA (est. avg)', technology: 'fdm', watts: 115, purchase: 1199, lifetime: 4500, note: 'Illustrative steady PLA average (~100–130 W); higher for ABS/ASA chamber heating.', source: 'https://bambulab.com/en/x1/tech-specs' },
  { name: 'Original Prusa MK4S — PLA', technology: 'fdm', watts: 80, purchase: 799, lifetime: 4500, note: 'Manufacturer lists 80 W average at PLA settings (240 W PSU is peak capacity).', source: 'https://www.prusa3d.com/product/original-prusa-mk4s/' },
  { name: 'Original Prusa MK4S — ABS', technology: 'fdm', watts: 120, purchase: 799, lifetime: 4500, note: 'Manufacturer lists 120 W average at ABS settings.', source: 'https://www.prusa3d.com/product/original-prusa-mk4s/' },
  { name: 'Original Prusa MINI+ — PLA', technology: 'fdm', watts: 65, purchase: 429, lifetime: 4000, note: 'Illustrative PLA average (~60–75 W); compact bed uses less steady power.', source: 'https://www.prusa3d.com/product/original-prusa-mini-semi-assembled-3d-printer-4/' },
  { name: 'Prusa CORE One — PLA (est. avg)', technology: 'fdm', watts: 100, purchase: 1199, lifetime: 4500, note: 'Illustrative enclosed PLA average; verify with a wall meter for chamber-heated materials.', source: 'https://www.prusa3d.com/product/prusa-core-one/' },
  { name: 'Creality Ender-3 V3 — PLA (est. avg)', technology: 'fdm', watts: 110, purchase: 349, lifetime: 3000, note: 'Illustrative steady PLA average (~95–130 W); 350 W PSU rating is peak only.', source: 'https://www.creality.com/products/creality-ender-3-v3' },
  { name: 'Creality K1C — PLA (est. avg)', technology: 'fdm', watts: 125, purchase: 499, lifetime: 3500, note: 'Illustrative steady PLA average (~110–145 W); 350 W PSU rating is peak only.', source: 'https://www.creality.com/products/creality-k1c' },
  { name: 'Elegoo Neptune 4 — PLA (est. avg)', technology: 'fdm', watts: 115, purchase: 259, lifetime: 3000, note: 'Illustrative steady PLA average (~100–135 W); bed heat-up peaks higher briefly.', source: 'https://www.elegoo.com/products/elegoo-neptune-4-fdm-3d-printer' },
  { name: 'Anycubic Kobra 3 — PLA (est. avg)', technology: 'fdm', watts: 115, purchase: 349, lifetime: 3000, note: 'Illustrative steady PLA average; add ~15–25 W if running an active filament dryer.', source: 'https://store.anycubic.com/products/kobra-3-combo' },
  { name: 'Elegoo Saturn 4 Ultra (MSLA Resin)', technology: 'resin', watts: 65, purchase: 399, lifetime: 2500, note: 'Illustrative average UV exposure + electronics draw (~50–75 W); 144 W adapter is peak.', source: 'https://www.elegoo.com/products/saturn-4-ultra-12k-10inch-monochrome-lcd-resin-3d-printer' },
  { name: 'Elegoo Mars 5 Ultra (MSLA Resin)', technology: 'resin', watts: 45, purchase: 269, lifetime: 2500, note: 'Illustrative average UV LED + electronics draw (~35–55 W).', source: 'https://www.elegoo.com/products/mars-5-ultra-9k-7inch-monochrome-lcd-resin-3d-printer' },
  { name: 'Anycubic Photon Mono M7 (MSLA Resin)', technology: 'resin', watts: 65, purchase: 369, lifetime: 2500, note: 'Illustrative average UV exposure draw (~50–75 W); excludes separate wash/cure station.', source: 'https://store.anycubic.com/products/photon-mono-m7' },
];

export type MarketplacePreset = {
  id: string;
  name: string;
  region: string;
  marketplaceRate: number;
  marketplaceFeeBase: FeeBase;
  paymentRate: number;
  paymentFeeBase: FeeBase;
  transactionItem: number;
  paymentOrder: number;
  verifiedDate: string;
  note: string;
  source: string;
};

export const marketplacePresets: MarketplacePreset[] = [
  {
    id: 'direct',
    name: 'Direct / Custom (0% fees)',
    region: 'Any',
    marketplaceRate: 0,
    marketplaceFeeBase: 'pre-tax',
    paymentRate: 0,
    paymentFeeBase: 'pre-tax',
    transactionItem: 0,
    paymentOrder: 0,
    verifiedDate: '2026-12-23',
    note: 'Cash, invoice, or custom B2B terms with no platform fees.',
    source: '',
  },
  {
    id: 'etsy-us',
    name: 'Etsy (US standard)',
    region: 'US',
    marketplaceRate: 0.065,
    marketplaceFeeBase: 'pre-tax-shipping',
    paymentRate: 0.03,
    paymentFeeBase: 'gross',
    transactionItem: 0.20,
    paymentOrder: 0.25,
    verifiedDate: '2026-12-23',
    note: 'Editable US preset: 6.5% transaction fee on item + shipping (excl. US sales tax), $0.20 listing fee per item sold, plus 3% + $0.25 Etsy Payments on gross total incl. sales tax. Excludes optional Offsite Ads (12–15%).',
    source: 'https://help.etsy.com/hc/en-us/articles/360035902374-Beginner-s-Guide-to-Etsy-Fees',
  },
  {
    id: 'shopify-us',
    name: 'Shopify Payments (US Basic)',
    region: 'US',
    marketplaceRate: 0,
    marketplaceFeeBase: 'pre-tax',
    paymentRate: 0.029,
    paymentFeeBase: 'gross',
    transactionItem: 0,
    paymentOrder: 0.30,
    verifiedDate: '2026-12-23',
    note: 'Editable US preset: 2.9% + $0.30 per online card order on gross checkout total (Basic plan). Monthly Shopify subscription is not included per-order.',
    source: 'https://www.shopify.com/pricing',
  },
  {
    id: 'ebay-us',
    name: 'eBay (US standard categories)',
    region: 'US',
    marketplaceRate: 0.136,
    marketplaceFeeBase: 'gross',
    paymentRate: 0,
    paymentFeeBase: 'gross',
    transactionItem: 0,
    paymentOrder: 0.40,
    verifiedDate: '2026-12-23',
    note: 'Editable US preset: 13.6% final value fee on gross total (item + shipping + sales tax) + $0.40/order over $10 ($0.30 for orders <= $10). Assumes within 250 free monthly listings.',
    source: 'https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4822',
  },
  {
    id: 'stripe-us',
    name: 'Stripe (US standard cards)',
    region: 'US',
    marketplaceRate: 0,
    marketplaceFeeBase: 'pre-tax',
    paymentRate: 0.029,
    paymentFeeBase: 'gross',
    transactionItem: 0,
    paymentOrder: 0.30,
    verifiedDate: '2026-12-23',
    note: 'Editable US preset: 2.9% + $0.30 per successful domestic card charge on gross checkout total.',
    source: 'https://stripe.com/pricing',
  },
  {
    id: 'paypal-us',
    name: 'PayPal Checkout (US)',
    region: 'US',
    marketplaceRate: 0,
    marketplaceFeeBase: 'pre-tax',
    paymentRate: 0.0349,
    paymentFeeBase: 'gross',
    transactionItem: 0,
    paymentOrder: 0.49,
    verifiedDate: '2026-12-23',
    note: 'Editable US preset: 3.49% + $0.49 per domestic PayPal Checkout transaction on gross total.',
    source: 'https://www.paypal.com/us/webapps/mpp/merchant-fees',
  },
];
