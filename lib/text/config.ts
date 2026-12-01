export const fontIds = ['helvetiker', 'helvetiker_bold', 'optimer', 'optimer_bold', 'gentilis', 'gentilis_bold', 'custom'] as const;
export const cameraViews = ['front', 'back', 'left', 'right', 'top', 'iso'] as const;
export type Config = {
    version: 2;
    text: string;
    font: typeof fontIds[number];
    size: number;
    depth: number;
    bevelEnabled: boolean;
    bevelSize: number;
    bevelThickness: number;
    bevelSegments: number;
    curveSegments: number;
    spacing: number;
    lineHeight: number;
    align: 'left' | 'center' | 'right';
    front: string;
    side: string;
    metalness: number;
    roughness: number;
    emissive: string;
    emissiveIntensity: number;
    background: string;
    transparent: boolean;
    environment: number;
    ambient: number;
    key: number;
    fill: number;
    rim: number;
    lighting: string;
    ground: boolean;
    grid: boolean;
    shadows: boolean;
    projection: 'perspective' | 'orthographic';
    view: typeof cameraViews[number];
    rotationX: number;
    rotationY: number;
    rotationZ: number;
    spin: boolean;
    quality: 'performance' | 'balanced' | 'high';
    printMode: boolean;
    targetWidth: number;
};
export const defaults: Config = { version: 2, text: 'ThreeMelo', font: 'helvetiker_bold', size: 30, depth: 7.5, bevelEnabled: true, bevelSize: .6, bevelThickness: .6, bevelSegments: 3, curveSegments: 8, spacing: 1.2, lineHeight: 1.45, align: 'center', front: '#c4b5fd', side: '#6d28d9', metalness: .45, roughness: .24, emissive: '#000000', emissiveIntensity: 0, background: '#121827', transparent: false, environment: 1.2, ambient: 1, key: 3, fill: 1.4, rim: 2, lighting: 'studio', ground: false, grid: false, shadows: false, projection: 'perspective', view: 'iso', rotationX: 0, rotationY: 0, rotationZ: 0, spin: false, quality: 'balanced', printMode: false, targetWidth: 150 };
export const ranges: Record<string, readonly [
    number,
    number,
    number
]> = { size: [8, 100, 1], depth: [.2, 60, .1], bevelSize: [0, 4, .05], bevelThickness: [0, 4, .05], bevelSegments: [1, 8, 1], curveSegments: [2, 24, 1], spacing: [-3, 15, .1], lineHeight: [.7, 3, .05], metalness: [0, 1, .01], roughness: [.05, 1, .01], emissiveIntensity: [0, 3, .05], environment: [0, 3, .1], ambient: [0, 4, .1], key: [0, 8, .1], fill: [0, 8, .1], rim: [0, 8, .1], rotationX: [-180, 180, 1], rotationY: [-180, 180, 1], rotationZ: [-180, 180, 1], targetWidth: [10, 500, 1] };
export const lightingIds = ['studio', 'cinematic', 'product', 'daylight', 'neon', 'dramatic', 'minimal', 'metallic'];
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function validateConfig(v: unknown): Config {
    if (!object(v) || Object.keys(v).length !== Object.keys(defaults).length || Object.keys(v).some(k => !Object.hasOwn(defaults, k)))
        throw Error('Use a complete supported version 2 design.');
    if (v.version !== 2)
        throw Error('Unsupported design version.');
    if (typeof v.text !== 'string')
        throw Error('Text must be a string.');
    const text = v.text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
    if (Array.from(text).length > 240 || text.split('\n').length > 12 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text))
        throw Error('Use at most 240 characters and 12 lines, without control characters.');
    for (const [key, [min, max]] of Object.entries(ranges)) {
        const value = v[key];
        if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
            throw Error(`${key} must be between ${min} and ${max}.`);
    }
    for (const key of ['bevelSegments', 'curveSegments'])
        if (!Number.isInteger(v[key]))
            throw Error(`${key} must be a whole number.`);
    for (const key of ['bevelEnabled', 'transparent', 'ground', 'grid', 'shadows', 'spin', 'printMode'])
        if (typeof v[key] !== 'boolean')
            throw Error(`Invalid ${key}.`);
    for (const key of ['front', 'side', 'background', 'emissive'])
        if (typeof v[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(v[key] as string))
            throw Error(`Use a six-digit hexadecimal ${key} color.`);
    const enums: Record<string, readonly string[]> = { font: fontIds, align: ['left', 'center', 'right'], lighting: lightingIds, projection: ['perspective', 'orthographic'], view: cameraViews, quality: ['performance', 'balanced', 'high'] };
    for (const [key, values] of Object.entries(enums))
        if (typeof v[key] !== 'string' || !values.includes(v[key] as string))
            throw Error(`Unsupported ${key}.`);
    const c = v as unknown as Config;
    if (c.bevelEnabled && (c.bevelSize > c.size * .04 + 1e-9 || c.bevelThickness > c.depth * .45 + 1e-9))
        throw Error('Bevel size must be at most 4% of font size, and bevel thickness at most 45% of extrusion. Reduce bevel or increase the dimensions.');
    if (c.printMode && c.spacing < 0)
        throw Error('Use nonnegative letter spacing in printing mode. Letters are separate solids, not a Boolean union.');
    return { ...c, text };
}
export const geometryKey = (c: Config) => JSON.stringify([c.text, c.font, c.size, c.depth, c.bevelEnabled, c.bevelSize, c.bevelThickness, c.bevelSegments, c.curveSegments, c.spacing, c.lineHeight, c.align, c.printMode, c.targetWidth]);
export function migrateLegacy(v: unknown): Config {
    if (!object(v) || !Object.hasOwn(v, 'text') || !Object.hasOwn(v, 'font'))
        throw Error('Not a supported legacy project.');
    const keys = ['text', 'font', 'size', 'depth', 'bevel', 'spacing', 'align', 'front', 'side', 'metalness', 'roughness', 'background', 'transparent', 'light', 'rotation', 'spin'];
    if (Object.keys(v).some(k => !keys.includes(k)))
        throw Error('Unknown legacy project fields.');
    const c = { ...defaults };
    for (const key of ['text', 'font', 'align', 'front', 'side', 'metalness', 'roughness', 'background', 'transparent', 'spin'] as const)
        if (Object.hasOwn(v, key))
            Object.assign(c, { [key]: v[key] });
    for (const [old, next, scale] of [['size', 'size', 30], ['depth', 'depth', 30], ['spacing', 'spacing', 30], ['light', 'key', 1], ['rotation', 'rotationY', 1]] as const)
        if (Object.hasOwn(v, old)) {
            if (typeof v[old] !== 'number')
                throw Error('Legacy dimensions must be numeric.');
            Object.assign(c, { [next]: v[old] * scale });
        }
    if (Object.hasOwn(v, 'bevel') && (typeof v.bevel !== 'number' || !Number.isFinite(v.bevel)))
        throw Error('Invalid legacy bevel.');
    const bevel = typeof v.bevel === 'number' ? v.bevel * 30 : defaults.bevelSize;
    c.bevelEnabled = bevel > 0;
    c.bevelSize = Math.min(bevel, c.size * .04);
    c.bevelThickness = Math.min(bevel, c.depth * .45);
    return validateConfig(c);
}
export type CameraState = {
    position: number[];
    target: number[];
    up: number[];
    zoom: number;
};
export function validateCamera(v: unknown): CameraState | null { if (v === null || v === undefined)
    return null; if (!object(v) || Object.keys(v).sort().join(',') !== 'position,target,up,zoom')
    throw Error('Invalid saved camera.'); for (const key of ['position', 'target', 'up'])
    if (!Array.isArray(v[key]) || v[key].length !== 3 || v[key].some((n: unknown) => typeof n !== 'number' || !Number.isFinite(n) || Math.abs(n) > 100000))
        throw Error('Invalid camera coordinates.'); if (typeof v.zoom !== 'number' || v.zoom < .01 || v.zoom > 100 || !Number.isFinite(v.zoom))
    throw Error('Invalid camera zoom.'); const p = v.position as number[], t = v.target as number[], u = v.up as number[], d = p.map((n, i) => n - t[i]); if (Math.hypot(...d) < 1e-6 || Math.hypot(...u) < 1e-6 || Math.hypot(d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]) < 1e-8)
    throw Error('Invalid camera orientation.'); return { position: [...v.position as number[]], target: [...v.target as number[]], up: [...v.up as number[]], zoom: v.zoom }; }
export type ImageOptions = {
    format: 'png' | 'jpg' | 'webp';
    width: number;
    height: number;
    transparent: boolean;
    quality: number;
    background: string;
    framing: 'fit' | 'current';
};
export function validateImageOptions(v: ImageOptions, maxTexture = 4096, memory = 8): ImageOptions { if (!['png', 'jpg', 'webp'].includes(v.format) || !Number.isInteger(v.width) || !Number.isInteger(v.height) || v.width < 64 || v.height < 64 || v.width > Math.min(8192, maxTexture) || v.height > Math.min(8192, maxTexture) || v.width * v.height > (memory <= 4 ? 8388608 : 16777216))
    throw Error('Image size exceeds the device export budget. Use a smaller preset within the GPU limits.'); if (typeof v.transparent !== 'boolean' || !Number.isFinite(v.quality) || v.quality < .1 || v.quality > 1 || !/^#[0-9a-f]{6}$/i.test(v.background) || !['fit', 'current'].includes(v.framing))
    throw Error('Invalid image export settings.'); return { ...v, transparent: v.format === 'jpg' ? false : v.transparent }; }
