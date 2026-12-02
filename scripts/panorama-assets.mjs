// Build-time only. Browser users never contact Poly Haven.
import fs from 'node:fs/promises';
import sharp from 'sharp';
const directory = 'public/panoramas';
await fs.mkdir(directory, {recursive: true});
const assets = [];
for (const id of ['kloofendal_48d_partly_cloudy', 'entrance_hall', 'modern_buildings_2']) {
  const response = await fetch(`https://api.polyhaven.com/files/${id}`);
  if (!response.ok) throw Error(`Manifest failed: ${id}`);
  const {tonemapped} = await response.json();
  const source = await fetch(tonemapped.url);
  if (!source.ok) throw Error(`Download failed: ${id}`);
  const bytes = Buffer.from(await source.arrayBuffer());
  const metadata = await sharp(bytes).metadata();
  if (metadata.width !== metadata.height * 2) throw Error(`Not spherical: ${id}`);
  await sharp(bytes).resize({width: 2048}).jpeg({quality: 84, mozjpeg: true}).toFile(`${directory}/${id}.jpg`);
  await sharp(bytes).resize({width: 320}).webp({quality: 72}).toFile(`${directory}/${id}-thumb.webp`);
  assets.push({id, page: `https://polyhaven.com/a/${id}`, source: tonemapped.url, license: 'CC0-1.0', licenseUrl: 'https://polyhaven.com/license', original: [metadata.width, metadata.height], output: [2048, 1024]});
}
await fs.writeFile(`${directory}/sources.json`, JSON.stringify(assets, null, 2) + '\n');
console.log('Prepared three 2048 × 1024 spherical samples and thumbnails.');
