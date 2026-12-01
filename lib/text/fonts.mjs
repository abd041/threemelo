import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { validateTypeface } from './project.ts';
const imports = { helvetiker: () => import('three/examples/fonts/helvetiker_regular.typeface.json', { with: { type: 'json' } }), helvetiker_bold: () => import('three/examples/fonts/helvetiker_bold.typeface.json', { with: { type: 'json' } }), optimer: () => import('three/examples/fonts/optimer_regular.typeface.json', { with: { type: 'json' } }), optimer_bold: () => import('three/examples/fonts/optimer_bold.typeface.json', { with: { type: 'json' } }), gentilis: () => import('three/examples/fonts/gentilis_regular.typeface.json', { with: { type: 'json' } }), gentilis_bold: () => import('three/examples/fonts/gentilis_bold.typeface.json', { with: { type: 'json' } }) };
const cache = new Map();
export async function loadFont(id, custom) { if (id === 'custom') {
    if (!custom)
        throw Error('Load a local font first.');
    return new FontLoader().parse(validateTypeface(custom));
} if (!imports[id])
    throw Error('Unsupported font.'); if (!cache.has(id))
    cache.set(id, imports[id]().then(m => new FontLoader().parse(m.default || m)).catch(e => { cache.delete(id); throw e; })); return cache.get(id); }
export function checkCoverage(text, font) { const missing = [...new Set(Array.from(text.normalize('NFC')).filter(char => char !== '\n' && char !== '\t' && !Object.hasOwn(font.data.glyphs, char)))]; const complex = /[\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Hebrew}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Thai}\p{Mark}]/u.test(text.normalize('NFC')); return { missing, complex }; }
