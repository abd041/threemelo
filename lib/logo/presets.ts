import type { Config } from './config.ts';
const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;
const path = (d: string, fill = '#a78bfa') => `<path fill="${fill}" fill-rule="evenodd" d="${d}"/>`;
export const templates = [
  ['diamond', 'Diamond', 'M50 4L96 50L50 96L4 50Z M50 25L25 50L50 75L75 50Z'],
  ['hexagon', 'Hex technology', 'M50 4L90 27L90 73L50 96L10 73L10 27Z M50 24L28 37L28 63L50 76L72 63L72 37Z'],
  ['monogram', 'Geometric monogram', 'M10 85V15H28L50 50L72 15H90V85H72V48L50 80L28 48V85Z'],
  ['circle', 'Circular emblem', 'M50 5A45 45 0 1 1 49.99 5Z M50 20A30 30 0 1 0 50.01 20Z M42 32H58V68H42Z'],
  ['triangle', 'Abstract triangle', 'M50 5L97 87H3Z M50 35L29 72H71Z'],
  ['infinity', 'Infinity', 'M50 40C10 -5 -10 85 30 75C38 73 44 65 50 60C90 105 110 15 70 25C62 27 56 35 50 40Z M41 50C12 19 6 72 30 60Z M59 50C88 81 94 28 70 40Z'],
  ['shield', 'Shield', 'M10 10H90V50Q90 80 50 96Q10 80 10 50Z M27 27V50Q27 69 50 78Q73 69 73 50V27Z'],
  ['star', 'North star', 'M50 3L61 36L96 37L68 58L78 94L50 73L22 94L32 58L4 37L39 36Z'],
  ['mountain', 'Mountain range', 'M3 85L35 20L52 52L68 15L98 85H77L68 58L54 85H44L35 58L22 85Z'],
  ['wave', 'Abstract wave', 'M5 40Q27 10 50 40T95 40V58Q73 88 50 58T5 58Z M5 66Q27 36 50 66T95 66V79Q73 100 50 79T5 79Z'],
  ['lettermark', 'Modern lettermark', 'M10 12H90V30H59V88H41V30H10Z'],
  ['luxury', 'Luxury emblem', 'M50 2L98 50L50 98L2 50Z M50 14L14 50L50 86L86 50Z M50 25L75 50L50 75L25 50Z M50 39L39 50L50 61L61 50Z'],
].map(([id, name, d]) => ({ id, name, svg: svg(path(d)) }));
templates.push({ id: 'multicolor', name: 'Color mosaic', svg: svg(path('M50 5L95 50H50Z', '#f9b36c') + path('M95 50L50 95V50Z', '#55cdb4') + path('M50 95L5 50H50Z', '#a78bfa') + path('M5 50L50 5V50Z', '#80baff')) });
const material = (id: string, name: string, front: string, metalness: number, roughness: number, extra: Partial<Config> = {}) => ({ id, name, settings: { front, back: front, side: front, metalness, roughness, opacity: 1, transmission: 0, clearcoat: .2, emissive: '#000000', emissiveIntensity: 0, ...extra } });
export const materials = [
  material('gold', 'Gold', '#e9b951', 1, .23), material('silver', 'Silver', '#cbd2df', 1, .27), material('chrome', 'Chrome', '#f0f2ff', 1, .06), material('rose-gold', 'Rose Gold', '#eab2a5', 1, .24),
  material('copper', 'Copper', '#bf754e', 1, .28), material('bronze', 'Bronze', '#b18b47', 1, .35), material('black-metal', 'Black Metal', '#252837', .9, .24), material('matte-black', 'Matte Black', '#292833', 0, .9), material('matte-white', 'Matte White', '#eeeeee', 0, .85),
  material('amethyst', 'Amethyst', '#c4b5fd', .65, .25, { side: '#7553bd', back: '#9876db' }), material('emerald', 'Emerald', '#42bf94', .55, .18), material('plastic', 'Glossy Plastic', '#fd8c9e', 0, .18, { clearcoat: 1 }), material('brushed', 'Brushed Metal', '#9aa4b5', 1, .5),
  material('glass', 'Glass', '#d7efff', 0, .08, { transmission: .95, clearcoat: 1 }), material('neon', 'Neon Emissive', '#85ffdd', 0, .3, { emissive: '#22dd99', emissiveIntensity: 1.6 }),
];
export const lights = [
  ['studio', 'Studio', .8, 3, 1.4, 2, '#ffffff'], ['daylight', 'Soft daylight', 1.4, 2, 1, .7, '#e0eeff'], ['product', 'Product photography', 1, 4, 2, 3, '#ffffff'], ['dramatic', 'Dramatic', .15, 5, .2, 3, '#d7deff'],
  ['luxury', 'Luxury', .4, 4, 1, 3, '#ffe0a6'], ['warm', 'Warm lighting', 1, 3, 1.3, 1, '#ffd4b1'], ['cool', 'Cool lighting', .8, 3, 1.5, 2, '#b6dcff'], ['neon', 'Neon', .3, 3, 2, 4, '#d8a6ff'], ['dark', 'Dark studio', .2, 2, .5, 3, '#ccd0ff'],
].map(([id, name, ambient, key, fill, rim, lightColor]) => ({ id: String(id), name: String(name), settings: { ambient: +ambient, key: +key, fill: +fill, rim: +rim, lightColor: String(lightColor) } }));
