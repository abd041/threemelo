import type {Artwork} from './state.ts';
import {imageDimensions,validateDimensions} from './image-header.ts';
const safeTags = new Set(['svg','g','path','rect','circle','ellipse','line','polyline','polygon','defs','linearGradient','radialGradient','stop','clipPath','title','desc']);
const safeAttributes = new Set(['xmlns','viewBox','width','height','x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','d','points','fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin','opacity','transform','id','offset','stop-color','stop-opacity','gradientUnits','gradientTransform','clip-path','fill-rule','clip-rule','preserveAspectRatio']);
export function sanitizeSVG(source: string): string {
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw Error('SVG document declarations are not supported. Export a plain SVG or PNG.');
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName!=='svg') throw Error('This SVG is not a valid image.');
  const nodes=[doc.documentElement,...Array.from(doc.documentElement.querySelectorAll('*'))];
  if (nodes.length>12000) throw Error('SVG is too complex. Export a PNG instead.');
  for (const node of nodes) {
    if (!safeTags.has(node.localName)) throw Error('SVG contains unsupported elements. Convert text to paths and remove scripts, images, styles and external resources, or use PNG.');
    for (const attr of Array.from(node.attributes)) {
      if (!safeAttributes.has(attr.name) || /(?:javascript:|data:|https?:|\/\/|@import)/i.test(attr.value) && attr.name!=='xmlns') throw Error('SVG contains unsafe or unsupported attributes. Use a plain SVG or PNG.');
      if (/url\(/i.test(attr.value) && !/^url\(#[a-zA-Z][\w.-]*\)$/.test(attr.value)) throw Error('External SVG references are not supported.');
    }
  }
  const root=doc.documentElement, vb=(root.getAttribute('viewBox')||'').trim().split(/[ ,]+/).map(Number);
  const w=parseFloat(root.getAttribute('width')||'') || vb[2], h=parseFloat(root.getAttribute('height')||'') || vb[3];
  if (!w||!h||w<1||h<1||w*h>32000000||w>16384||h>16384) throw Error('SVG needs valid dimensions or a viewBox, up to 32 megapixels.');
  root.setAttribute('width',String(w));root.setAttribute('height',String(h));root.setAttribute('xmlns','http://www.w3.org/2000/svg');
  return new XMLSerializer().serializeToString(doc);
}
export async function decodeImage(source: string): Promise<HTMLImageElement> {
  const img=new Image(); img.decoding='async'; img.src=source;
  try {await img.decode();} catch {throw Error('Image could not be decoded. Try exporting it again as PNG.');}
  if (!img.naturalWidth || img.naturalWidth*img.naturalHeight>32000000 || Math.max(img.naturalWidth,img.naturalHeight)>16384) throw Error('Image exceeds 32 megapixels or 16,384 pixels on one edge.');
  return img;
}
export async function loadArtwork(file: File): Promise<Artwork> {
  if (file.size>20*1024*1024) throw Error('Artwork must be 20 MB or smaller.');
  if (!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(file.type)) throw Error('Choose a PNG, JPG, WebP or plain SVG image.');
  if(file.type!=='image/svg+xml')validateDimensions(imageDimensions(new Uint8Array(await file.arrayBuffer())));
  const blob=file.type==='image/svg+xml'?new Blob([sanitizeSVG(await file.text())],{type:'image/svg+xml'}):file;
  const url=URL.createObjectURL(blob);
  try {const img=await decodeImage(url),scale=Math.min(1,2048/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image processing is unavailable in this browser.');
    ctx.drawImage(img,0,0,canvas.width,canvas.height);return {data:canvas.toDataURL('image/png'),width:canvas.width,height:canvas.height};
  } finally {URL.revokeObjectURL(url);}
}
export function sampleArtwork(kind: 'graphic'|'logo'|'back'='graphic'): Artwork {
  const c=document.createElement('canvas');c.width=800;c.height=kind==='logo'?400:1000;const x=c.getContext('2d')!;
  x.fillStyle='#ebe5d5';x.textAlign='center';
  if(kind==='logo'){x.fillStyle='#6350ad';x.font='bold 170px sans-serif';x.fillText('tm.',400,255);}
  else {x.strokeStyle='#d7c5ff';x.lineWidth=7;for(let i=0;i<8;i++){x.beginPath();x.ellipse(400,410,150+i*22,240-i*12,-.35,0,Math.PI*2);x.stroke();}
    x.fillStyle='#ebe5d5';x.font='bold 100px sans-serif';x.fillText(kind==='back'?'OFFLINE':'FORM',400,160);x.font='bold 70px sans-serif';x.fillText(kind==='back'?'BY DESIGN':'& FEEL',400,800);x.font='26px sans-serif';x.fillText('THREEMELO / STUDIO SERIES',400,880);}
  return {data:c.toDataURL('image/png'),width:c.width,height:c.height};
}
