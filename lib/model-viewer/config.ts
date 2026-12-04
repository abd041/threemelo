export type Vec3 = [number, number, number];
export type Unit = 'unit'|'mm'|'cm'|'m'|'in'|'ft';
export type Transform = {scale:Vec3; rotation:Vec3; position:Vec3};
export const identity = ():Transform => ({scale:[1,1,1],rotation:[0,0,0],position:[0,0,0]});
export const units:Record<Unit,string> = {unit:'Model units',mm:'Millimeters',cm:'Centimeters',m:'Meters',in:'Inches',ft:'Feet'};
export function unitFactor(source:Unit,display:Unit){
  if(source==='unit'||display==='unit')return 1;
  const meters={mm:.001,cm:.01,m:1,in:.0254,ft:.3048};return meters[source]/meters[display];
}
export function unitSuffix(source:Unit,display:Unit){return source==='unit'||display==='unit'?'units':display;}
export function validateTransform(t:Transform):Transform{
  for(const key of ['scale','rotation','position'] as const){if(!Array.isArray(t[key])||t[key].length!==3||t[key].some(v=>!Number.isFinite(v)))throw Error('Transform values must be finite numbers.');}
  if(t.scale.some(v=>v<.0001||v>10000)||t.rotation.some(v=>Math.abs(v)>360000)||t.position.some(v=>Math.abs(v)>1e9))throw Error('Use scale 0.0001–10,000, angles within ±360,000° and positions within ±1 billion.');
  return structuredClone(t);
}
export type Mode = 'original'|'solid'|'wireframe'|'overlay'|'normals'|'matcap'|'xray'|'points';
export const modes:Record<Mode,string>={original:'Original materials',solid:'Solid override',wireframe:'Wireframe',overlay:'Solid + wireframe',normals:'Surface normals',matcap:'Matcap',xray:'X-ray',points:'Points (static pose)'};
export const views=['Front','Back','Left','Right','Top','Bottom','Isometric'] as const;
export type View=typeof views[number];
export type Clip = {enabled:boolean;position:number;invert:boolean};
export const defaultClips=():[Clip,Clip,Clip]=>Array.from({length:3},()=>({enabled:false,position:50,invert:false})) as [Clip,Clip,Clip];
export const defaults={mode:'original' as Mode,shading:'original' as 'original'|'flat'|'smooth',color:'#a78bfa',wireColor:'#252139',opacity:1,roughness:.55,metalness:.15,lighting:'studio',intensity:3,ambient:1.8,background:'#171f30',transparent:false,grid:true,axes:true,bounds:false,floor:false,shadows:false,projection:'perspective' as 'perspective'|'orthographic',rotate:false,measure:false,source:'unit' as Unit,display:'unit' as Unit,clips:defaultClips()};
export type Settings=typeof defaults;
export const lighting={studio:[3,1.8,'#ffffff'],neutral:[2,2,'#ffffff'],outdoor:[3.5,1.5,'#e3efff'],contrast:[4,.5,'#fff0dd'],soft:[1.8,2.5,'#fff8f1']} as const;
export const samples=[['cube','Reference cube','20 × 20 × 20 model units'],['mechanical','Mechanical bracket','Multiple named parts'],['textured','Textured display','Locally drawn UV artwork'],['complex','Sculptural knot','A denser closed mesh'],['animated','Animated rotor','A procedural animation clip']] as const;
export type Sample=typeof samples[number][0];
export function fmt(n:number|null|undefined){return n==null||!Number.isFinite(n)?'Unavailable':Math.abs(n)>0&&(Math.abs(n)<.0001||Math.abs(n)>1e9)?n.toExponential(4):Number(n.toPrecision(7)).toLocaleString('en-US',{maximumFractionDigits:6});}
export type Measurement={id:number;a:Vec3;b:Vec3;distance:number};
export type History={past:Transform[];present:Transform;future:Transform[]};
export function commit(h:History,t:Transform):History{validateTransform(t);return JSON.stringify(t)===JSON.stringify(h.present)?h:{past:[...h.past,h.present].slice(-40),present:t,future:[]};}
export function undo(h:History):History{return h.past.length?{past:h.past.slice(0,-1),present:h.past.at(-1)!,future:[h.present,...h.future]}:h;}
export function redo(h:History):History{return h.future.length?{past:[...h.past,h.present],present:h.future[0],future:h.future.slice(1)}:h;}
