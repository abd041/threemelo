import { defaults, faces, materials, templates, validDimensions, type Config } from './config.ts';
import { readAsset, type Assets } from './artwork.ts';
export type Project = {
    version: 1;
    id: string;
    updated: number;
    config: Config;
    assets: {
        id: string;
        blob: Blob;
    }[];
};
const MAX = 48 * 1024 * 1024;
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function number(v: unknown, min: number, max: number): v is number { return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max; }
export function validateConfig(value: unknown): Config {
    if (!object(value))
        throw Error('Project settings are missing.');
    // Construct from a known schema: unknown properties never reach the renderer.
    const base = defaults();
    function copy(schema: unknown, v: unknown, path: string): unknown { if (typeof schema === 'number') {
        if (!number(v, -100000, 100000))
            throw Error('Invalid number in ' + path);
        return v;
    } if (typeof schema === 'boolean') {
        if (typeof v !== 'boolean')
            throw Error('Invalid option in ' + path);
        return v;
    } if (typeof schema === 'string') {
        if (typeof v !== 'string' || v.length > 120)
            throw Error('Invalid text in ' + path);
        return v;
    } if (schema === null) {
        if (v === null)
            return null;
        if (path.endsWith('.asset') && typeof v === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(v))
            return v;
        if ((path.endsWith('.position') || path.endsWith('.target')) && Array.isArray(v) && v.length === 3 && v.every(n => number(n, -1000, 1000)))
            return [...v];
        throw Error('Invalid reference in ' + path);
    } if (!object(v))
        throw Error('Missing settings in ' + path); return Object.fromEntries(Object.entries(schema as object).map(([k, s]) => [k, copy(s, v[k], path + '.' + k)])); }
    const c = copy(base, value, 'project') as Config;
    const color = (v: string) => /^#[0-9a-f]{6}$/i.test(v), range = (v: number, a: number, b: number) => { if (!number(v, a, b))
        throw Error('A project value is outside its supported range.'); };
    if (!templates.some(t => t.id === c.template) || !Object.hasOwn(materials, c.finish) || !['mm', 'cm', 'in'].includes(c.unit) || !validDimensions(c.dimensions) || !['standard', 'high'].includes(c.quality))
        throw Error('Unsupported template, units or dimensions.');
    for (const f of faces) {
        const p = c.faces[f];
        if (!color(p.color) || !['contain', 'cover', 'stretch'].includes(p.fit))
            throw Error('Invalid artwork settings.');
        range(p.x, -100, 100);
        range(p.y, -100, 100);
        range(p.scale, .1, 4);
        range(p.rotation, -180, 180);
        range(p.opacity, 0, 1);
    }
    for (const [k, v] of Object.entries(c.material)) {
        if (k === 'color') {
            if (!color(String(v)))
                throw Error('Invalid material color.');
        }
        else
            range(Number(v), 0, 1);
    }
    if (!color(c.scene.background) || !color(c.scene.end) || !color(c.scene.lightColor) || !color(c.export.background))
        throw Error('Invalid scene color.');
    for (const k of ['key', 'fill', 'rim', 'ambient', 'intensity'] as const)
        range(c.scene[k], 0, 8);
    range(c.scene.softness, 0, 10);
    range(c.scene.shadowOpacity, 0, 1);
    range(c.scene.direction, -180, 180);
    range(c.camera.speed, -5, 5);
    range(c.camera.zoom, .25, 5);
    if (![...faces, 'perspective', 'isometric'].includes(c.camera.view) || !['png', 'jpeg', 'webp'].includes(c.export.format))
        throw Error('Unsupported camera or export format.');
    for (const v of [c.export.width, c.export.height]) {
        range(v, 128, 4096);
        if (!Number.isInteger(v))
            throw Error('Export dimensions must be whole pixels.');
    }
    range(c.export.padding, 0, 40);
    range(c.export.quality, .1, 1);
    return c;
}
export function snapshot(id: string, c: Config, assets: Assets): Project { const ids = new Set(faces.map(f => c.faces[f].asset).filter((v): v is string => !!v)); const a = [...ids].map(id => { const asset = assets.get(id); if (!asset)
    throw Error('Artwork is still loading. Try saving again.'); return { id, blob: asset.blob }; }); if (a.reduce((n, a) => n + a.blob.size, 0) > MAX)
    throw Error('Project exceeds 48 MB. Use smaller artwork.'); return { version: 1, id, updated: Date.now(), config: validateConfig(c), assets: a }; }
