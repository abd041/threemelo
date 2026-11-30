import {defaults,parseConfig,type Config} from './config.ts';
export const presets:{id:string;name:string;description:string;config:Config}[]=[
 ['classic','Classic vessel','Soft shoulders and a generous body.',{pattern:'smooth'}],
 ['cylinder','Essential cylinder','A simple, straight-sided starting point.',{profile:'straight',pattern:'smooth',diameter:80,color:'#d5ccb9'}],
 ['nordic','Nordic ribs','Fine vertical ribs with a matte finish.',{ribs:36,depth:1.3,color:'#c1c8b5',material:'matte-pla'}],
 ['spiral','Spiral column','A twisting ribbed silhouette.',{profile:'straight',pattern:'spiral-ribs',twist:120,ribs:20,diameter:72,color:'#c39669',material:'silk'}],
 ['hourglass','Hourglass','A sculpted waist and open crown.',{profile:'hourglass',pattern:'smooth',baseDiameter:88,opening:84,height:160,color:'#d29f97'}],
 ['bulb','Bulb vase','A full lower body and narrow mouth.',{profile:'bulb',pattern:'smooth',diameter:110,height:140,opening:38,color:'#b6c9d6'}],
 ['hexagon','Hexagonal vessel','Six crisp faces, softened at the edges.',{profile:'straight',section:'hexagon',rounding:.12,pattern:'smooth',color:'#899ba6',material:'stone'}],
 ['diamond','Diamond texture','Crossed waves over a rounded body.',{profile:'rounded',pattern:'diamond',ribs:18,frequency:6,depth:1.8,color:'#c5afce'}],
 ['petal','Petal bloom','A six-lobed rim and floral cross-section.',{profile:'flared',section:'petal',opening:100,diameter:100,pattern:'smooth',petalDepth:.12,color:'#dfa8b8'}],
 ['bottle','Bottle neck','A quiet shoulder and elongated neck.',{profile:'bottle',pattern:'smooth',neck:40,opening:36,height:180,neckHeight:35,shoulder:.5,color:'#b7c2a2',material:'clay'}],
 ['wave','Wave vessel','Gentle horizontal ripples.',{profile:'rounded',pattern:'horizontal-waves',frequency:8,depth:2,color:'#d29b78',material:'terracotta'}],
 ['minimal','Japanese minimal','Restrained taper and a satin surface.',{profile:'tapered',baseDiameter:72,opening:58,height:165,pattern:'smooth',color:'#d9d3c7',material:'satin'}],
 ['bell','Bell form','A broad foot and curved upper wall.',{profile:'bell',baseDiameter:100,diameter:110,opening:50,pattern:'vertical-ribs',ribs:30,depth:1,color:'#a4bac9'}],
 ['facets','Faceted tower','Flat planes with a subtle twist.',{profile:'straight',pattern:'faceted',sides:8,twist:35,color:'#a5aaae',material:'stone'}],
].map(([id,name,description,overrides])=>({id:String(id),name:String(name),description:String(description),config:parseConfig({...defaults,...overrides as Partial<Config>})}));
export function randomize(c:Config,scope:'all'|'shape'|'pattern'|'appearance',seed:number):Config {
 let state=seed>>>0;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const p=presets[Math.floor(random()*presets.length)].config,next={...c,points:c.points.map(p=>({...p}))};
 if(scope==='all'||scope==='shape')for(const key of ['profile','height','diameter','baseDiameter','opening','neck','neckHeight','shoulder','curvature','taper','flare','section','sides','rounding','aspect','petals','petalDepth','points'] as const)Object.assign(next,{[key]:p[key]});
 if(scope==='all'||scope==='pattern'){next.pattern=p.pattern;next.ribs=12+Math.floor(random()*16);next.depth=.5+Math.round(random()*12)/10;next.frequency=3+Math.floor(random()*5);next.intensity=1;next.twist=p.pattern==='spiral-ribs'?60+Math.floor(random()*120):0;next.phase=0;next.smoothness=1;}
 if(scope==='all'||scope==='appearance'){next.color=p.color;next.material=p.material;}
 return parseConfig(next);
}
