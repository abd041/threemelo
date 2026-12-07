import fs from 'node:fs';
import sharp from 'sharp';
import {convert} from '../lib/svg/geometry.ts';
import {defaults} from '../lib/svg/config.ts';
import {samples} from '../lib/svg/samples.ts';
fs.mkdirSync('public/examples/svg',{recursive:true});
samples.forEach((s,i)=>fs.writeFileSync(`public/examples/svg/sample-${i+1}.svg`,s.svg));
const p=convert(samples[2].svg,{...defaults,depth:6}).positions;
const triangles=[];
for(let i=0;i<p.length;i+=9){const vertices=[];for(let j=0;j<9;j+=3)vertices.push([p[i+j],p[i+j+1],p[i+j+2]]);const [a,b,c]=vertices,u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n);const light=Math.max(.25,Math.min(1,.55+.45*(n[0]*.3+n[1]*.4+n[2]*.85)/len));if(n[0]*.572+n[1]*.935+n[2]*.6495<=0)continue;triangles.push({depth:vertices.reduce((s,v)=>s+v[0]*.572+v[1]*.935+v[2]*.6495,0)/3,points:vertices.map(([x,y,z])=>`${840+(x*.85-y*.52)*6},${345+(x*.35+y*.55-z*1.1)*6}`).join(' '),color:`rgb(${Math.round(190*light)},${Math.round(166*light)},${Math.round(250*light)})`});}
triangles.sort((a,b)=>a.depth-b.depth);
const scene=`<rect width="1200" height="630" fill="#141827"/><text x="65" y="65" fill="#c6b4ff" font-size="24" font-family="sans-serif">ThreeMelo</text><text x="65" y="125" fill="#f3f1ff" font-size="39" font-weight="bold" font-family="sans-serif">SVG to STL Converter</text><g transform="translate(82 243) scale(4)"><path fill="#bda7fb" fill-rule="evenodd" d="M10 0H90Q100 0 100 10V50Q100 60 90 60H10Q0 60 0 50V10Q0 0 10 0Z M10 30a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z"/></g><path d="M540 345h70m-16-16 16 16-16 16" stroke="#9c91b8" stroke-width="4" fill="none"/>${triangles.map(t=>`<polygon shape-rendering="crispEdges" points="${t.points}" fill="${t.color}"/>`).join('')}<text x="240" y="545" text-anchor="middle" fill="#c4c9dc" font-size="20" font-family="sans-serif">Filled SVG outline</text><text x="850" y="545" text-anchor="middle" fill="#c4c9dc" font-size="20" font-family="sans-serif">Generated triangle mesh</text><text x="65" y="595" fill="#929bb3" font-size="17" font-family="sans-serif">Local conversion · Dimensions in millimeters · Binary and ASCII STL</text>`;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${scene}</svg>`;
await sharp(Buffer.from(svg),{density:144}).resize(1200,630).png().toFile('public/social/svg-to-stl.png');
await sharp(Buffer.from(svg),{density:144}).resize(1200,760,{fit:'contain',background:'#141827'}).webp({quality:82}).toFile('public/examples/svg/preview.webp');
console.log('Eight original SVGs and actual-geometry preview/social assets generated.');
