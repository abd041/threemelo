import { loadArtwork, canvas, type Artwork } from '../book/artwork.ts';
import { examples, exampleConfig, faceSize, type Face, type Config, type Placement } from './config.ts';
export { canvas };
export type Asset = Artwork & {
    id: string;
    blob: Blob;
};
export type Assets = Map<string, Asset>;
export async function canvasBlob(c: HTMLCanvasElement): Promise<Blob> { return new Promise((resolve, reject) => c.toBlob(b => b ? resolve(b) : reject(Error('Artwork encoding failed. Try a smaller image.')), 'image/png')); }
export async function readAsset(file: File, id = crypto.randomUUID()): Promise<Asset> { const art = await loadArtwork(file, 3072); return { ...art, id, blob: await canvasBlob(art.canvas) }; }
export function drawPlacement(x: CanvasRenderingContext2D, source: CanvasImageSource & {
    width: number;
    height: number;
}, w: number, h: number, p: Placement) {
    const fit = (p.fit === 'cover' ? Math.max : Math.min)(w / source.width, h / source.height), dw = (p.fit === 'stretch' ? w : source.width * fit) * p.scale, dh = (p.fit === 'stretch' ? h : source.height * fit) * p.scale;
    x.save();
    x.beginPath();
    x.rect(0, 0, w, h);
    x.clip();
    x.translate(w * (.5 + p.x / 100), h * (.5 + p.y / 100));
    x.rotate(p.rotation * Math.PI / 180);
    x.scale(p.flipX ? -1 : 1, p.flipY ? -1 : 1);
    x.globalAlpha = p.opacity;
    x.drawImage(source, -dw / 2, -dh / 2, dw, dh);
    x.restore();
}
export function paintFace(c: Config, face: Face, assets: Assets, edge = 1024) { const [w, h] = faceSize(face, c.dimensions), scale = edge / Math.max(w, h), out = canvas(w * scale, h * scale), x = out.getContext('2d')!, p = c.faces[face]; x.fillStyle = p.color; x.fillRect(0, 0, out.width, out.height); const art = p.asset ? assets.get(p.asset) : null; if (art)
    drawPlacement(x, art.canvas, out.width, out.height, p); return out; }
export async function sampleAsset(index: number, face: Face = 'front'): Promise<Asset> {
    const e = examples[index], [fw, fh] = faceSize(face, exampleConfig(index).dimensions), ratio = 1080 / Math.max(fw, fh), c = canvas(fw * ratio, fh * ratio), x = c.getContext('2d')!, w = c.width, h = c.height, pad = w * .1;
    x.fillStyle = e[2];
    x.fillRect(0, 0, w, h);
    x.fillStyle = e[3];
    x.strokeStyle = e[3];
    x.textBaseline = 'middle';
    const [name, subtitle] = e[1].split(' / ');
    x.font = `${w * .035}px sans-serif`;
    x.fillText('COLLECTION ' + String(index + 1).padStart(2, '0') + '  /  ORIGINAL', pad, h * .075, w * .8);
    x.font = `${w * .2}px Georgia`;
    x.fillText(face === 'back' ? 'Everyday.' : name, pad, h * .22, w * .8);
    x.font = `${w * .043}px sans-serif`;
    x.fillText(subtitle.toUpperCase(), pad, h * .31, w * .8);
    x.save();
    x.beginPath();
    x.rect(pad, h * .39, w * .8, h * .39);
    x.clip();
    for (let i = 0; i < 15; i++) {
        x.beginPath();
        if (index % 3 === 0)
            x.ellipse(w * .51 + Math.sin(i * .3) * w * .09, h * .57, w * (.1 + i * .024), h * (.08 + i * .006), -.4, 0, Math.PI * 2);
        else if (index % 3 === 1) {
            x.moveTo(0, h * (.42 + i * .025));
            x.bezierCurveTo(w * .4, h * (.2 + i * .024), w * .6, h * (.82 - i * .007), w, h * (.5 + i * .025));
        }
        else
            x.rect(w * (.17 + i * .015), h * (.4 + i * .01), w * (.66 - i * .03), h * (.36 - i * .02));
        x.lineWidth = i % 4 === 0 ? w * .006 : w * .0025;
        x.stroke();
    }
    x.restore();
    x.fillRect(pad, h * .85, w * .8, w * .002);
    x.font = `${w * .032}px sans-serif`;
    x.fillText(face === 'back' ? 'A THOUGHTFUL PACKAGING STUDY' : 'MADE FOR THE EVERYDAY', pad, h * .895, w * .8);
    x.fillText('THREEMELO  /  STUDIO', pad, h * .94, w * .8);
    const thumb = canvas(w * 150 / Math.max(w, h), h * 150 / Math.max(w, h));
    thumb.getContext('2d')!.drawImage(c, 0, 0, thumb.width, thumb.height);
    return { id: `sample-${index}-${face}`, canvas: c, width: w, height: h, name: e[1], thumbnail: thumb.toDataURL(), blob: await canvasBlob(c) };
}
