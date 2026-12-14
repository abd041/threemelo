import {parse} from 'opentype.js/dist/opentype.mjs';
import type {Font} from 'opentype.js';
import {ShapePath} from 'three';
import manifest from './font-manifest.json' with {type:'json'};
import type {Line} from './config.ts';
export const fonts=manifest;
const cache=new Map<string,Font>();
export function parseFont(buffer:ArrayBuffer){if(buffer.byteLength>2000000||buffer.byteLength<100)throw Error('Choose a valid TTF or OTF smaller than 2 MB.');const font=parse(buffer);if(!font.unitsPerEm||font.numGlyphs>50000)throw Error('Unsupported or overly complex font.');return font;}
export async function loadFont(id:string,custom:Record<string,string>,read?:(file:string)=>Promise<ArrayBuffer>){
 const data=custom[id],key=data?`${id}:${data}`:id;if(cache.has(key))return cache.get(key)!;
 let bytes:ArrayBuffer;if(data){const raw=atob(data);bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;}else{const item=fonts.find(f=>f.id===id);if(!item)throw Error('Unknown font. Choose a font from the library.');if(read)bytes=await read(item.file);else{const response=await fetch(item.file);if(!response.ok)throw Error('Font download failed. Try again.');bytes=await response.arrayBuffer();}}
 const font=parseFont(bytes);cache.set(key,font);while(cache.size>6)cache.delete(cache.keys().next().value!);return font;
}
export function textRings(line:Line,font:Font):[number,number][][]{
 if(/[\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Hebrew}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Thai}\p{Mark}]/u.test(line.text))throw Error('Complex-script shaping is not supported. Upload pre-shaped text as SVG outlines.');
 const missing=[...new Set([...line.text].filter(c=>!font.charToGlyphIndex(c)))];if(missing.length)throw Error(`Unsupported glyphs: ${missing.join(' ')}. Choose another font.`);
 const rings:[number,number][][]=[];let advance=0,previous;let count=0;
 for(const glyph of font.stringToGlyphs(line.text)){
  if(previous)advance+=font.getKerningValue(previous,glyph)*line.size/font.unitsPerEm;
  const path=glyph.getPath(advance,0,line.size),shape=new ShapePath();count+=path.commands.length;if(count>16000)throw Error('Text outlines are too complex. Shorten the text.');
  for(const c of path.commands){if(c.type==='M')shape.moveTo(c.x,-c.y);else if(c.type==='L')shape.lineTo(c.x,-c.y);else if(c.type==='C')shape.bezierCurveTo(c.x1,-c.y1,c.x2,-c.y2,c.x,-c.y);else if(c.type==='Q')shape.quadraticCurveTo(c.x1,-c.y1,c.x,-c.y);else shape.currentPath?.closePath();}
  // OpenType contours follow opposite winding after converting screen Y to model Y.
  for(const sub of shape.subPaths)rings.push(sub.getPoints(10).map(p=>[p.x,p.y]));
  advance+=(glyph.advanceWidth||font.unitsPerEm*.5)*line.size/font.unitsPerEm+line.spacing;previous=glyph;
 }
 // Normalize global winding; holes retain their relative sign.
 let area=0;for(const r of rings)for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];area+=a[0]*b[1]-b[0]*a[1];}if(area<0)rings.forEach(r=>r.reverse());
 return rings;
}
