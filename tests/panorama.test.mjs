import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {DEFAULT_CAMERA, PROJECTIONS, imageHeader, validateDimensions, textureSize, readGPano, readOrientation, exportSize, sanitizeCamera, suitability} from '../lib/panorama/model.ts';
import {readFileSync} from 'node:fs';
import {faqs} from '../lib/panorama/content.mjs';
import {sitemapEntries} from '../lib/seo.mjs';

test('signatures and dimensions are decoded for JPEG, PNG and all common WebP encodings', async () => {
  for (const format of ['jpeg', 'png', 'webp']) {
    const bytes = await sharp({create: {width: 800, height: 400, channels: 3, background: '#224466'}})[format]().toBuffer();
    assert.deepEqual(imageHeader(bytes), {format: {jpeg: 'JPEG', png: 'PNG', webp: 'WebP'}[format], width: 800, height: 400});
  }
  for (const options of [{lossless: true}, {lossless: false}]) {
    const bytes = await sharp({create: {width: 800, height: 400, channels: 4, background: '#22446688'}}).webp(options).toBuffer();
    assert.equal(imageHeader(bytes).height, 400);
  }
});
test('malformed/truncated/renamed formats are rejected without decoding', () => {
  for (const bytes of [new Uint8Array(), Buffer.from('GIF89a'), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), new Uint8Array([255,216,255,192,0,1])]) assert.throws(() => imageHeader(bytes), /readable/);
});
test('EXIF orientation is bounded and read without following other metadata directories', async () => {
  for (let orientation=1;orientation<=8;orientation++) {const bytes=await sharp({create:{width:800,height:400,channels:3,background:'#335577'}}).withMetadata({orientation}).jpeg().toBuffer();assert.equal(readOrientation(bytes),orientation);assert.equal(imageHeader(bytes).width,800);}
  for (const bytes of [new Uint8Array(),Buffer.from('not a jpeg'),new Uint8Array([255,216,255,225,255,255])])assert.equal(readOrientation(bytes),1);
});
test('input dimensions preserve the 64MP ceiling and reject invalid numbers', () => {
  validateDimensions(8192, 4096); validateDimensions(8000,8000);
  for (const dims of [[10000,10000], [NaN,10], [0,10], [100,Infinity], [2.5,10]]) assert.throws(() => validateDimensions(...dims));
});
test('GPU downscaling respects both axes, device edge and pixel budget', () => {
  assert.deepEqual(textureSize(8192,4096,4096),[4096,2048]);
  assert.deepEqual(textureSize(2048,1024,8192),[2048,1024]);
  for (const [w,h] of [[8000,8000],[16000,1000],[1000,16000],[8192,4096]]) {const [x,y]=textureSize(w,h,4096,4000000);assert.ok(x<=4096&&y<=4096&&x*y<=4000000);assert.ok(Math.abs(x/y-w/h)<.02);}
});
test('camera state is finite, wrapping and clamped for each projection', () => {
  for (const mode of Object.keys(PROJECTIONS)) {const state=sanitizeCamera({...DEFAULT_CAMERA,mode,fov:Infinity,yaw:-1080,pitch:150,speed:-200});assert.equal(state.yaw,0);assert.equal(state.pitch,90);assert.equal(state.speed,-30);assert.ok(state.fov>=PROJECTIONS[mode].min&&state.fov<=PROJECTIONS[mode].max);}
  assert.equal(sanitizeCamera({...DEFAULT_CAMERA,mode:'invalid'}).mode,'perspective');
});
const gpano = 'GPano:FullPanoWidthPixels="4000" GPano:FullPanoHeightPixels="2000" GPano:CroppedAreaImageWidthPixels="2000" GPano:CroppedAreaImageHeightPixels="1000" GPano:CroppedAreaLeftPixels="1000" GPano:CroppedAreaTopPixels="500" GPano:InitialViewHeadingDegrees="45" <GPano:InitialViewPitchDegrees>12</GPano:InitialViewPitchDegrees> GPSLatitude="51.1"';
test('GPano attribute and element data is allowlisted, bounded and validated', () => {
  const data=readGPano(Buffer.from(gpano));assert.equal(data.heading,45);assert.equal(data.pitch,12);assert.equal(data.fullWidth,4000);assert.equal(Object.keys(data).length,8);assert.equal(data.GPSLatitude,undefined);
  assert.equal(readGPano(Buffer.from(gpano.replace('LeftPixels="1000"','LeftPixels="3500"'))),null);
  assert.equal(readGPano(Buffer.from(gpano.replace('WidthPixels="4000"','WidthPixels="NaN"'))),null);
  assert.equal(readGPano(Buffer.from('no metadata')),null);
});
test('ratio diagnostics accept safe nonstandard images and explain crops', () => {
  assert.match(suitability(2048,1024,null),/Ideal/);assert.match(suitability(1024,1024,null),/Non-standard/);assert.match(suitability(4096,1024,null),/cropped/);assert.match(suitability(2000,1000,readGPano(Buffer.from(gpano))),/GPano/);
});
test('export bounds reject NaN, fractions, oversized and undersized allocations', () => {
  assert.deepEqual(exportSize(3840,2160,4096),{width:3840,height:2160});
  for (const size of [[4096,4096],[8000,1000],[63,100],[1280.5,720],[NaN,100],[100,Infinity]]) assert.throws(()=>exportSize(...size,4096));
  assert.throws(()=>exportSize(3840,2160,2048));
});
test('three local licensed samples are spherical, with lightweight previews', async () => {
  const assets=JSON.parse(readFileSync('public/panoramas/sources.json','utf8'));assert.equal(assets.length,3);
  for (const asset of assets) {assert.equal(asset.license,'CC0-1.0');const full=await sharp(`public/panoramas/${asset.id}.jpg`).metadata();assert.equal(full.width,2048);assert.equal(full.height,1024);const thumb=readFileSync(`public/panoramas/${asset.id}-thumb.webp`);assert.ok(thumb.length<30000);}
});
test('canonical route remains indexable and all 15 FAQs are server-rendered', () => {
  assert.ok(sitemapEntries().some(x=>x.url==='https://threemelo.com/360-image-viewer/'));assert.equal(faqs.length,15);
  const page=readFileSync('app/360-image-viewer/page.jsx','utf8');assert.ok(!page.includes("'use client'"));assert.match(page,/faqs\.map/);assert.ok(!page.includes('aggregateRating'));
});
