import fs from 'node:fs';
import sharp from 'sharp';
import {PRESETS} from '../lib/graph/presets.mjs';
import {generateGraph} from '../lib/graph/sampling.mjs';
fs.mkdirSync('public/graph-presets',{recursive:true});
function thumbnail(preset,width=280,height=170){
  const g={...preset.graph,resolution:preset.graph.mode==='curve'?250:preset.graph.mode==='implicit'?12:16},m=generateGraph(g);
  const vertices=[];for(let i=0;i<m.positions.length;i+=3){const [x,y,z]=m.positions.subarray(i,i+3);vertices.push([(x+y)*.707,(x-y)*.39-z*.83,(-x+y)*.59+z*.55,z]);}
  const xs=vertices.map(p=>p[0]),ys=vertices.map(p=>p[1]),loX=Math.min(...xs),hiX=Math.max(...xs),loY=Math.min(...ys),hiY=Math.max(...ys),scale=Math.min((width-36)/(hiX-loX||1),(height-28)/(hiY-loY||1)),cx=(loX+hiX)/2,cy=(loY+hiY)/2;
  const project=id=>`${(width/2+(vertices[id][0]-cx)*scale).toFixed(1)},${(height/2+(vertices[id][1]-cy)*scale).toFixed(1)}`;
  const elements=[];
  if(m.kind==='mesh'){
    const faces=[];for(let i=0;i<m.indices.length;i+=3){const ids=[m.indices[i],m.indices[i+1],m.indices[i+2]],depth=ids.reduce((sum,id)=>sum+vertices[id][2],0)/3,z=ids.reduce((sum,id)=>sum+vertices[id][3],0)/3,t=(z-m.min[2])/(m.max[2]-m.min[2]||1);faces.push({depth,svg:`<polygon points="${ids.map(project).join(' ')}" fill="hsl(${263-t*70},65%,${52+t*23}%)"/>`});}
    faces.sort((a,b)=>a.depth-b.depth);elements.push(...faces.map(f=>f.svg));
  }else{for(let i=0;i<m.indices.length;i+=2)elements.push(`<polyline points="${project(m.indices[i])} ${project(m.indices[i+1])}" fill="none" stroke="#a78bfa" stroke-width="1.6"/>`);}
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#101624"/><g stroke="#131c35" stroke-opacity=".22" stroke-width=".4">${elements.join('')}</g></svg>`;
}
for(const p of PRESETS)fs.writeFileSync(`public/graph-presets/${p.id}.svg`,thumbnail(p));
const surface=await sharp(Buffer.from(thumbnail(PRESETS.find(p=>p.id==='torus'),610,450))).png().toBuffer();
const social=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#0b0f19"/><rect x="44" y="46" width="44" height="44" rx="12" fill="#7c3aed"/><text x="108" y="78" fill="#f8fafc" font-family="sans-serif" font-size="29" font-weight="bold">ThreeMelo</text><text x="56" y="237" fill="#f8fafc" font-family="sans-serif" font-size="52" font-weight="bold">3D Graphing</text><text x="56" y="303" fill="#f8fafc" font-family="sans-serif" font-size="52" font-weight="bold">Calculator</text><text x="58" y="365" fill="#a78bfa" font-family="sans-serif" font-size="23">Equations. Surfaces. New perspectives.</text><text x="58" y="520" fill="#94a3b8" font-family="sans-serif" font-size="19">Free · Browser-based · No sign-up</text><text x="58" y="567" fill="#cbd5e1" font-family="sans-serif" font-size="19">threemelo.com/3d-graphing-calculator/</text></svg>');
await sharp(social).composite([{input:surface,left:570,top:110}]).png().toFile('public/social/3d-graphing-calculator.png');
console.log(`Generated ${PRESETS.length} mathematical SVG previews and the 1200×630 social image.`);
