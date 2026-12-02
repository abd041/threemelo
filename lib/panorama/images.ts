import {imageHeader, MAX_BYTES, readGPano, readOrientation, textureSize, PanoramaError, type ImageInfo} from './model';
export async function prepareImage(file: File, edge: number, pixels: number): Promise<{bitmap: ImageBitmap; info: ImageInfo}> {
  if (file.size === 0 || file.size > MAX_BYTES) throw new PanoramaError('Choose a non-empty image up to 50 MB. Compress or resize larger images before opening them.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const header = imageHeader(bytes), orientation = readOrientation(bytes), format = header.format;
  const [width, height] = orientation >= 5 ? [header.height, header.width] : [header.width, header.height];
  let metadata = readGPano(bytes);
  if (metadata && Math.abs(metadata.cropWidth / metadata.cropHeight - width / height) > .02) metadata = null;
  const [renderedWidth, renderedHeight] = textureSize(width, height, edge, pixels);
  let bitmap: ImageBitmap;
  try {bitmap = await createImageBitmap(file, {imageOrientation: 'flipY', resizeWidth: renderedWidth, resizeHeight: renderedHeight, resizeQuality: 'high'});}
  catch {throw new PanoramaError('The browser could not decode this image. It may be corrupted or use an unsupported encoding. Re-export it as JPEG, PNG or WebP and try again.');}
  return {bitmap, info: {name: file.name, bytes: file.size, format, width, height, renderedWidth: bitmap.width, renderedHeight: bitmap.height, orientation, metadata}};
}
// Preserve the original illustrated demo, explicitly distinguished from photo samples.
export async function illustratedSample(): Promise<File> {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d'); if (!g) throw new PanoramaError('The illustrated sample could not be prepared. Try one of the photo samples.');
  const sky = g.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0, '#153557'); sky.addColorStop(.5, '#e1b897'); sky.addColorStop(1, '#26394a');
  g.fillStyle = sky; g.fillRect(0, 0, 2048, 1024);
  for (let j = 0; j < 3; j++) {g.fillStyle = ['#617b85', '#415c65', '#293e49'][j]; g.beginPath(); g.moveTo(0, 1024); for (let x = 0; x <= 2048; x += 8) g.lineTo(x, 510 + j * 55 + 45 * Math.sin(x / 2048 * Math.PI * 2 * (3 + j)) + 25 * Math.cos(x / 2048 * Math.PI * 2 * 7)); g.lineTo(2048, 1024); g.fill();}
  g.fillStyle = '#eee4d2'; g.font = 'bold 34px system-ui'; g.textAlign = 'center';
  for (let i = 0; i < 4; i++) g.fillText(['NORTH', 'EAST', 'SOUTH', 'WEST'][i], 256 + i * 512, 490);
  const blob = await new Promise<Blob>((resolve, reject) => c.toBlob(b => b ? resolve(b) : reject(new PanoramaError('Could not prepare the demo. Try a photo sample.')), 'image/png'));
  return new File([blob], 'Illustrated mountain demo.png', {type: 'image/png'});
}
