export type Placement = {x:number;y:number;scale:number;rotation:number;fit:'contain'|'cover'|'stretch';flipX:boolean;flipY:boolean};
export const placement:Placement={x:0,y:0,scale:1,rotation:0,fit:'contain',flipX:false,flipY:false};
export const finishes={glossy:{roughness:.21,clearcoat:.8},matte:{roughness:.82,clearcoat:0},satin:{roughness:.42,clearcoat:.2},enamel:{roughness:.26,clearcoat:1},stoneware:{roughness:.7,clearcoat:.08}};
export const shapes=[
  {id:'classic',name:'Classic · 11 oz style',diameter:8,height:9.5,base:8,wall:.3,handleWidth:3,handleHeight:6.2,handleThickness:.8},
  {id:'large',name:'Large · 15 oz style',diameter:8.8,height:11.5,base:8.4,wall:.32,handleWidth:3.3,handleHeight:7.5,handleThickness:.85},
  {id:'latte',name:'Tall latte',diameter:8.5,height:14,base:5.8,wall:.3,handleWidth:3.1,handleHeight:9,handleThickness:.7},
  {id:'espresso',name:'Espresso cup',diameter:5.6,height:5.5,base:4.8,wall:.25,handleWidth:1.8,handleHeight:3.3,handleThickness:.6},
  {id:'wide',name:'Wide coffee mug',diameter:10,height:8,base:9,wall:.35,handleWidth:3.1,handleHeight:5,handleThickness:.9},
  {id:'camp',name:'Enamel camping',diameter:9,height:8.5,base:8.8,wall:.15,handleWidth:2.8,handleHeight:5.5,handleThickness:.55},
  {id:'modern',name:'Minimal modern',diameter:7.4,height:10.5,base:7.4,wall:.4,handleWidth:2.5,handleHeight:6.8,handleThickness:.65},
  {id:'tapered',name:'Tapered ceramic',diameter:9,height:10,base:6.4,wall:.35,handleWidth:3,handleHeight:6.5,handleThickness:.8},
] as const;
export const scenes=[
  {id:'white',name:'White studio',background:'#f3f3f1',light:3,ambient:1.1,environment:1},
  {id:'warm',name:'Warm beige',background:'#e8ded0',light:3.4,ambient:1,environment:1},
  {id:'dark',name:'Dark studio',background:'#20212a',light:4,ambient:.6,environment:1.3},
  {id:'pastel',name:'Soft lavender',background:'#ded9ef',light:3,ambient:1.2,environment:.9},
  {id:'gray',name:'Neutral gray',background:'#bfc2c5',light:3,ambient:1,environment:1},
  {id:'transparent',name:'Transparent',background:'#ffffff',light:3,ambient:1.1,environment:1},
  {id:'product',name:'Product spotlight',background:'#d6ddd7',light:4,ambient:.7,environment:1.2},
] as const;
export const defaults={preset:'classic',diameter:8,height:9.5,base:8,wall:.3,handleWidth:3,handleHeight:6.2,handleThickness:.8,color:'#f5f1e7',inside:'#f5f1e7',handleColor:'#f5f1e7',rim:'#f5f1e7',linked:true,finish:'glossy' as keyof typeof finishes,mode:'double' as 'front'|'back'|'double'|'wrap',sameBack:true,wrap:300,offset:0,front:{...placement},back:{...placement},scene:'warm',background:'#e8ded0',transparent:false,ground:true,shadow:true,shadowOpacity:.25,light:3.4,ambient:1,environment:1,direction:45,softness:3,spin:false,speed:1};
export type Config=typeof defaults;
export type Side='front'|'back';
export const ranges={diameter:[4,14,.1],height:[5,16,.1],base:[4,14,.1],wall:[.15,.6,.05],handleWidth:[1.2,4,.1],handleHeight:[2,10,.1],handleThickness:[.4,1.2,.05],wrap:[30,360,5],offset:[-180,180,1],shadowOpacity:[0,.7,.05],light:[0,6,.1],ambient:[0,3,.1],environment:[0,3,.1],direction:[-180,180,5],softness:[1,6,1],speed:[.2,3,.1]} as const;
export function normalize(input:unknown):Config {
  const c:Config=structuredClone(defaults);
  if(!input||typeof input!=='object'||Array.isArray(input))return c;
  const v=input as Record<string,unknown>;
  for(const [key,[min,max]]of Object.entries(ranges)){const n=v[key];if(typeof n==='number'&&Number.isFinite(n))Object.assign(c,{[key]:Math.max(min,Math.min(max,n))});}
  for(const key of ['color','inside','handleColor','rim','background'] as const)if(typeof v[key]==='string'&&/^#[0-9a-f]{6}$/i.test(v[key]))c[key]=v[key];
  for(const key of ['linked','sameBack','transparent','ground','shadow','spin'] as const)if(typeof v[key]==='boolean')c[key]=v[key];
  if(typeof v.finish==='string'&&Object.hasOwn(finishes,v.finish))c.finish=v.finish as Config['finish'];
  if(['front','back','double','wrap'].includes(String(v.mode)))c.mode=v.mode as Config['mode'];
  if(shapes.some(s=>s.id===v.preset))c.preset=v.preset as string;
  if(scenes.some(s=>s.id===v.scene))c.scene=v.scene as string;
  for(const side of ['front','back'] as const){const p=v[side] as Partial<Placement>|undefined;if(!p||typeof p!=='object')continue;
    for(const key of ['x','y','scale','rotation'] as const){const n=p[key],lo=key==='scale'?.1:key==='rotation'?-180:-100,hi=key==='scale'?3:key==='rotation'?180:100;if(typeof n==='number'&&Number.isFinite(n))c[side][key]=Math.min(hi,Math.max(lo,n));}
    if(['contain','cover','stretch'].includes(String(p.fit)))c[side].fit=p.fit!;
    if(typeof p.flipX==='boolean')c[side].flipX=p.flipX;if(typeof p.flipY==='boolean')c[side].flipY=p.flipY;
  }
  c.handleHeight=Math.min(c.handleHeight,c.height-c.handleThickness-1);
  return c;
}
export function serialize(c:Config){return JSON.stringify({version:1,settings:normalize(c)});}
export function deserialize(raw:string){if(raw.length>6000)throw Error('Configuration link is too long.');const v=JSON.parse(raw);if(v?.version!==1||!v.settings||typeof v.settings!=='object')throw Error('Unsupported configuration.');return normalize(v.settings);}
export function exportSize(edge:number,ratio:string):[number,number]{
  if(!Number.isInteger(edge)||edge<128||edge>4096)throw Error('Choose an image edge between 128 and 4096 pixels.');
  const ratios:Record<string,[number,number]>={'1:1':[1,1],'4:5':[4,5],'3:2':[3,2],'16:9':[16,9],'2:3':[2,3]};const r=ratios[ratio];if(!r)throw Error('Choose a supported aspect ratio.');return [Math.round(edge*r[0]/Math.max(...r)),Math.round(edge*r[1]/Math.max(...r))];
}
export function filename(w:number,h:number,format:string,view=''){if(!['png','jpeg','webp'].includes(format))throw Error('Unsupported image format.');return `threemelo-mug-mockup-${w}x${h}${view?'-'+view.replace(/[^a-z]/g,''):''}.${format==='jpeg'?'jpg':format}`;}
export type History={past:Config[];present:Config;future:Config[]};
export function historyStep(h:History,next:Config|'undo'|'redo'):History{if(next==='undo')return h.past.length?{past:h.past.slice(0,-1),present:h.past.at(-1)!,future:[h.present,...h.future].slice(0,40)}:h;if(next==='redo')return h.future.length?{past:[...h.past,h.present].slice(-40),present:h.future[0],future:h.future.slice(1)}:h;const c=normalize(next);return JSON.stringify(c)===JSON.stringify(h.present)?h:{past:[...h.past,h.present].slice(-40),present:c,future:[]};}
