import { validateConfig, migrateLegacy, validateCamera, type Config, type CameraState } from './config.ts';
export type Typeface = {
    familyName: string;
    resolution: number;
    boundingBox: {
        xMin: number;
        xMax: number;
        yMin: number;
        yMax: number;
    };
    underlineThickness: number;
    glyphs: Record<string, {
        ha: number;
        o: string;
    }>;
};
export type Project = {
    version: 2;
    config: Config;
    customFont: Typeface | null;
    camera: CameraState | null;
};
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function validateTypeface(value: unknown): Typeface {
    if (!object(value) || !object(value.glyphs) || typeof value.resolution !== 'number' || !Number.isFinite(value.resolution) || value.resolution <= 0 || value.resolution > 100000)
        throw Error('Invalid typeface data.');
    const entries = Object.entries(value.glyphs);
    if (!entries.length || entries.length > 4096)
        throw Error('Use a font with 1–4,096 mapped glyphs.');
    const glyphs: Typeface['glyphs'] = Object.create(null);
    let tokens = 0;
    for (const [char, v] of entries) {
        if (Array.from(char).length !== 1 || !object(v) || typeof v.ha !== 'number' || !Number.isFinite(v.ha) || v.ha < 0 || v.ha > 1000000 || typeof v.o !== 'string' || v.o.length > 200000)
            throw Error('Unsupported glyph metrics or outline.');
        const parts = v.o.trim().split(/\s+/).filter(Boolean);
        tokens += parts.length;
        if (tokens > 1500000)
            throw Error('Font outline data exceeds the memory budget.');
        for (let i = 0; i < parts.length;) {
            const command = parts[i++], count = ({ m: 2, l: 2, q: 4, b: 6, z: 0 } as Record<string, number>)[command];
            if (typeof count !== 'number' || i + count > parts.length)
                throw Error('Unsupported font outline command.');
            for (let n = 0; n < count; n++) {
                const number = Number(parts[i++]);
                if (!Number.isFinite(number) || Math.abs(number) > 1000000)
                    throw Error('Invalid font outline coordinates.');
            }
        }
        glyphs[char] = { ha: v.ha, o: v.o };
    }
    const box = object(value.boundingBox) ? value.boundingBox : { xMin: 0, xMax: value.resolution, yMin: 0, yMax: value.resolution };
    const boundingBox = { xMin: Number(box.xMin), xMax: Number(box.xMax), yMin: Number(box.yMin), yMax: Number(box.yMax) };
    if (Object.values(boundingBox).some(n => !Number.isFinite(n) || Math.abs(n) > 1000000) || boundingBox.xMax < boundingBox.xMin || boundingBox.yMax <= boundingBox.yMin)
        throw Error('Invalid typeface bounds.');
    return { familyName: typeof value.familyName === 'string' ? value.familyName.replace(/[\u0000-\u001F<>]/g, '').slice(0, 80) : 'Local font', resolution: value.resolution, boundingBox, underlineThickness: typeof value.underlineThickness === 'number' && Number.isFinite(value.underlineThickness) ? Math.max(0, Math.min(10000, value.underlineThickness)) : 0, glyphs };
}
export function project(config: Config, customFont: Typeface | null = null, camera: CameraState | null = null): Project { const c = validateConfig(config); if (c.font === 'custom' && !customFont)
    throw Error('Load the local font required by this project.'); return { version: 2, config: c, customFont: customFont ? validateTypeface(customFont) : null, camera: validateCamera(camera) }; }
export function parseProject(text: string): {
    project: Project;
    migrated: boolean;
} { if (new TextEncoder().encode(text).length > 4000000)
    throw Error('Project exceeds the 4 MB limit.'); let v: unknown; try {
    v = JSON.parse(text);
}
catch {
    throw Error('Project is not valid JSON.');
} if (!object(v))
    throw Error('Invalid project object.'); if (!Object.hasOwn(v, 'version'))
    return { project: project(migrateLegacy(v)), migrated: true }; if (v.version !== 2 || Object.keys(v).sort().join(',') !== 'camera,config,customFont,version')
    throw Error('Use a supported version 2 project.'); return { project: project(validateConfig(v.config), v.customFont === null ? null : validateTypeface(v.customFont), validateCamera(v.camera)), migrated: false }; }
export function serializeProject(value: Project) { const text = JSON.stringify(project(value.config, value.customFont, value.camera), null, 2); if (text.length > 4000000)
    throw Error('Project exceeds the 4 MB limit. Use a smaller local font.'); return text; }
export function inspectFont(bytes: Uint8Array) { if (bytes.length < 12 || bytes.length > 2000000)
    throw Error('Choose a static TTF or OTF font no larger than 2 MB.'); const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tag = String.fromCharCode(...bytes.slice(0, 4)); if (view.getUint32(0) !== 0x00010000 && tag !== 'OTTO')
    throw Error('Only standalone TrueType or OpenType fonts are supported. WOFF, collections and variable fonts are not supported.'); const count = view.getUint16(4); if (count < 1 || count > 64 || 12 + count * 16 > bytes.length)
    throw Error('Invalid font table directory.'); let glyphs = 0; for (let i = 0; i < count; i++) {
    const at = 12 + i * 16, name = String.fromCharCode(...bytes.slice(at, at + 4)), offset = view.getUint32(at + 8), length = view.getUint32(at + 12);
    if (offset > bytes.length || length > bytes.length - offset)
        throw Error('Truncated font table.');
    if (name === 'fvar')
        throw Error('Variable fonts are not supported. Use a static font file.');
    if (name === 'maxp' && length >= 6)
        glyphs = view.getUint16(offset + 4);
} if (!glyphs || glyphs > 4096)
    throw Error('Use a font with no more than 4,096 glyphs.'); return { format: tag === 'OTTO' ? 'otf' : 'ttf', glyphs }; }
