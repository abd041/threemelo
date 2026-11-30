import type {Config,Point} from './config.ts';
const TAU=Math.PI*2;
// Smoothstep stays inside adjacent values, including at local maxima. No spline overshoot.
export function interpolate(points:Point[],t:number):number{for(let i=1;i<points.length;i++){if(t<=points[i].t){const a=points[i-1],b=points[i],u=Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t)));return a.r+(b.r-a.r)*u*u*(3-2*u);}}return points[points.length-1].r;}
export function profilePoints(c:Config):Point[]{
 const body=c.diameter/2,base=c.baseDiameter/2,lip=c.mode==='hollow'?c.opening/2+c.wall:c.opening/2;
 let p:Point[];
 switch(c.profile){
 case 'custom':return c.points.map(p=>({t:p.t,r:p.r*body}));
 case 'straight':return [{t:0,r:body},{t:1,r:body}];
 case 'tapered':p=[{t:0,r:base},{t:1,r:lip}];break;
 case 'hourglass':p=[{t:0,r:base},{t:.48,r:Math.min(base,lip)*.62},{t:1,r:lip}];break;
 case 'bottle':p=[{t:0,r:base},{t:c.shoulder,r:body},{t:1-c.neckHeight/c.height,r:c.neck/2},{t:1,r:lip}];break;
 case 'flared':p=[{t:0,r:base},{t:.6,r:body*.7},{t:1,r:lip}];break;
 case 'bell':p=[{t:0,r:base},{t:.2,r:body},{t:.72,r:body*.65},{t:1,r:lip}];break;
 case 'rounded':p=[{t:0,r:base},{t:.5,r:body},{t:1,r:lip}];break;
 case 'bulb':p=[{t:0,r:base},{t:.35,r:body},{t:.78,r:body*.65},{t:1,r:lip}];break;
 default:p=[{t:0,r:base},{t:c.shoulder,r:body},{t:1,r:lip}];
 }return p;
}
export function profileRadius(c:Config,t:number):number{const radius=interpolate(profilePoints(c),t);if(c.profile==='straight')return radius;return radius+c.diameter*.5*(c.curvature*Math.sin(Math.PI*t)+c.taper*Math.sin(TAU*t))+c.flare*(1-t)**8;}
function polygon(angle:number,sides:number,rounding:number){
 const sector=TAU/sides,local=((angle%sector)+sector)%sector-sector/2;
 const poly=Math.cos(Math.PI/sides)/Math.cos(local);
 // Radial blend, deliberately not marketed as an exact constant-radius fillet.
 return poly+(1-poly)*rounding;
}
export function sectionRadius(c:Config,a:number){switch(c.section){case 'ellipse':return 1/Math.sqrt((Math.cos(a)/c.aspect)**2+Math.sin(a)**2);case 'hexagon':return polygon(a,6,c.rounding);case 'octagon':return polygon(a,8,c.rounding);case 'rounded-triangle':return polygon(a,3,Math.max(.15,c.rounding));case 'rounded-polygon':return polygon(a,c.sides,c.rounding);case 'petal':return 1+c.petalDepth*Math.cos(c.petals*a);default:return 1;}}
export function outerRadius(c:Config,t:number,angle:number){
 const a=angle-c.twist*Math.PI/180*t,phase=c.phase*Math.PI/180;
 let r=profileRadius(c,t)*sectionRadius(c,a),wave=0;
 const theta=c.ribs*a+phase,vertical=TAU*c.frequency*t;
 const rib=(v:number)=>c.smoothness*Math.cos(v)+(1-c.smoothness)*2/Math.PI*Math.asin(Math.cos(v));
 switch(c.pattern){case 'vertical-ribs':case 'spiral-ribs':wave=rib(theta);break;case 'horizontal-waves':wave=Math.sin(vertical+phase);break;case 'diamond':wave=rib(theta)*Math.sin(vertical+phase);break;case 'petal':wave=.5+.5*Math.cos(theta);break;case 'alternating-waves':wave=Math.cos(theta+Math.sin(vertical+phase));break;case 'faceted':r*=polygon(a,c.sides,0);break;}
 return r+wave*c.depth*c.intensity;
}