export async function restore(p: Project): Promise<{
    config: Config;
    assets: Assets;
}> { if (p.version !== 1)
    throw Error('This project version is not supported.'); const c = validateConfig(p.config), assets: Assets = new Map(); if (!Array.isArray(p.assets) || p.assets.length > 6 || p.assets.reduce((n, a) => n + (a.blob?.size || MAX + 1), 0) > MAX)
    throw Error('Invalid project artwork budget.'); try {
    for (const a of p.assets) {
        if (!/^[a-zA-Z0-9-]{1,80}$/.test(a.id) || assets.has(a.id) || !(a.blob instanceof Blob) || a.blob.type !== 'image/png')
            throw Error('Invalid project artwork.');
        const decoded = await readAsset(new File([a.blob], 'project-artwork.png', { type: 'image/png' }), a.id);
        const memory = [...assets.values()].reduce((bytes, asset) => bytes + asset.canvas.width * asset.canvas.height * 4, 0);
        if (memory + decoded.canvas.width * decoded.canvas.height * 4 > 160 * 1024 * 1024) {
            decoded.canvas.width = decoded.canvas.height = 1;
            throw Error('Project artwork exceeds the 160 MB decoded memory budget. Use smaller artwork.');
        }
        assets.set(a.id, decoded);
    }
    for (const f of faces)
        if (c.faces[f].asset && !assets.has(c.faces[f].asset!))
            throw Error('Project is missing required artwork.');
    return { config: c, assets };
}
catch (e) {
    for (const a of assets.values())
        a.canvas.width = a.canvas.height = 1;
    throw e;
} }
function database(): Promise<IDBDatabase> { return new Promise((resolve, reject) => { const r = indexedDB.open('threemelo-box-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('projects', { keyPath: 'id' }); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(Error('Local storage is unavailable. Download a portable project instead.')); r.onblocked = () => reject(Error('Close other ThreeMelo tabs and retry.')); }); }
async function transaction<T>(mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> { const db = await database(); return new Promise((resolve, reject) => { const t = db.transaction('projects', mode), r = action(t.objectStore('projects')); t.oncomplete = () => { db.close(); resolve(r.result); }; t.onerror = t.onabort = () => { db.close(); reject(Error('Browser storage could not complete the request. Download a portable backup.')); }; }); }
export const saveProject = (p: Project) => transaction('readwrite', s => s.put(p));
export const getProject = (id: string) => transaction<Project | undefined>('readonly', s => s.get(id));
export async function listProjects() { const db = await database(); return new Promise<{
    id: string;
    name: string;
    updated: number;
}[]>((resolve, reject) => { const summaries: {
    id: string;
    name: string;
    updated: number;
}[] = [], t = db.transaction('projects', 'readonly'), r = t.objectStore('projects').openCursor(); r.onsuccess = () => { const cursor = r.result; if (cursor) {
    const p = cursor.value as Project;
    summaries.push({ id: p.id, name: p.config.name, updated: p.updated });
    cursor.continue();
} }; t.oncomplete = () => { db.close(); resolve(summaries.sort((a, b) => b.updated - a.updated)); }; t.onerror = () => { db.close(); reject(Error('Could not read local projects. Please try again.')); }; }); }
export const deleteProject = (id: string) => transaction('readwrite', s => s.delete(id));
export const clearProjects = () => transaction('readwrite', s => s.clear());
const dataURL = (b: Blob): Promise<string> => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(Error('Could not read project artwork.')); r.readAsDataURL(b); });
export async function portable(p: Project) { const assets = []; for (const a of p.assets)
    assets.push({ id: a.id, data: await dataURL(a.blob) }); return new Blob([JSON.stringify({ ...p, assets })], { type: 'application/json' }); }
export async function importProject(file: File) { if (file.size > MAX * 1.4)
    throw Error('Portable project exceeds 67 MB.'); let p: unknown; try {
    p = JSON.parse(await file.text());
}
catch {
    throw Error('This is not a valid ThreeMelo project file.');
} if (!object(p) || p.version !== 1)
    throw Error('Unsupported project version. Expected version 1.'); const c = validateConfig(p.config); if (!Array.isArray(p.assets) || p.assets.length > 6)
    throw Error('Project can contain at most six artwork assets.'); let bytes = 0; const assets = p.assets.map(a => { if (!object(a) || typeof a.id !== 'string' || typeof a.data !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/]*={0,2}$/.test(a.data))
    throw Error('Project artwork must be embedded PNG.'); const raw = atob(a.data.split(',')[1]); bytes += raw.length; if (bytes > MAX)
    throw Error('Project artwork exceeds 48 MB.'); return { id: a.id, blob: new Blob([Uint8Array.from(raw, ch => ch.charCodeAt(0))], { type: 'image/png' }) }; }); return restore({ version: 1, id: crypto.randomUUID(), updated: Date.now(), config: c, assets }); }
