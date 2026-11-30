export const profiles = ['classic','straight','tapered','bulb','hourglass','bottle','flared','rounded','bell','custom'] as const;
export const patterns = ['smooth','vertical-ribs','spiral-ribs','horizontal-waves','diamond','faceted','petal','alternating-waves'] as const;
export const sections = ['circle','ellipse','rounded-polygon','hexagon','octagon','rounded-triangle','petal'] as const;
export const materials = ['ceramic','matte-pla','silk','stone','terracotta','satin','clay'] as const;
export type Point = {t:number;r:number};
export type Config = {
 version:1; mode:'hollow'|'spiral'; profile:typeof profiles[number]; pattern:typeof patterns[number]; section:typeof sections[number];
 height:number; diameter:number; baseDiameter:number; opening:number; neck:number; neckHeight:number; shoulder:number; curvature:number; taper:number; flare:number;
 wall:number; bottom:number; ribs:number; depth:number; intensity:number; frequency:number; twist:number; phase:number; smoothness:number;
 sides:number; rounding:number; aspect:number; petals:number; petalDepth:number; points:Point[];
 color:string; material:typeof materials[number]; density:number; nozzle:number; printerX:number; printerY:number; printerZ:number;
};
export type Quality = 'draft'|'standard'|'high';
export const ranges:Record<string,readonly [number,number,number]> = {
 height:[30,400,1],diameter:[30,250,1],baseDiameter:[20,250,1],opening:[10,250,1],neck:[15,250,1],neckHeight:[5,100,1],shoulder:[.25,.7,.01],curvature:[-.2,.2,.01],taper:[-.2,.2,.01],flare:[0,20,.5],
 wall:[.6,8,.1],bottom:[.8,15,.1],ribs:[3,64,1],depth:[0,10,.1],intensity:[0,1,.05],frequency:[1,16,1],twist:[-360,360,5],phase:[0,360,5],smoothness:[0,1,.05],sides:[3,16,1],rounding:[0,1,.05],aspect:[.5,2,.05],petals:[3,16,1],petalDepth:[0,.3,.01],density:[.5,3,.01],nozzle:[.2,1.2,.05],printerX:[50,1000,1],printerY:[50,1000,1],printerZ:[50,1000,1],
};
export const defaults:Config = {
 version:1,mode:'hollow',profile:'classic',pattern:'vertical-ribs',section:'circle',height:150,diameter:90,baseDiameter:64,opening:54,neck:60,neckHeight:25,shoulder:.55,curvature:0,taper:0,flare:0,
 wall:2,bottom:2,ribs:24,depth:1.4,intensity:1,frequency:5,twist:0,phase:0,smoothness:1,sides:6,rounding:.5,aspect:1,petals:6,petalDepth:.08,
 points:[{t:0,r:.72},{t:.35,r:1},{t:.7,r:.8},{t:1,r:.64}],color:'#b5a2dd',material:'ceramic',density:1.24,nozzle:.4,printerX:220,printerY:220,printerZ:250,
};
function record(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value);}
export function parseConfig(value:unknown):Config {
 if(!record(value)||Object.keys(value).length!==Object.keys(defaults).length||Object.keys(value).some(k=>!(k in defaults)))throw Error('Project must contain exactly the supported version 1 settings.');
 if(value.version!==1)throw Error('Unsupported project version.');
 for(const [key,[min,max]] of Object.entries(ranges)){const v=value[key];if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error(`${key} must be between ${min} and ${max}.`);}
 for(const key of ['ribs','frequency','sides','petals'])if(!Number.isInteger(value[key]))throw Error(`${key} must be a whole number.`);
 for(const [key,values] of Object.entries({mode:['hollow','spiral'],profile:profiles,pattern:patterns,section:sections,material:materials}))if(typeof value[key]!=='string'||!values.includes(value[key] as never))throw Error(`Unsupported ${key}.`);
 if(typeof value.color!=='string'||!/^#[0-9a-f]{6}$/i.test(value.color))throw Error('Choose a six-digit preview color.');
 if(!Array.isArray(value.points)||value.points.length<3||value.points.length>10)throw Error('Use 3–10 profile points.');
 const points:Point[]=value.points.map((p:unknown)=>{if(!record(p)||Object.keys(p).length!==2||typeof p.t!=='number'||typeof p.r!=='number'||!Number.isFinite(p.t)||!Number.isFinite(p.r)||p.t<0||p.t>1||p.r<.2||p.r>1.6)throw Error('Invalid profile point.');return {t:p.t,r:p.r};});
 if(points[0].t!==0||points.at(-1)?.t!==1||points.some((p,i)=>i>0&&p.t-points[i-1].t<.04-1e-9))throw Error('Profile heights must run from 0 to 1, separated by at least 0.04.');
 const config={...value,points} as Config;
 if(config.mode==='hollow'&&config.bottom>=config.height/3)throw Error('Base thickness must be less than one third of the height.');
 if(config.profile==='bottle'&&config.neckHeight>=config.height*(.95-config.shoulder))throw Error('Shorten the neck or lower the shoulder to leave a smooth transition.');
 return config;
}
export function readProject(text:string):Config{if(text.length>12000)throw Error('Project is too large (12 KB maximum).');let value:unknown;try{value=JSON.parse(text);}catch{throw Error('Project is not valid JSON.');}return parseConfig(value);}
export function shareFragment(config:Config){return '#vase='+encodeURIComponent(JSON.stringify(parseConfig(config)));}
export function readFragment(fragment:string){if(fragment.length>24000||!fragment.startsWith('#vase='))throw Error('Invalid vase share link.');try{return readProject(decodeURIComponent(fragment.slice(6)));}catch(e){throw Error(e instanceof Error?e.message:'Invalid vase share link.');}}
export function geometryKey(c:Config,quality:Quality){const {color,material,density,nozzle,printerX,printerY,printerZ,...shape}=c;return JSON.stringify([shape,quality]);}
export function scaleToFit(c:Config,dimensions:number[]):Config {const scale=Math.min(c.printerX/dimensions[0],c.printerY/dimensions[1],c.printerZ/dimensions[2],1)*.99;const next={...c};for(const key of ['height','diameter','baseDiameter','opening','neck','neckHeight','wall','bottom','flare','depth'] as const)next[key]*=scale;return parseConfig(next);}
