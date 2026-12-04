export type Side = 'front' | 'back' | 'spine';
export type Fit = {mode: 'contain' | 'cover' | 'stretch' | 'crop'; x: number; y: number; scale: number; rotation: number};
export const fitDefault: Fit = {mode: 'cover', x: 50, y: 50, scale: 1, rotation: 0};
export const presets = [
  ['hardcover', 'Hardcover standing'], ['paperback', 'Paperback standing'], ['front', 'Front cover'], ['back', 'Back cover'],
  ['spine', 'Spine view'], ['angle', 'Three-quarter'], ['flat', 'Lying flat'], ['floating', 'Floating book'],
  ['stack', 'Stack of books'], ['pair', 'Front & back pair'], ['multiple', 'Standing collection'],
  ['tablet', 'Ebook tablet'], ['phone', 'Smartphone ebook'], ['combo', 'Book & tablet'],
] as const;
export type Preset = typeof presets[number][0];
export const trims = [['5 × 8',5,8],['5.25 × 8',5.25,8],['5.5 × 8.5',5.5,8.5],['6 × 9',6,9],['7 × 10',7,10],['8 × 10',8,10],['8.5 × 11',8.5,11],['A4',210/25.4,297/25.4],['A5',148/25.4,210/25.4]] as const;
export const lights = {
  soft: {label:'Soft studio', intensity:3, ambient:1.8, direction:-40, warmth:'#fff8f1'},
  bright: {label:'Bright product', intensity:4, ambient:2.2, direction:30, warmth:'#ffffff'},
  dramatic: {label:'Dramatic studio', intensity:3.5, ambient:.6, direction:-65, warmth:'#f1eeff'},
  daylight: {label:'Natural daylight', intensity:3.2, ambient:1.7, direction:60, warmth:'#e6f3ff'},
  warm: {label:'Warm lighting', intensity:3, ambient:1.5, direction:-35, warmth:'#ffddad'},
  cool: {label:'Cool lighting', intensity:3, ambient:1.5, direction:35, warmth:'#dceaff'},
  neutral: {label:'Neutral lighting', intensity:2.8, ambient:2, direction:0, warmth:'#ffffff'},
} as const;
export const defaults = {
  preset:'hardcover' as Preset, binding:'hardcover' as 'hardcover'|'paperback', width:6, height:9, depth:.8, coverThickness:.04, spineWidth:.88, overhang:.06,
  unit:'in' as 'in'|'cm'|'mm', finish:'matte' as 'matte'|'glossy'|'satin'|'soft', roughness:.72, reflectivity:.3,
  cover:'#183e40', paper:'#f2eddf', spine:'#183e40', title:'THE QUIET ATLAS', author:'ELENA VALE', publisher:'THREEMELO',
  font:'serif' as 'serif'|'sans-serif'|'monospace', fontSize:48, bold:true, textColor:'#f1dfb3', alignment:'center' as 'left'|'center'|'right', direction:'down' as 'down'|'up', textPosition:50,
  lighting:'soft' as keyof typeof lights, intensity:3, ambient:1.8, lightDirection:-40, shadowOpacity:.22, shadowSoftness:4, exposure:1.1,
  background:'studio' as 'studio'|'transparent'|'white'|'black'|'solid'|'linear'|'radial'|'image', backgroundColor:'#e7e8e8', backgroundEnd:'#c5cbd0', floor:true, shadows:true, spin:false,
  wrap:false, wrapBack:47, wrapFront:53, frontFit:{...fitDefault}, backFit:{...fitDefault}, spineFit:{...fitDefault},
};
export type Config = typeof defaults;
export const ranges: Partial<Record<keyof Config, [number,number]>> = {
  width:[3,12],height:[4,14],depth:[.05,2.8],coverThickness:[.01,.12],spineWidth:[.08,3.1],overhang:[0,.15],roughness:[.15,1],reflectivity:[0,1],
  fontSize:[16,110],textPosition:[15,85],intensity:[.1,6],ambient:[.1,4],lightDirection:[-180,180],shadowOpacity:[0,.6],shadowSoftness:[1,12],exposure:[.4,2],wrapBack:[10,80],wrapFront:[20,90],
};
const enums: Partial<Record<keyof Config, readonly string[]>> = {
  preset:presets.map(p=>p[0]),binding:['hardcover','paperback'],unit:['in','cm','mm'],finish:['matte','glossy','satin','soft'],font:['serif','sans-serif','monospace'],alignment:['left','center','right'],direction:['up','down'],lighting:Object.keys(lights),background:['studio','transparent','white','black','solid','linear','radial','image'],
};
const colors = ['cover','paper','spine','textColor','backgroundColor','backgroundEnd'];
export function validateConfig(value: unknown): Config {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Project settings must be an object.');
  const c = value as Record<string, unknown>;
  if (Object.keys(c).length !== Object.keys(defaults).length || Object.keys(c).some(k=>!(k in defaults))) throw Error('Project contains missing or unknown settings.');
  for (const [k,d] of Object.entries(defaults)) {
    const v = c[k], bounds = ranges[k as keyof Config], choices=enums[k as keyof Config];
    if (typeof v !== typeof d) throw Error(`Invalid ${k}.`);
    if (typeof v === 'number' && (!Number.isFinite(v) || (bounds && (v<bounds[0]||v>bounds[1])))) throw Error(`Invalid ${k}: outside safe limits.`);
    if (choices && !choices.includes(v as string)) throw Error(`Invalid ${k}.`);
    if (colors.includes(k) && !/^#[0-9a-f]{6}$/i.test(v as string)) throw Error(`Invalid ${k} color.`);
    if (['title','author','publisher'].includes(k) && ((v as string).length>100 || /[\u0000-\u001f]/.test(v as string))) throw Error('Spine text must be at most 100 characters.');
    if (k.endsWith('Fit')) {
      if (!v || Array.isArray(v)) throw Error('Invalid artwork fitting.');
      const f=v as Fit;
      if (Object.keys(f).sort().join()!=='mode,rotation,scale,x,y' || !['contain','cover','stretch','crop'].includes(f.mode)) throw Error('Invalid artwork fitting.');
      for (const [n,min,max] of [['x',0,100],['y',0,100],['scale',.25,3],['rotation',-180,180]] as const) if (!Number.isFinite(f[n])||f[n]<min||f[n]>max) throw Error('Invalid artwork crop.');
    }
  }
  if ((c.wrapFront as number)-(c.wrapBack as number)<1) throw Error('Wrap boundaries must leave at least 1% for the spine.');
  if ((c.spineWidth as number)<(c.depth as number)+2*(c.coverThickness as number)-.00001) throw Error('Book thickness must contain the page block and both covers.');
  return structuredClone(value as Config);
}
export function configure(c:Config, patch:Partial<Config>): Config {
  const n={...c,...patch};
  if ('depth' in patch || 'coverThickness' in patch) n.spineWidth=Math.max(n.spineWidth,n.depth+2*n.coverThickness);
  if ('spineWidth' in patch) n.depth=Math.max(.05,Math.min(n.depth,n.spineWidth-2*n.coverThickness));
  n.spineWidth=Math.max(n.spineWidth,n.depth+2*n.coverThickness);
  return validateConfig(n);
}
export function selectPreset(c:Config, preset:Preset):Config {
  const binding=preset==='paperback'?'paperback':preset==='hardcover'?'hardcover':c.binding;
  return configure(c,{preset,binding,coverThickness:binding==='paperback'?.012:.04,overhang:binding==='paperback'?.015:.06,lighting:'soft',intensity:3,ambient:1.8,lightDirection:-40,background:'studio',backgroundColor:'#e7e8e8',backgroundEnd:'#c5cbd0',floor:!['floating','tablet','phone'].includes(preset),shadows:true,spin:false});
}
export function serialize(c:Config) { return JSON.stringify({kind:'threemelo-book',version:1,settings:validateConfig(c)},null,2); }
export function parseProject(text:string) {
  if(text.length>40000) throw Error('Project is too large. Choose a ThreeMelo settings JSON under 40 KB.');
  let p;try{p=JSON.parse(text);}catch{throw Error('Project is not valid JSON.');}
  if(p?.kind!=='threemelo-book'||p.version!==1)throw Error('Unsupported book project or version.');
  return validateConfig(p.settings);
}
export const resolutions = [['800 × 800',800,800],['Instagram square',1080,1080],['Facebook / X',1200,628],['Instagram portrait',1080,1350],['Pinterest',1000,1500],['Full HD',1920,1080],['Product image',2048,2048],['4K square',4096,4096]] as const;
export function exportSize(w:number,h:number,max=4096){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<64||h<64||w>max||h>max)throw Error(`Use whole image dimensions from 64 to ${max} pixels.`);
  if(w/h>8||h/w>8)throw Error('Use an image aspect ratio between 1:8 and 8:1.');
  return {width:w,height:h};
}
export function estimateSpine(pages:number,paperMm:number){if(!Number.isInteger(pages)||pages<2||pages>2000||!Number.isFinite(paperMm)||paperMm<.04||paperMm>.2)throw Error('Use 2–2000 pages and paper from 0.04–0.20 mm.');return pages/2*paperMm;}
export function recommendTrim(w:number,h:number){return [...trims].sort((a,b)=>Math.abs(a[1]/a[2]-w/h)-Math.abs(b[1]/b[2]-w/h))[0];}
export type History = {past:Config[];present:Config;future:Config[]};
export function commit(h:History,c:Config):History {return JSON.stringify(h.present)===JSON.stringify(c)?h:{past:[...h.past,h.present].slice(-40),present:c,future:[]};}
export function undo(h:History):History {return h.past.length?{past:h.past.slice(0,-1),present:h.past.at(-1)!,future:[h.present,...h.future]}:h;}
export function redo(h:History):History {return h.future.length?{past:[...h.past,h.present],present:h.future[0],future:h.future.slice(1)}:h;}
