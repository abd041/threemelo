export const faces = ['front', 'back', 'left', 'right', 'top', 'bottom'] as const;
export type Face = typeof faces[number];
export type Unit = 'mm' | 'cm' | 'in';
export type Geometry = 'carton' | 'rigid' | 'mailer' | 'sleeve' | 'drawer';
export type View = Face | 'perspective' | 'isometric';
export type Dimensions = {
    width: number;
    height: number;
    depth: number;
};
export type Placement = {
    asset: string | null;
    color: string;
    fit: 'contain' | 'cover' | 'stretch';
    x: number;
    y: number;
    scale: number;
    rotation: number;
    flipX: boolean;
    flipY: boolean;
    opacity: number;
};
export type Material = {
    roughness: number;
    metalness: number;
    clearcoat: number;
    clearcoatRoughness: number;
    texture: number;
    color: string;
    reflectivity: number;
};
export const materials: Record<string, Material> = {
    matte: { roughness: .82, metalness: 0, clearcoat: 0, clearcoatRoughness: .5, texture: .12, color: '#f2eee5', reflectivity: .35 },
    glossy: { roughness: .25, metalness: 0, clearcoat: .9, clearcoatRoughness: .12, texture: .02, color: '#faf9f6', reflectivity: .5 },
    satin: { roughness: .48, metalness: 0, clearcoat: .25, clearcoatRoughness: .35, texture: .08, color: '#f2eee5', reflectivity: .4 },
    kraft: { roughness: .95, metalness: 0, clearcoat: 0, clearcoatRoughness: .8, texture: .65, color: '#b59162', reflectivity: .25 },
    corrugated: { roughness: .95, metalness: 0, clearcoat: 0, clearcoatRoughness: .8, texture: .85, color: '#b79369', reflectivity: .25 },
    'soft-touch': { roughness: .94, metalness: 0, clearcoat: .08, clearcoatRoughness: .8, texture: .18, color: '#ece6df', reflectivity: .25 },
    textured: { roughness: .85, metalness: 0, clearcoat: 0, clearcoatRoughness: .8, texture: .8, color: '#f1eadb', reflectivity: .3 },
    metallic: { roughness: .35, metalness: .8, clearcoat: .2, clearcoatRoughness: .2, texture: .08, color: '#c0c4cb', reflectivity: .5 },
    foil: { roughness: .18, metalness: .95, clearcoat: .5, clearcoatRoughness: .15, texture: .03, color: '#d5ba7e', reflectivity: .5 },
    coated: { roughness: .35, metalness: 0, clearcoat: .65, clearcoatRoughness: .25, texture: .1, color: '#f5f0e8', reflectivity: .5 },
};
export const materialNames: Record<string, string> = { matte: 'Matte paper', glossy: 'Glossy cardboard', satin: 'Satin paper', kraft: 'Kraft cardboard', corrugated: 'Corrugated cardboard', 'soft-touch': 'Soft-touch paper', textured: 'Textured paper', metallic: 'Metallic packaging', foil: 'Foil-like finish', coated: 'Premium coated stock' };
export type SceneSettings = {
    preset: string;
    background: string;
    end: string;
    gradient: boolean;
    transparent: boolean;
    pedestal: boolean;
    floating: boolean;
    shadow: boolean;
    shadowOpacity: number;
    softness: number;
    intensity: number;
    key: number;
    fill: number;
    rim: number;
    ambient: number;
    direction: number;
    lightColor: string;
};
const studio: SceneSettings = { preset: 'white', background: '#eeefed', end: '#d6d9d6', gradient: false, transparent: false, pedestal: false, floating: false, shadow: true, shadowOpacity: .25, softness: 4, intensity: 1, key: 3.2, fill: 1.6, rim: 2, ambient: 1, direction: 35, lightColor: '#ffffff' };
export const scenes: Record<string, {
    name: string;
    settings: SceneSettings;
}> = Object.fromEntries(([
    ['white', 'Clean white studio', {}], ['dark', 'Dark luxury studio', { background: '#25242b', key: 4, rim: 3 }], ['daylight', 'Soft natural daylight', { background: '#e7e9df', lightColor: '#fff7e8', direction: 65 }], ['warm', 'Warm commercial studio', { background: '#e9d7c3', lightColor: '#ffe8ca' }], ['cool', 'Cool commercial studio', { background: '#dbe3ed', lightColor: '#e4efff' }], ['gray', 'Neutral gray studio', { background: '#bfc4c7' }], ['pastel', 'Pastel studio', { background: '#e2d5e8' }], ['gradient', 'Gradient background', { gradient: true, background: '#efe7da', end: '#9aaea8' }], ['pedestal', 'Product pedestal', { pedestal: true }], ['floating', 'Floating product', { floating: true }], ['transparent', 'Transparent background', { transparent: true }],
] as [
    string,
    string,
    Partial<SceneSettings>
][]).map(([id, name, settings]) => [id, { name, settings: { ...studio, ...settings, preset: id } }]));
export type Template = {
    id: string;
    name: string;
    category: string;
    dimensions: Dimensions;
    geometry: Geometry;
    surfaces: readonly Face[];
    material: string;
    camera: View;
    scene: string;
    thumbnail: string;
    constraints: {
        min: number;
        max: number;
        maxRatio: number;
    };
};
const definitions: [
    string,
    string,
    string,
    number,
    number,
    number,
    Geometry?,
    string?
][] = [
    ['product', 'Standard product box', 'Retail', 80, 150, 50], ['cosmetic', 'Tall cosmetic box', 'Beauty', 45, 170, 45], ['perfume', 'Perfume box', 'Beauty', 75, 120, 55, 'rigid', 'coated'], ['skincare', 'Skincare box', 'Beauty', 60, 140, 60], ['soap', 'Soap box', 'Beauty', 90, 60, 35, 'carton', 'kraft'], ['medicine', 'Medicine box', 'Wellness', 110, 70, 35], ['supplement', 'Supplement box', 'Wellness', 80, 130, 80], ['tea', 'Tea box', 'Food', 80, 120, 65, 'carton', 'textured'], ['coffee', 'Coffee box', 'Food', 100, 180, 70, 'carton', 'kraft'], ['chocolate', 'Chocolate box', 'Food', 160, 90, 30, 'rigid', 'satin'], ['cereal', 'Cereal box', 'Food', 190, 280, 70], ['food', 'Food packaging box', 'Food', 130, 160, 80], ['software', 'Software box', 'Digital', 135, 190, 35, 'carton', 'glossy'], ['digital', 'Digital product box', 'Digital', 120, 170, 30], ['electronics', 'Electronics box', 'Retail', 180, 130, 65, 'rigid'], ['phone', 'Phone accessory box', 'Retail', 90, 160, 35], ['jewelry', 'Jewelry gift box', 'Gifts', 85, 45, 85, 'rigid', 'soft-touch'], ['gift', 'Rigid gift box', 'Gifts', 180, 90, 140, 'rigid', 'coated'], ['shipping', 'Shipping carton', 'Shipping', 300, 200, 240, 'carton', 'corrugated'], ['mailer', 'Mailer box', 'Shipping', 250, 70, 180, 'mailer', 'kraft'], ['sleeve', 'Sleeve package', 'Gifts', 160, 65, 100, 'sleeve', 'satin'], ['drawer', 'Drawer gift box', 'Gifts', 150, 60, 100, 'drawer', 'coated'], ['cube', 'Cube', 'Retail', 100, 100, 100],
];
export const templates: Template[] = definitions.map(([id, name, category, width, height, depth, geometry = 'carton', material = 'matte']) => ({ id, name, category, dimensions: { width, height, depth }, geometry, surfaces: faces, material, camera: 'perspective', scene: 'white', thumbnail: geometry, constraints: { min: 10, max: 1000, maxRatio: 20 } }));
export const placement = (): Placement => ({ asset: null, color: '#f2eee5', fit: 'contain', x: 0, y: 0, scale: 1, rotation: 0, flipX: false, flipY: false, opacity: 1 });
export type Config = {
    name: string;
    template: string;
    dimensions: Dimensions;
    unit: Unit;
    locked: boolean;
    faces: Record<Face, Placement>;
    finish: string;
    material: Material;
    scene: SceneSettings;
    camera: {
        view: View;
        orthographic: boolean;
        spin: boolean;
        speed: number;
        zoom: number;
        position: number[] | null;
        target: number[] | null;
    };
    quality: 'standard' | 'high';
    export: {
        width: number;
        height: number;
        format: 'png' | 'jpeg' | 'webp';
        quality: number;
        padding: number;
        transparent: boolean;
        shadow: boolean;
        background: string;
        filename: string;
    };
};
export function defaults(): Config { return { name: 'Untitled packaging', template: 'product', dimensions: { width: 80, height: 150, depth: 50 }, unit: 'mm', locked: false, faces: Object.fromEntries(faces.map(f => [f, placement()])) as Config['faces'], finish: 'matte', material: { ...materials.matte }, scene: { ...studio }, camera: { view: 'perspective', orthographic: false, spin: false, speed: 1, zoom: 1, position: null, target: null }, quality: 'standard', export: { width: 2048, height: 2048, format: 'png', quality: .92, padding: 12, transparent: false, shadow: true, background: '#eeefed', filename: 'threemelo-box' } }; }
export const unitScale: Record<Unit, number> = { mm: 1, cm: 10, in: 25.4 };
export function displayDimension(mm: number, unit: Unit) { return Number((mm / unitScale[unit]).toFixed(3)); }
export function validDimensions(d: Dimensions) { const a = Object.values(d); return a.length === 3 && a.every(v => Number.isFinite(v) && v >= 10 && v <= 1000) && Math.max(...a) / Math.min(...a) <= 20; }
export function resizeDimension(d: Dimensions, key: keyof Dimensions, value: number, unit: Unit, locked = false): Dimensions { const mm = value * unitScale[unit], ratio = mm / d[key], next = locked ? { width: d.width * ratio, height: d.height * ratio, depth: d.depth * ratio } : { ...d, [key]: mm }; if (!validDimensions(next))
    throw Error('Use 10–1,000 mm per edge and an aspect ratio no greater than 20:1.'); return next; }
