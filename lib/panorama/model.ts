export type Projection = 'perspective' | 'fisheye' | 'planet';
export type CameraState = {yaw: number; pitch: number; fov: number; mode: Projection; auto: boolean; speed: number};
export type PanoramaMetadata = {fullWidth: number; fullHeight: number; cropWidth: number; cropHeight: number; left: number; top: number; heading: number; pitch: number};
export type ImageInfo = {name: string; format: string; bytes: number; width: number; height: number; renderedWidth: number; renderedHeight: number; orientation: number; metadata: PanoramaMetadata | null};
export class PanoramaError extends Error {}
export const DEFAULT_CAMERA: CameraState = {yaw: 0, pitch: 0, fov: 75, mode: 'perspective', auto: false, speed: 6};
export const MAX_BYTES = 50 * 1024 * 1024;
export const PROJECTIONS = {
  perspective: {name: 'Perspective', description: 'A natural window into the scene. Best for inspecting rooms and photographs.', min: 25, max: 120, initial: 75},
  fisheye: {name: 'Fisheye', description: 'An equidistant wide-angle view. Straight lines curve toward the edges.', min: 40, max: 220, initial: 180},
  planet: {name: 'Little planet', description: 'A stereographic view looking toward the ground. Use pitch to adjust the horizon.', min: 40, max: 160, initial: 120},
} as const;
export function clamp(value: number, min: number, max: number, fallback = min) {return Math.max(min, Math.min(max, Number.isFinite(value) ? value : fallback));}
export function sanitizeCamera(value: CameraState): CameraState {
  const mode = Object.hasOwn(PROJECTIONS, value.mode) ? value.mode : 'perspective';
  return {mode, yaw: ((clamp(value.yaw, -1e6, 1e6, 0) + 180) % 360 + 360) % 360 - 180, pitch: clamp(value.pitch, -90, 90, 0), fov: clamp(value.fov, PROJECTIONS[mode].min, PROJECTIONS[mode].max, PROJECTIONS[mode].initial), auto: value.auto === true, speed: clamp(value.speed, -30, 30, 6)};
}
export function validateDimensions(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 1 || width * height > 64000000) throw new PanoramaError('This image exceeds the 64 megapixel limit or has invalid dimensions. Resize it in an image editor and try again.');
}
export function textureSize(width: number, height: number, edge: number, pixels = 16000000): [number, number] {
  validateDimensions(width, height);
  const scale = Math.min(1, edge / width, edge / height, Math.sqrt(pixels / (width * height)));
  return [Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale))];
}
export function suitability(width: number, height: number, metadata: PanoramaMetadata | null) {
  if (metadata && (metadata.fullWidth !== metadata.cropWidth || metadata.fullHeight !== metadata.cropHeight)) return 'Cropped panorama: GPano places the available image within the full sphere. Uncaptured areas stay blank.';
  if (Math.abs(width / height - 2) <= .02) return 'Ideal 2:1 equirectangular panorama.';
  return `${width / height > 2 ? 'Potentially cropped panorama' : 'Non-standard aspect ratio'}: spherical views may look distorted. You can still explore this image.`;
}
// Inspect signatures and encoded dimensions before decoding, including JPEG SOF and WebP variants.
export function imageHeader(bytes: Uint8Array): {format: string; width: number; height: number} {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (offset: number, length: number) => String.fromCharCode(...bytes.slice(offset, offset + length));
  let size: [number, number] | null = null, format = '';
  if (bytes.length >= 33 && v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && ascii(12, 4) === 'IHDR') {size = [v.getUint32(16), v.getUint32(20)]; format = 'PNG';}
  if (bytes.length >= 30 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const kind = ascii(12, 4), u24 = (at: number) => bytes[at] + (bytes[at + 1] << 8) + (bytes[at + 2] << 16);
    if (kind === 'VP8X') size = [u24(24) + 1, u24(27) + 1];
    if (kind === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 1 && bytes[25] === 0x2a) size = [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
    if (kind === 'VP8L' && bytes[20] === 0x2f) size = [1 + ((bytes[22] & 0x3f) << 8 | bytes[21]), 1 + ((bytes[24] & 15) << 10 | bytes[23] << 2 | bytes[22] >> 6)];
    format = 'WebP';
  }
  if (bytes.length > 4 && bytes[0] === 255 && bytes[1] === 216) {
    format = 'JPEG'; let at = 2;
    while (at + 4 < bytes.length) {
      if (bytes[at++] !== 255) break;
      while (bytes[at] === 255) at++;
      const marker = bytes[at++];
      if (marker === 0xda || marker === 0xd9 || at + 2 > bytes.length) break;
      const length = v.getUint16(at);
      if (length < 2 || at + length > bytes.length) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && length >= 7) {size = [v.getUint16(at + 5), v.getUint16(at + 3)]; break;}
      at += length;
    }
  }
  if (!size) throw new PanoramaError('The file is not a readable JPEG, PNG or WebP image. Export a stitched panorama in one of these formats and try again.');
  validateDimensions(...size);
  return {format, width: size[0], height: size[1]};
}
// Read only the JPEG IFD0 orientation tag. Do not follow the GPS or other EXIF IFDs.
export function readOrientation(bytes: Uint8Array): number {
  if (bytes[0] !== 255 || bytes[1] !== 216) return 1;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 2;
  while (at + 4 < bytes.length) {
    if (bytes[at++] !== 255) break;
    while (bytes[at] === 255) at++;
    const marker = bytes[at++];
    if (marker === 0xda || marker === 0xd9 || at + 2 > bytes.length) break;
    const length = view.getUint16(at), end = at + length;
    if (length < 2 || end > bytes.length) break;
    if (marker === 0xe1 && length >= 16 && view.getUint32(at + 2) === 0x45786966 && view.getUint16(at + 6) === 0) {
      const start = at + 8, order = view.getUint16(start), little = order === 0x4949;
      if (order !== 0x4949 && order !== 0x4d4d) return 1;
      if (view.getUint16(start + 2, little) !== 42) return 1;
      const ifd = start + view.getUint32(start + 4, little);
      if (ifd < start + 8 || ifd + 2 > end) return 1;
      const count = view.getUint16(ifd, little);
      for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12; if (entry + 12 > end) break;
        if (view.getUint16(entry, little) === 0x112 && view.getUint16(entry + 2, little) === 3 && view.getUint32(entry + 4, little) === 1) {
          const value = view.getUint16(entry + 8, little); return value >= 1 && value <= 8 ? value : 1;
        }
      }
    }
    at = end;
  }
  return 1;
}
// Allowlist only panorama geometry. Never parse, retain, or log GPS/location metadata.
export function readGPano(bytes: Uint8Array): PanoramaMetadata | null {
  const text = new TextDecoder().decode(bytes.subarray(0, 1024 * 1024));
  const read = (key: string, fallback = NaN) => {
    const match = text.match(new RegExp(`GPano:${key}(?:\\s*=\\s*["']([^"']+)["']|>([^<]+)<)`));
    const number = match ? Number(match[1] ?? match[2]) : fallback;
    return Number.isFinite(number) ? number : fallback;
  };
  const fullWidth = read('FullPanoWidthPixels'), fullHeight = read('FullPanoHeightPixels'), cropWidth = read('CroppedAreaImageWidthPixels'), cropHeight = read('CroppedAreaImageHeightPixels'), left = read('CroppedAreaLeftPixels'), top = read('CroppedAreaTopPixels');
  if (![fullWidth, fullHeight, cropWidth, cropHeight, left, top].every(Number.isInteger) || fullWidth < 2 || fullHeight < 1 || fullWidth > 1000000 || fullHeight > 500000 || Math.abs(fullWidth / fullHeight - 2) > .02 || cropWidth < 1 || cropHeight < 1 || left < 0 || top < 0 || left + cropWidth > fullWidth || top + cropHeight > fullHeight) return null;
  return {fullWidth, fullHeight, cropWidth, cropHeight, left, top, heading: clamp(read('InitialViewHeadingDegrees', 0), -360, 360, 0), pitch: clamp(read('InitialViewPitchDegrees', 0), -90, 90, 0)};
}
export function exportSize(width: number, height: number, limit: number) {
  if (![width, height].every(Number.isInteger) || width < 64 || height < 64 || width > limit || height > limit || width * height > 16000000) throw new PanoramaError(`Choose export dimensions from 64 to ${limit} pixels, totaling at most 16 megapixels.`);
  return {width, height};
}
