import {imageDimensions, validateDimensions} from '../shirt/image-header.ts';
import {sanitizeSVG} from '../shirt/images.ts';
import type {Config, Fit, Side} from './config.ts';

export type Artwork = {canvas:HTMLCanvasElement; width:number; height:number; thumbnail:string; preview?:string; name:string};
export type Artworks = Partial<Record<Side|'wrap'|'background',Artwork>>;
export function canvas(w:number,h:number){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;}
function thumbnail(c:HTMLCanvasElement){const scale=Math.min(160/c.width,180/c.height),t=canvas(c.width*scale,c.height*scale);t.getContext('2d')!.drawImage(c,0,0,t.width,t.height);return t.toDataURL('image/png');}
export async function loadArtwork(file:File,max=2048):Promise<Artwork>{
  if(file.size>20*1024*1024||!file.size)throw Error('Choose a nonempty image up to 20 MB.');
  if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(file.type))throw Error('Choose PNG, JPG, WebP or a plain SVG.');
  let blob:Blob=file;
  if(file.type==='image/svg+xml'){
    if(file.size>1024*1024)throw Error('SVG files must be under 1 MB. Convert larger artwork to PNG.');
    blob=new Blob([sanitizeSVG(await file.text())],{type:'image/svg+xml'});
  }else{
    const dimensions=imageDimensions(new Uint8Array(await file.arrayBuffer()));
    if(!dimensions)throw Error('Image header is invalid or unsupported. Re-export the image as PNG.');
    validateDimensions(dimensions);
  }
  const url=URL.createObjectURL(blob);
  try{
    const image=new Image();image.src=url;try{await image.decode();}catch{throw Error('Image could not be decoded. Try another file.');}
    const width=image.naturalWidth,height=image.naturalHeight;validateDimensions([width,height]);
    const scale=Math.min(1,max/Math.max(width,height)),c=canvas(width*scale,height*scale);
    const ctx=c.getContext('2d');if(!ctx)throw Error('Your browser could not allocate the artwork. Try a smaller image.');
    ctx.drawImage(image,0,0,c.width,c.height);
    return {canvas:c,width,height,thumbnail:thumbnail(c),preview:c.toDataURL('image/webp',.88),name:file.name};
  }finally{URL.revokeObjectURL(url);}
}
export function sampleArtwork(side:Side):Artwork {
  const c=canvas(side==='spine'?180:900,1350),x=c.getContext('2d')!;
  x.fillStyle='#183e40';x.fillRect(0,0,c.width,c.height);x.fillStyle='#f1dfb3';x.strokeStyle='#bca47a';
  if(side==='front'){
    x.font='22px sans-serif';x.fillText('FIELD NOTES ON A SLOWER WORLD',75,108);
    x.font='100px Georgia';x.fillText('The Quiet',72,265);x.fillText('Atlas',72,380);
    x.save();x.beginPath();x.rect(75,465,750,620);x.clip();
    for(let i=0;i<23;i++){x.beginPath();x.ellipse(460+Math.sin(i*.35)*65,790+i*6,90+i*19,55+i*13,-.38,0,Math.PI*2);x.lineWidth=i%5===0?2.3:1;x.stroke();}
    x.fillStyle='#d7b77c';x.beginPath();x.arc(640,600,43,0,Math.PI*2);x.fill();x.restore();
    x.fillStyle='#f1dfb3';x.font='26px sans-serif';x.fillText('ELENA VALE',75,1210);x.font='18px sans-serif';x.fillText('THREEMELO EDITIONS',75,1260);
  }else if(side==='back'){
    x.font='50px Georgia';x.fillText('Make room',80,240);x.fillText('for wonder.',80,310);
    x.font='27px Georgia';['A collection of imagined journeys,','quiet discoveries and places','that invite us to look again.','','An original sample cover','created for your next idea.'].forEach((t,i)=>x.fillText(t,80,470+i*50));
    x.fillRect(80,1070,160,3);x.font='22px sans-serif';x.fillText('THREEMELO EDITIONS',80,1150);x.font='18px sans-serif';x.fillText('SAMPLE ARTWORK • NOT A PUBLISHED BOOK',80,1200);
  }
  return {canvas:c,width:c.width,height:c.height,thumbnail:thumbnail(c),name:'Original ThreeMelo sample'};
}
/** Fit preserves source proportions except in the explicitly selected stretch mode. */
export function fitArtwork(source:HTMLCanvasElement,w:number,h:number,f:Fit,color:string){
  const c=canvas(w,h),x=c.getContext('2d')!;x.fillStyle=color;x.fillRect(0,0,c.width,c.height);
  let dw=c.width,dh=c.height;
  if(f.mode!=='stretch'){
    const s=(f.mode==='contain'?Math.min:Math.max)(c.width/source.width,c.height/source.height)*(f.mode==='crop'?f.scale:1);
    dw=source.width*s;dh=source.height*s;
  }
  const px=(c.width-dw)*f.x/100,py=(c.height-dh)*f.y/100;
  x.save();x.translate(px+dw/2,py+dh/2);x.rotate(f.rotation*Math.PI/180);x.drawImage(source,-dw/2,-dh/2,dw,dh);x.restore();return c;
}
export function wrapPanel(source:HTMLCanvasElement,side:Side,c:Config){
  const [a,b]=side==='back'?[0,c.wrapBack/100]:side==='spine'?[c.wrapBack/100,c.wrapFront/100]:[c.wrapFront/100,1];
  const p=canvas((b-a)*source.width,source.height);p.getContext('2d')!.drawImage(source,a*source.width,0,(b-a)*source.width,source.height,0,0,p.width,p.height);return p;
}
export function spineArtwork(c:Config,max=2048){
  const h=Math.min(max,2048),w=Math.max(64,Math.round(h*c.spineWidth/c.height)),s=canvas(w,h),x=s.getContext('2d')!;
  x.fillStyle=c.spine;x.fillRect(0,0,w,h);x.fillStyle=c.textColor;
  x.translate(w*c.textPosition/100,h/2);x.rotate(c.direction==='down'?Math.PI/2:-Math.PI/2);
  x.textAlign=c.alignment;x.textBaseline='middle';const anchor=c.alignment==='left'?-h*.4:c.alignment==='right'?h*.4:0;
  x.font=`${c.bold?'bold ':''}${Math.min(w*.34,c.fontSize*h/1350)}px ${c.font}`;
  x.fillText(c.title,anchor,-w*.12,h*.8);x.font=`${Math.min(w*.19,c.fontSize*h/1900)}px ${c.font}`;
  x.fillText([c.author,c.publisher].filter(Boolean).join('   ·   '),anchor,w*.22,h*.8);return s;
}
export function backgroundStyle(c:Config,art?:Artwork):string{
  if(c.background==='transparent')return 'repeating-conic-gradient(#d8dce0 0% 25%, #f5f6f7 0% 50%) 0 0 / 20px 20px';
  if(c.background==='image'&&art)return `url(${art.preview||art.thumbnail}) center / cover`;
  if(c.background==='white')return '#ffffff';if(c.background==='black')return '#111111';
  if(c.background==='linear')return `linear-gradient(135deg,${c.backgroundColor},${c.backgroundEnd})`;
  if(['radial','studio'].includes(c.background))return `radial-gradient(ellipse at 50% 35%,${c.backgroundColor},${c.backgroundEnd})`;
  return c.backgroundColor;
}
export function paintBackground(x:CanvasRenderingContext2D,w:number,h:number,c:Config,art?:Artwork){
  if(c.background==='transparent')return;
  if(c.background==='image'&&art){const f=fitArtwork(art.canvas,w,h,{mode:'cover',x:50,y:50,scale:1,rotation:0},c.backgroundColor);x.drawImage(f,0,0);f.width=f.height=1;return;}
  let fill:string|CanvasGradient=c.background==='white'?'#ffffff':c.background==='black'?'#111111':c.backgroundColor;
  if(['linear','radial','studio'].includes(c.background)){fill=c.background==='linear'?x.createLinearGradient(0,0,w,h):x.createRadialGradient(w*.5,h*.35,0,w*.5,h*.35,Math.hypot(w,h)*.65);fill.addColorStop(0,c.backgroundColor);fill.addColorStop(1,c.backgroundEnd);}
  x.fillStyle=fill;x.fillRect(0,0,w,h);
}
