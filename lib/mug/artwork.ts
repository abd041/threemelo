import {loadArtwork as safeLoad,canvas,type Artwork} from '../book/artwork.ts';
import {type Config,type Placement} from './config.ts';
export {canvas};export type {Artwork};
export async function loadArtwork(file:File){if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose PNG, JPEG or WebP. Export SVG artwork to PNG first.');return safeLoad(file,2048);}
export const samples=['Slow mornings','Geometry','Coffee club','Botanical','Monogram','Sunrise'] as const;
export function sampleArtwork(index=0):Artwork{
  const c=canvas(800,800),x=c.getContext('2d')!;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#244c44';x.strokeStyle='#244c44';
  if(index===0){x.font='italic 110px Georgia';x.fillText('slow',400,300);x.fillText('mornings',400,425);x.font='22px sans-serif';x.fillText('LESS RUSH. MORE COFFEE.',400,550);}
  if(index===1){for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=['#e58a68','#244c44','#d8b96d'][(i+j)%3];x.beginPath();x.arc(160+i*160,160+j*160,70,0,Math.PI*(i%2?1:2));x.fill();}}
  if(index===2){x.lineWidth=8;x.beginPath();x.arc(400,400,280,0,Math.PI*2);x.stroke();x.font='bold 80px Georgia';x.fillText('COFFEE',400,340);x.fillText('CLUB',400,440);x.font='22px sans-serif';x.fillText('YOUR DAILY MOMENT',400,550);}
  if(index===3){x.lineWidth=9;x.beginPath();x.moveTo(380,680);x.quadraticCurveTo(430,350,350,130);x.stroke();for(let i=0;i<7;i++){x.save();x.translate(390,180+i*65);x.rotate(i%2?-.6:.7);x.beginPath();x.ellipse(i%2?60:-60,0,85,28,0,0,Math.PI*2);x.fill();x.restore();}}
  if(index===4){x.fillStyle='#202125';x.font='bold 330px Georgia';x.fillText('M',400,400);x.font='25px sans-serif';x.fillText('MAKE SOMETHING GOOD',400,610);}
  if(index===5){x.fillStyle='#d88357';x.beginPath();x.arc(400,330,170,Math.PI,0);x.fill();for(let i=0;i<5;i++){x.strokeStyle=['#cb7155','#d9a357','#35645e'][i%3];x.lineWidth=28;x.beginPath();x.moveTo(130,380+i*55);x.bezierCurveTo(280,300+i*55,520,460+i*55,670,380+i*55);x.stroke();}}
  return {canvas:c,width:800,height:800,thumbnail:c.toDataURL('image/png'),name:samples[index]};
}
export function drawPlaced(x:CanvasRenderingContext2D,source:HTMLCanvasElement,box:{x:number;y:number;w:number;h:number},p:Placement){
  const ratio=(p.fit==='cover'?Math.max:Math.min)(box.w/source.width,box.h/source.height);
  const w=(p.fit==='stretch'?box.w:source.width*ratio)*p.scale,h=(p.fit==='stretch'?box.h:source.height*ratio)*p.scale;
  x.save();x.beginPath();x.rect(box.x,box.y,box.w,box.h);x.clip();x.translate(box.x+box.w*(.5+p.x/200),box.y+box.h*(.5-p.y/200));x.rotate(-p.rotation*Math.PI/180);x.scale(p.flipX?-1:1,p.flipY?-1:1);x.drawImage(source,-w/2,-h/2,w,h);x.restore();
}
export function textureCanvas(c:Config,art:Partial<Record<'front'|'back',Artwork>>){
  const circumference=Math.PI*(c.diameter+c.base)/2,w=2048,h=Math.max(256,Math.round(w*c.height/circumference)),out=canvas(w,h),x=out.getContext('2d')!;
  x.fillStyle=c.color;x.fillRect(0,0,w,h);
  if(c.mode==='wrap'){
    if(art.front){const bw=w*c.wrap/360,center=w*(.5-c.offset/360);for(const repeat of [-1,0,1])drawPlaced(x,art.front.canvas,{x:center-bw/2+repeat*w,y:h*.08,w:bw,h:h*.84},c.front);}
  }else for(const side of ['front','back'] as const){if(c.mode!==side&&c.mode!=='double')continue;const image=side==='back'&&c.sameBack?art.front:art[side];if(!image)continue;const center=(side==='front'?.75:.25)-c.offset/360,bw=w*Math.min(c.wrap,150)/360;for(const repeat of [-1,0,1])drawPlaced(x,image.canvas,{x:(center+repeat)*w-bw/2,y:h*.08,w:bw,h:h*.84},c[side]);}
  return out;
}