export function faceSize(face: Face, d: Dimensions): [
    number,
    number
] { return face === 'left' || face === 'right' ? [d.depth, d.height] : face === 'top' || face === 'bottom' ? [d.width, d.depth] : [d.width, d.height]; }
export function templateConfig(c: Config, id: string): Config { const t = templates.find(t => t.id === id); if (!t)
    throw Error('Unknown packaging template.'); return { ...c, template: id, dimensions: { ...t.dimensions }, finish: t.material, material: { ...materials[t.material] }, camera: { ...c.camera, view: t.camera, zoom: 1, position: null, target: null } }; }
export const examples = [
    ['skincare', 'Still / daily care', '#e5e5d3', '#2f5148', 'Botanical skincare with quiet typography.', 'matte', 'daylight'], ['perfume', 'Nocturne / eau de parfum', '#26242b', '#e5cf96', 'A dark perfume presentation with warm detailing.', 'coated', 'dark'], ['soap', 'Meadow / oat soap', '#c7aa7e', '#314c35', 'Natural kraft stock for a simple soap identity.', 'kraft', 'warm'], ['electronics', 'Offset / audio', '#e9e9e9', '#2638b5', 'An electric blue identity for modern accessories.', 'satin', 'gray'], ['coffee', 'Origin / roast 04', '#3a2925', '#efd5ae', 'Warm coffee packaging with a contour motif.', 'kraft', 'warm'], ['tea', 'Field / loose leaf', '#dbe2b3', '#315b45', 'Soft greens for an everyday tea ritual.', 'textured', 'daylight'], ['chocolate', 'Cacao / dark 72', '#573349', '#f1d7ac', 'A shallow chocolate gift box.', 'satin', 'pastel'], ['jewelry', 'Arc / objects', '#e0d7c8', '#584b43', 'A compact rigid box with understated linework.', 'soft-touch', 'pedestal'], ['shipping', 'Parcel / goods', '#ba9464', '#332f29', 'Corrugated shipping presentation.', 'corrugated', 'white'], ['software', 'Orbit / studio', '#272943', '#c6bdff', 'A digital launch with geometric artwork.', 'glossy', 'gradient'], ['food', 'Daybreak / pantry', '#efb942', '#77352d', 'Bright pantry packaging with oversized forms.', 'matte', 'white'], ['cosmetic', 'Form / essentials', '#e6c7b7', '#763f36', 'A tall cosmetic carton with a clean hierarchy.', 'coated', 'pastel'],
] as const;
export function exampleConfig(index: number): Config { const e = examples[index]; if (!e)
    throw Error('Unknown example.'); const c = templateConfig(defaults(), e[0]); c.name = e[1]; c.finish = e[5]; c.material = { ...materials[e[5]], color: e[2] }; c.scene = { ...scenes[e[6]].settings }; c.export.background = c.scene.background; for (const face of faces)
    c.faces[face].color = e[2]; return c; }
export class History<T> {
    past: T[] = [];
    future: T[] = [];
    private key = '';
    private at = 0;
    push(current: T, key = '', now = Date.now()) { if (!key || key !== this.key || now - this.at > 600) {
        this.past.push(current);
        if (this.past.length > 40)
            this.past.shift();
    } this.key = key; this.at = now; this.future = []; }
    undo(current: T) { const v = this.past.pop(); if (v) {
        this.future.push(current);
        this.key = '';
    } return v; }
    redo(current: T) { const v = this.future.pop(); if (v) {
        this.past.push(current);
        this.key = '';
    } return v; }
    clear() { this.past = []; this.future = []; this.key = ''; }
}
