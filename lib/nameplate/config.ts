export const shapes = ['rectangle','rounded','stadium','oval','circle','hexagon','octagon','arch','shield','trapezoid','plaque','text-contour'] as const;
export const styles = ['raised','engraved','flush','insert','outline','cut-through'] as const;
export const mounts = ['flat','freestanding','angled','pedestal','detachable','wall','screw','magnetic','adhesive'] as const;
export type Line = {text:string;font:string;size:number;spacing:number;x:number;y:number;rotation:number;scale:number;align:'left'|'center'|'right';color:string;visible:boolean};
export type Design = {
 version:1;name:string;lines:Line[];shape:typeof shapes[number];style:typeof styles[number];mount:typeof mounts[number];
 width:number;height:number;thickness:number;radius:number;bevel:number;padding:number;relief:number;engraving:number;outline:number;clearance:number;border:number;borderDepth:number;lineGap:number;fit:'text'|'plate'|'fixed';
 base:string;standWidth:number;standDepth:number;standThickness:number;angle:number;holeDiameter:number;holeSpacing:number;holeY:number;countersink:number;magnetDiameter:number;magnetDepth:number;
 logo:{svg:string;icon:string;width:number;x:number;y:number;rotation:number;depth:number;mode:'raised'|'engraved';color:string};
 printer:{width:number;depth:number;height:number;nozzle:number;layer:number;walls:number;infill:number;density:number;price:number;material:string};
 customFonts:Record<string,string>;
};
const line=(text:string,size:number,visible=true):Line=>({text,font:'barlow',size,spacing:0,x:0,y:0,rotation:0,scale:1,align:'center',color:'#f5efff',visible});
export const defaults:Design={version:1,name:'My nameplate',lines:[line('ALEX MORGAN',12),line('DESIGN STUDIO',5),line('MAKE SOMETHING PERSONAL',3.5,false)],shape:'rounded',style:'raised',mount:'flat',width:150,height:48,thickness:3,radius:5,bevel:0,padding:5,relief:1.2,engraving:1,outline:.6,clearance:.2,border:0,borderDepth:.8,lineGap:3,fit:'text',base:'#7553bd',standWidth:100,standDepth:38,standThickness:4,angle:65,holeDiameter:4,holeSpacing:120,holeY:0,countersink:0,magnetDiameter:8,magnetDepth:1.5,logo:{svg:'',icon:'',width:14,x:-55,y:0,rotation:0,depth:1.2,mode:'raised',color:'#f3cc82'},printer:{width:220,depth:220,height:250,nozzle:.4,layer:.2,walls:3,infill:20,density:1.24,price:25,material:'PLA'},customFonts:{}};
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Expected a project object.');return v as Record<string,unknown>;};
const str=(v:unknown,label:string,max=80)=>{if(typeof v!=='string'||v.length>max)throw Error(`Invalid ${label}.`);return v;};
const num=(v:unknown,label:string,min:number,max:number)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error(`${label} must be ${min}–${max}.`);return v;};
const color=(v:unknown)=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Use a six-digit color.');return v;};
const choice=<T extends string>(v:unknown,allowed:readonly T[]):T=>{if(!allowed.includes(v as T))throw Error('Unsupported project option.');return v as T;};
const bool=(v:unknown)=>{if(typeof v!=='boolean')throw Error('Invalid toggle.');return v;};
export function validateDesign(input:unknown):Design{
 const o=object(input);if(o.version!==1)throw Error('Unsupported project version. Choose a ThreeMelo nameplate v1 project.');
 const d=structuredClone(defaults);d.name=str(o.name,'project name',60);d.shape=choice(o.shape,shapes);d.style=choice(o.style,styles);d.mount=choice(o.mount,mounts);d.fit=choice(o.fit,['text','plate','fixed']);d.base=color(o.base);
 const ranges={width:[30,400],height:[15,250],thickness:[1,20],radius:[0,100],bevel:[0,3],padding:[1,30],relief:[.3,10],engraving:[.2,15],outline:[.2,3],clearance:[0,1],border:[0,8],borderDepth:[.2,5],lineGap:[0,20],standWidth:[20,400],standDepth:[10,150],standThickness:[2,20],angle:[35,90],holeDiameter:[1,15],holeSpacing:[5,380],holeY:[-100,100],countersink:[0,25],magnetDiameter:[3,30],magnetDepth:[.3,10]} as const;
 for(const k of Object.keys(ranges) as (keyof typeof ranges)[])d[k]=num(o[k],k,ranges[k][0],ranges[k][1]);
 if(d.bevel>=d.thickness||d.bevel>d.padding)throw Error('Edge taper must be less than plate thickness and no larger than padding.');
 if(d.bevel&&d.shape==='text-contour')throw Error('Edge taper is unavailable for text-contour plates.');
 if(d.engraving>=d.thickness&&['engraved','flush','insert'].includes(d.style))throw Error('Engraving must leave material beneath the letters.');
 if(d.mount==='magnetic'&&d.magnetDepth>d.thickness-.6)throw Error('Magnet pockets must leave at least 0.6 mm of plate.');
 if(d.countersink&&d.countersink<d.holeDiameter)throw Error('Countersink diameter must be at least the hole diameter.');
 if(!Array.isArray(o.lines)||o.lines.length!==3)throw Error('A project must contain three text lines.');
 d.lines=o.lines.map(value=>{const l=object(value);return {text:str(l.text,'line text',80).normalize('NFC'),font:str(l.font,'font',50),size:num(l.size,'font size',2,100),spacing:num(l.spacing,'letter spacing',-1,10),x:num(l.x,'horizontal position',-200,200),y:num(l.y,'vertical position',-125,125),rotation:num(l.rotation,'text rotation',-180,180),scale:num(l.scale,'text scale',.1,3),align:choice(l.align,['left','center','right']),color:color(l.color),visible:bool(l.visible)};});
 const l=object(o.logo);d.logo={svg:str(l.svg,'SVG',200000),icon:str(l.icon,'icon',40),width:num(l.width,'logo width',2,150),x:num(l.x,'logo X',-200,200),y:num(l.y,'logo Y',-125,125),rotation:num(l.rotation,'logo rotation',-180,180),depth:num(l.depth,'logo depth',.2,10),mode:choice(l.mode,['raised','engraved']),color:color(l.color)};
 const p=object(o.printer);d.printer={width:num(p.width,'bed width',30,1000),depth:num(p.depth,'bed depth',30,1000),height:num(p.height,'print height',20,1000),nozzle:num(p.nozzle,'nozzle',.1,2),layer:num(p.layer,'layer height',.05,1),walls:num(p.walls,'wall count',1,10),infill:num(p.infill,'infill',0,100),density:num(p.density,'density',.5,3),price:num(p.price,'price per kg',0,500),material:str(p.material,'material',30)};
 const fonts=object(o.customFonts);if(Object.keys(fonts).length>3)throw Error('Keep at most three uploaded fonts in a project.');d.customFonts={};for(const [k,v] of Object.entries(fonts)){if(!/^custom-[a-z0-9-]{1,35}$/.test(k))throw Error('Invalid custom font identifier.');const data=str(v,'font data',2800000);if(!/^[A-Za-z0-9+/]*={0,2}$/.test(data))throw Error('Invalid font data.');d.customFonts[k]=data;}
 return d;
}
export function importProject(text:string){if(new TextEncoder().encode(text).length>9000000)throw Error('Choose a project smaller than 9 MB.');return validateDesign(JSON.parse(text));}
export const filename=(name:string)=>name.normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'threemelo-nameplate';
