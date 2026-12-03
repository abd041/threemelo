import { sampleLogo, validateLogoText } from '../logo-utils.mjs';

export const ranges = {
  depth: [.01, 1.5, .01], bevelSize: [0, .12, .005], bevelThickness: [0, .12, .005], bevelSegments: [1, 6, 1], curveSegments: [3, 20, 1],
  scale: [.2, 3, .05], width: [.2, 3, .05], height: [.2, 3, .05], rotationX: [-180, 180, 1], rotationY: [-180, 180, 1], rotationZ: [-180, 180, 1], positionX: [-3, 3, .05], positionY: [-3, 3, .05], positionZ: [-3, 3, .05],
  fontSize: [12, 100, 1], spacing: [0, 12, .5], metalness: [0, 1, .01], roughness: [.03, 1, .01], opacity: [.1, 1, .01], transmission: [0, 1, .01], clearcoat: [0, 1, .01], emissiveIntensity: [0, 3, .05],
  ambient: [0, 4, .1], key: [0, 8, .1], fill: [0, 8, .1], rim: [0, 8, .1], exposure: [.2, 2.5, .05], environment: [0, 3, .1], direction: [-180, 180, 5], duration: [1, 12, .5], speed: [.25, 3, .25],
} satisfies Record<string, [number, number, number]>;
export const defaults = {
  mode: 'templates', svg: sampleLogo, template: 'diamond', text: 'Melo', secondary: '', font: 'helvetiker_bold', fontSize: 40, spacing: 1, align: 'center', letterCase: 'original',
  depth: .35, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 3, curveSegments: 10,
  scale: 1, width: 1, height: 1, rotationX: 0, rotationY: 0, rotationZ: 0, positionX: 0, positionY: 0, positionZ: 0,
  front: '#c4b5fd', back: '#9876db', side: '#7553bd', metalness: .65, roughness: .25, opacity: 1, transmission: 0, clearcoat: .3, emissive: '#000000', emissiveIntensity: 0,
  preserveColors: false, shapeColors: {} as Record<string, string>, hiddenShapes: [] as number[], material: 'amethyst',
  ambient: .8, key: 3, fill: 1.4, rim: 2, lightColor: '#ffffff', direction: 35, exposure: 1, environment: 1, lighting: 'studio',
  background: '#171824', background2: '#39324e', backgroundMode: 'solid', floor: false, grid: false, shadows: true, wireframe: false, quality: 'balanced', projection: 'perspective',
  animation: 'turntable', duration: 6, speed: 1, reverse: false, loop: true,
};
export type Config = typeof defaults;
export type Project = { version: 1; kind: 'threemelo-logo'; config: Config };
const enums: Record<string, string[]> = {
  mode: ['templates', 'svg', 'image', 'text'], font: ['helvetiker', 'helvetiker_bold', 'optimer', 'gentilis', 'mono'], align: ['left', 'center', 'right'], letterCase: ['original', 'upper', 'lower'],
  backgroundMode: ['solid', 'gradient', 'transparent'], quality: ['performance', 'balanced', 'high'], projection: ['perspective', 'orthographic'], animation: ['turntable', 'horizontal', 'vertical', 'float', 'bounce', 'orbit', 'reveal'],
};
export function bounded(key: keyof typeof ranges, value: number) {
  const [min, max, step] = ranges[key];
  return Number.isFinite(value) ? Math.max(min, Math.min(max, step === 1 ? Math.round(value) : value)) : defaults[key];
}
export function validateConfig(value: unknown): Config {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid project settings.');
  const v = value as Record<string, unknown>;
  if (Object.keys(v).length !== Object.keys(defaults).length || Object.keys(v).some(k => !Object.hasOwn(defaults, k))) throw Error('Project settings are incomplete or unsupported.');
  for (const [key, d] of Object.entries(defaults)) {
    const x = v[key];
    if (key === 'shapeColors' || key === 'hiddenShapes') continue;
    if (typeof x !== typeof d) throw Error(`Invalid ${key}.`);
    if (typeof d === 'number') {
      const [min, max, step] = ranges[key as keyof typeof ranges];
      if (!Number.isFinite(x) || (x as number) < min || (x as number) > max || (step === 1 && !Number.isInteger(x))) throw Error(`Invalid ${key} range.`);
    }
    if (typeof d === 'string' && (x as string).length > (key === 'svg' ? 500000 : key === 'text' ? 80 : 100)) throw Error(`${key} is too long.`);
    if (typeof d === 'string' && d.startsWith('#') && !/^#[0-9a-f]{6}$/i.test(x as string)) throw Error(`Invalid ${key} color.`);
    if (enums[key] && !enums[key].includes(x as string)) throw Error(`Unsupported ${key}.`);
  }
  if ((v.secondary as string).length > 80) throw Error('Use at most 80 secondary characters.');
  validateLogoText(v.svg);
  if (!v.shapeColors || typeof v.shapeColors !== 'object' || Array.isArray(v.shapeColors) || Object.keys(v.shapeColors).length > 200 || Object.entries(v.shapeColors).some(([k, c]) => !/^\d{1,3}$/.test(k) || +k > 199 || typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c))) throw Error('Invalid shape colors.');
  if (!Array.isArray(v.hiddenShapes) || v.hiddenShapes.length > 200 || v.hiddenShapes.some(i => !Number.isInteger(i) || i < 0 || i > 199)) throw Error('Invalid hidden shapes.');
  return structuredClone(v) as Config;
}
export function serialize(config: Config) { return JSON.stringify({ kind: 'threemelo-logo', version: 1, config: validateConfig(config) }); }
export function parseProject(text: string) {
  if (text.length > 600000) throw Error('Project must be under 600 KB.');
  const p = JSON.parse(text) as Project;
  if (p.kind !== 'threemelo-logo' || p.version !== 1) throw Error('Use a ThreeMelo logo project, version 1.');
  return validateConfig(p.config);
}
export function exportSize(width: number, height: number, max = 4096) {
  if (![width, height].every(n => Number.isInteger(n) && n >= 64 && n <= max) || width * height > 16777216) throw Error(`Use whole dimensions from 64 to ${max} pixels (maximum 16 megapixels).`);
  return { width, height };
}
export function filename(format: string, width?: number, height?: number) {
  if (!['png', 'jpg', 'webp', 'glb', 'gltf', 'obj', 'stl', 'webm', 'mp4', 'gif', 'json'].includes(format)) throw Error('Unsupported format.');
  return `threemelo-logo${width && height ? `-${width}x${height}` : ''}.${format}`;
}
export type History = { past: Config[]; present: Config; future: Config[] };
export const history = (present: Config): History => ({ past: [], present, future: [] });
export function commit(h: History, c: Config): History { return JSON.stringify(h.present) === JSON.stringify(c) ? h : { past: [...h.past, h.present].slice(-30), present: c, future: [] }; }
export function undo(h: History): History { return h.past.length ? { past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future].slice(0, 30) } : h; }
export function redo(h: History): History { return h.future.length ? { past: [...h.past, h.present].slice(-30), present: h.future[0], future: h.future.slice(1) } : h; }
