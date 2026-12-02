export type Side = 'front' | 'back';
export type Garment = 'classic' | 'oversized' | 'slim';
export type Fabric = 'cotton' | 'heavyweight' | 'polyester' | 'heather' | 'performance';
export type View = 'front' | 'back' | 'left' | 'right' | 'angle' | 'perspective';
export type Placement = {x: number; y: number; scale: number; rotation: number; opacity: number};
export type Artwork = {data: string; width: number; height: number};
export type Settings = {
  garment: Garment; color: string; fabric: Fabric; roughness: number; texture: number;
  lighting: string; intensity: number; ambient: number; direction: number; shadow: number;
  background: string; transparent: boolean; gradient: boolean; spin: boolean; guides: boolean;
  front: Placement; back: Placement;
};
export type Project = {version: 1; settings: Settings; artwork: Record<Side, Artwork | null>};
export const colors = [['White','#f4f4f0'],['Black','#202126'],['Navy','#213352'],['Charcoal','#41444b'],['Heather gray','#9b9da0'],['Cream','#f1e7d2'],['Beige','#c4ad8d'],['Olive','#74794c'],['Forest green','#254b3a'],['Sky blue','#9ec9e4'],['Royal blue','#3156b8'],['Burgundy','#782f45'],['Red','#b72d35'],['Lavender','#b0a0cf'],['Pink','#e6a3b7']] as const;
export const fabrics: Record<Fabric, {name: string; roughness: number; texture: number}> = {
  cotton:{name:'Standard cotton',roughness:.91,texture:.45}, heavyweight:{name:'Heavyweight cotton',roughness:.97,texture:.7},
  polyester:{name:'Polyester',roughness:.66,texture:.2}, heather:{name:'Heather fabric',roughness:.92,texture:.6}, performance:{name:'Performance fabric',roughness:.74,texture:.35},
};
export const lighting = ['Soft studio','Bright studio','Natural daylight','Dramatic studio','Product photography','Neutral lighting'];
export const placement = (): Placement => ({x:0,y:.12,scale:.65,rotation:0,opacity:1});
export const defaults = (): Project => ({version:1,settings:{garment:'classic',color:colors[0][1],fabric:'cotton',roughness:.91,texture:.45,lighting:'Soft studio',intensity:1,ambient:1,direction:35,shadow:.25,background:'#e4e7ec',transparent:false,gradient:false,spin:false,guides:false,front:placement(),back:placement()},artwork:{front:null,back:null}});
export const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value);
const finite = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function validateProject(value: unknown): Project {
  if (!record(value) || value.version !== 1 || !record(value.settings) || !record(value.artwork)) throw Error('Unsupported project. Choose a ThreeMelo T-shirt project, version 1.');
  const s=value.settings, result=defaults();
  for (const [key,options] of Object.entries({garment:['classic','oversized','slim'],fabric:Object.keys(fabrics),lighting})) {
    if (typeof s[key] !== 'string' || !options.includes(s[key] as string)) throw Error('Invalid project '+key+'.');
  }
  for (const key of ['color','background']) if (typeof s[key] !== 'string' || !isHex(s[key] as string)) throw Error('Invalid project color.');
  for (const [key,min,max] of [['roughness',.4,1],['texture',0,1],['intensity',.4,1.8],['ambient',.3,2],['direction',-180,180],['shadow',0,.6]] as const) if (!finite(s[key],min,max)) throw Error('Invalid project '+key+'.');
  for (const key of ['transparent','gradient','spin','guides']) if (typeof s[key] !== 'boolean') throw Error('Invalid project toggle.');
  for (const side of ['front','back'] as const) {
    const p=s[side]; if (!record(p)) throw Error('Invalid placement.');
    for (const [key,min,max] of [['x',-1,1],['y',-1,1],['scale',.1,1],['rotation',-180,180],['opacity',0,1]] as const) if (!finite(p[key],min,max)) throw Error('Invalid artwork placement.');
    const art=value.artwork[side];
    if (art !== null && (!record(art) || typeof art.data !== 'string' || art.data.length>12000000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(art.data) || !finite(art.width,1,2048) || !finite(art.height,1,2048) || !Number.isInteger(art.width) || !Number.isInteger(art.height))) throw Error('Invalid artwork in project.');
    result.artwork[side]=art as Artwork | null;
  }
  // Copy only known keys: untrusted imports never become arbitrary engine options.
  for (const key of Object.keys(result.settings) as (keyof Settings)[]) Object.assign(result.settings,{[key]:s[key]});
  result.settings.front={...s.front as Placement}; result.settings.back={...s.back as Placement};
  return result;
}
export function printRect(width: number,height: number,p: Placement) {
  const angle=p.rotation*Math.PI/180, c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  const factor=Math.min(1.22/(width*c+height*s),1.5/(width*s+height*c))*p.scale;
  const w=width*factor,h=height*factor,bw=w*c+h*s,bh=w*s+h*c;
  return {width:w,height:h,x:p.x*(1.22-bw)/2,y:-.12+p.y*(1.5-bh)/2,angle,bw,bh};
}
export function preset(name: string): Placement {
  const p=placement();
  const values: Record<string,Partial<Placement>>={'Center chest':{y:.45,scale:.6},'Left chest':{x:.75,y:.65,scale:.25},'Right chest':{x:-.75,y:.65,scale:.25},'Full front':{scale:.94,y:0},'Upper back':{y:.7,scale:.5},'Full back':{scale:.94,y:0},'Lower front':{y:-.75,scale:.4}};
  return {...p,...values[name]};
}
export function exportSize(width: number,height: number,limit=4096) {
  if (![width,height].every(n=>Number.isInteger(n)&&n>=256&&n<=limit) || width*height>16777216) throw Error(`Choose dimensions from 256 to ${limit}px, up to 16 megapixels. Try 2048px on a low-memory device.`);
  return {width,height};
}
