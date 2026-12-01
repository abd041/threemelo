import { defaults, type Config } from './config.ts';
export const fonts = [{ id: 'helvetiker', name: 'Helvetiker', style: 'Regular', category: 'Sans serif' }, { id: 'helvetiker_bold', name: 'Helvetiker', style: 'Bold', category: 'Sans serif' }, { id: 'optimer', name: 'Optimer', style: 'Regular', category: 'Serif' }, { id: 'optimer_bold', name: 'Optimer', style: 'Bold', category: 'Serif' }, { id: 'gentilis', name: 'Gentilis', style: 'Regular', category: 'Serif' }, { id: 'gentilis_bold', name: 'Gentilis', style: 'Bold', category: 'Serif' }];
const base = { front: defaults.front, side: defaults.side, metalness: defaults.metalness, roughness: defaults.roughness, emissive: '#000000', emissiveIntensity: 0 };
const material = (id: string, name: string, description: string, settings: Partial<Config>) => ({ id, name, description, settings: { ...base, ...settings } });
export const materials = [
    material('classic', 'Classic', 'Signature violet with a satin metallic finish.', {}),
    material('gold', 'Gold', 'Warm gold faces with darker bronze sides.', { front: '#f6ca66', side: '#a36b18', metalness: .85, roughness: .24 }),
    material('chrome', 'Chrome', 'Cool silver with crisp studio reflections.', { front: '#d9e5f4', side: '#69778c', metalness: .95, roughness: .18 }),
    material('candy', 'Candy', 'Glossy pink with deep berry edges.', { front: '#ff8cb9', side: '#a72d69', metalness: .1, roughness: .25 }),
    material('ocean', 'Ocean', 'Turquoise faces and blue extrusion.', { front: '#38d9db', side: '#155db1' }),
    material('matte', 'Matte', 'Soft ivory without metallic reflections.', { front: '#f4f0e4', side: '#77736b', metalness: 0, roughness: .9 }),
    material('lava', 'Lava', 'Warm orange over red sides.', { front: '#ff8640', side: '#b72b20' }),
    material('midnight', 'Midnight', 'Blue-violet faces and dark indigo depth.', { front: '#8292ff', side: '#313678' }),
    material('rose-gold', 'Rose Gold', 'Pink copper with soft reflections.', { front: '#e9b8ac', side: '#9e6259', metalness: .88, roughness: .28 }),
    material('bronze', 'Bronze', 'A warm, brushed bronze finish.', { front: '#bd8a52', side: '#684322', metalness: .9, roughness: .4 }),
    material('emerald', 'Emerald', 'Rich green with polished highlights.', { front: '#38c68c', side: '#075844', metalness: .5, roughness: .18 }),
    material('pearl', 'Pearl', 'Pale cream with a gentle glossy finish.', { front: '#f9f4ef', side: '#b6b1cc', metalness: .2, roughness: .22 }),
    material('black-metal', 'Black Metal', 'Dark graphite with reflective edges.', { front: '#454b59', side: '#20252e', metalness: .85, roughness: .3 }),
    material('neon', 'Neon', 'Emissive pink. No post-processed glow halo.', { front: '#ff54c7', side: '#8328ac', metalness: 0, roughness: .35, emissive: '#ff23b8', emissiveIntensity: .65 }),
    material('ice', 'Ice', 'Glossy pale blue, with opaque geometry.', { front: '#b5f1ff', side: '#4c90bc', metalness: .3, roughness: .12 }),
    material('copper', 'Copper', 'Bright copper faces and dark warm sides.', { front: '#d89770', side: '#85462d', metalness: .92, roughness: .25 }),
];
export const lights = [
    { id: 'studio', name: 'Soft Studio', ambient: 1, key: 3, fill: 1.4, rim: 2, environment: 1.2, keyColor: '#fff5e8', fillColor: '#b8caff', rimColor: '#ffffff' },
    { id: 'cinematic', name: 'Cinematic', ambient: .35, key: 3.5, fill: .7, rim: 3, environment: .7, keyColor: '#ffd1a1', fillColor: '#599cff', rimColor: '#9c77ff' },
    { id: 'product', name: 'Product Photography', ambient: 1.2, key: 4, fill: 2, rim: 1.5, environment: 1.5, keyColor: '#ffffff', fillColor: '#ffffff', rimColor: '#ffffff' },
    { id: 'daylight', name: 'Bright Daylight', ambient: 2, key: 3, fill: 1, rim: .6, environment: 1, keyColor: '#fff6de', fillColor: '#bdd9ff', rimColor: '#ffffff' },
    { id: 'neon', name: 'Neon', ambient: .25, key: 3, fill: 2.5, rim: 4, environment: .6, keyColor: '#ff4cb9', fillColor: '#27d6ff', rimColor: '#a16aff' },
    { id: 'dramatic', name: 'Dramatic', ambient: .1, key: 5, fill: .2, rim: 2, environment: .45, keyColor: '#ffffff', fillColor: '#6776a8', rimColor: '#e9b375' },
    { id: 'minimal', name: 'Minimal', ambient: 1.8, key: 1.4, fill: .7, rim: 0, environment: .35, keyColor: '#ffffff', fillColor: '#ffffff', rimColor: '#ffffff' },
    { id: 'metallic', name: 'Metallic Showcase', ambient: .5, key: 2.5, fill: 1, rim: 3, environment: 2.3, keyColor: '#fff1db', fillColor: '#a9caff', rimColor: '#ffffff' },
];
