export const shapes=['flat','curved','cylinder','circle','heart','nightlight'] as const;
export const qualities={draft:150,standard:300,high:500,ultra:800,custom:300} as const;
export type Crop={x:number;y:number;width:number;height:number};
export type Settings={version:1;shape:typeof shapes[number];width:number;height:number;diameter:number;angle:number;min:number;max:number;lockAspect:boolean;fit:'contain'|'cover'|'stretch';units:'mm'|'in';brightness:number;contrast:number;gamma:number;black:number;white:number;invert:boolean;flipX:boolean;flipY:boolean;rotation:0|90|180|270;grayscale:'luma'|'linear';background:number;crop:Crop;frame:boolean;frameWidth:number;frameThickness:number;cornerRadius:number;quality:keyof typeof qualities;customSamples:number;seamBlend:number;nightCurved:boolean};
export const defaults:Settings={version:1,shape:'flat',width:100,height:100*2/3,diameter:80,angle:60,min:.8,max:3,lockAspect:true,fit:'cover',units:'mm',brightness:0,contrast:1,gamma:1,black:0,white:1,invert:false,flipX:false,flipY:false,rotation:0,grayscale:'luma',background:1,crop:{x:0,y:0,width:1,height:1},frame:false,frameWidth:3,frameThickness:3,cornerRadius:0,quality:'standard',customSamples:300,seamBlend:.03,nightCurved:true};
export const limits:Record<string,readonly[number,number,number]>={width:[20,400,1],height:[10,400,1],diameter:[20,200,1],angle:[5,180,1],min:[.3,8,.1],max:[.3,8,.1],brightness:[-.8,.8,.02],contrast:[0,3,.05],gamma:[.2,4,.05],black:[0,.95,.01],white:[.05,1,.01],background:[0,1,.05],frameWidth:[.5,20,.5],frameThickness:[.3,12,.1],cornerRadius:[0,40,1],customSamples:[32,800,1],seamBlend:[0,.2,.01]};
const isObject=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function validateSettings(v:unknown):Settings{
 if(!isObject(v)||Object.keys(v).length!==Object.keys(defaults).length||Object.keys(v).some(k=>!(k in defaults)))throw Error('Use a complete supported version 1 settings file.');
 if(v.version!==1)throw Error('Unsupported settings version.');
 for(const [key,[low,high]] of Object.entries(limits)){const n=v[key];if(typeof n!=='number'||!Number.isFinite(n)||n<low||n>high)throw Error(`${key} must be between ${low} and ${high}.`);}
 for(const key of ['lockAspect','invert','flipX','flipY','frame','nightCurved'])if(typeof v[key]!=='boolean')throw Error(`Invalid ${key}.`);
 const enums:Record<string,readonly unknown[]>={shape:shapes,fit:['contain','cover','stretch'],units:['mm','in'],rotation:[0,90,180,270],grayscale:['luma','linear'],quality:Object.keys(qualities)};
 for(const [key,values] of Object.entries(enums))if(!values.includes(v[key]))throw Error(`Unsupported ${key}.`);
 if(!Number.isInteger(v.customSamples))throw Error('Sample count must be a whole number.');
 const crop=v.crop;if(!isObject(crop)||Object.keys(crop).sort().join(',')!=='height,width,x,y'||Object.values(crop).some(x=>typeof x!=='number'||!Number.isFinite(x)))throw Error('Invalid crop.');
 const c=v as unknown as Settings;
 if(c.crop.x<0||c.crop.y<0||c.crop.width<.02||c.crop.height<.02||c.crop.x+c.crop.width>1.000001||c.crop.y+c.crop.height>1.000001)throw Error('Crop must stay inside the image and retain at least 2% per dimension.');
 if(c.max<c.min)throw Error('Maximum thickness must be at least the minimum thickness.');
 if(c.white-c.black<.05-1e-9)throw Error('White point must be at least 0.05 above black point.');
 if(c.shape==='flat'&&c.cornerRadius>Math.min(c.width,c.height)/2)throw Error('Corner radius cannot exceed half the smaller artwork dimension.');
 if((c.shape==='curved'||c.shape==='nightlight'&&c.nightCurved)&&c.frame&&c.angle*(c.width+2*c.frameWidth)/c.width>=360)throw Error('The frame would wrap into itself. Reduce the curve angle or frame width.');
 return {...c,crop:{...c.crop}};
}
export function parseSettings(text:string):Settings{if(text.length>8000)throw Error('Settings exceed 8 KB.');let value:unknown;try{value=JSON.parse(text);}catch{throw Error('Settings are not valid JSON.');}return validateSettings(value);}
export function settingsFragment(c:Settings){return '#litho='+encodeURIComponent(JSON.stringify(validateSettings(c)));}
export function parseFragment(hash:string){if(hash.length>16000||!hash.startsWith('#litho='))throw Error('Invalid settings link.');return parseSettings(decodeURIComponent(hash.slice(7)));}
export const mmToInches=(mm:number)=>mm/25.4;
export const inchesToMM=(inches:number)=>inches*25.4;
export function aspectOf(width:number,height:number,c:Settings){const ratio=width*c.crop.width/(height*c.crop.height);return c.rotation%180?1/ratio:ratio;}
export function artworkSize(c:Settings):[number,number]{return c.shape==='cylinder'?[Math.PI*c.diameter,c.height]:c.shape==='circle'?[c.width,c.width]:[c.width,c.height];}
export function editDimension(c:Settings,key:'width'|'height',value:number,ratio:number):Settings{const n={...c,[key]:value};if(c.lockAspect&&!['circle','cylinder'].includes(c.shape)){if(key==='width')n.height=value/ratio;else n.width=value*ratio;}return n;}
export function qualityPlan(c:Settings,purpose:'interactive'|'preview'|'export',deviceMemory=8){
 const selected=c.quality==='custom'?c.customSamples:qualities[c.quality];
 const target=purpose==='interactive'?64:purpose==='preview'?Math.min(150,selected):selected;
 if(purpose==='export'&&deviceMemory<=4&&target>500)throw Error('This device reports limited memory. Choose High (500 samples) or lower.');
 const [w,h]=artworkSize(c),cols=Math.max(8,Math.round(target*Math.min(1,w/h))),rows=Math.max(8,Math.round(target*Math.min(1,h/w)));
 const polar=['circle','heart'].includes(c.shape)||(c.shape==='flat'&&c.cornerRadius>0),angular=polar?Math.ceil(target*2/4)*4:0,radial=polar?Math.ceil(target/2):0;
 const vertices=polar?2*(angular*(radial+(c.frame?1:0))+1):2*(cols+(c.frame&&c.shape!=='cylinder'?2:0))*(rows+(c.frame?2:0));
 const triangles=Math.ceil(vertices*2),estimatedMemory=vertices*120+triangles*64;
 if(vertices>1400000||triangles>2800000||estimatedMemory>350*1024**2)throw Error('This shape exceeds the mesh memory budget. Reduce resolution or frame detail.');
 return {target,cols,rows,angular,radial,vertices,triangles,estimatedMemory,stlBytes:84+50*triangles,spacingX:w/(cols-1),spacingY:h/(rows-1),purpose};
}
export const presets=[
 {id:'portrait',name:'Balanced portrait',settings:{...defaults}},
 {id:'detail',name:'High-detail photograph',settings:{...defaults,width:150,height:100,quality:'high' as const}},
 {id:'curved',name:'Curved display',settings:{...defaults,shape:'curved' as const,frame:true,angle:70}},
 {id:'gift',name:'Small personalized gift',settings:{...defaults,width:65,height:65*2/3,frame:true,frameWidth:2}},
 {id:'nightlight',name:'Night-light panel',settings:{...defaults,shape:'nightlight' as const,width:75,height:100,lockAspect:false,angle:45,frame:true,frameWidth:2}},
];
