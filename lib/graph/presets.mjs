import {makeGraph} from './config.mjs';
const tau=2*Math.PI;
const explicit=(id,name,z,range,category,description)=>({id,name,category,description,graph:makeGraph({name,z,a:-range,b:range,c:-range,d:range})});
const param=(id,name,x,y,z,a,b,c,d,description)=>({id,name,category:'Parametric surfaces',description,graph:makeGraph({name,mode:'parametric',x,y,z,a,b,c,d,resolution:64})});
const curve=(id,name,x,y,z,b,description)=>({id,name,category:'Parametric curves',description,graph:makeGraph({name,mode:'curve',x,y,z,a:0,b,resolution:400,gradient:false})});
const implicit=(id,name,z,b,description)=>({id,name,category:'Implicit surfaces',description,graph:makeGraph({name,mode:'implicit',z,a:-b,b,c:-b,d:b,zmin:-b,zmax:b,resolution:28})});
export const PRESETS=[
  explicit('plane','Horizontal plane','2',3,'Basic surfaces','A constant height places every point in a plane parallel to XY.'),
  explicit('inclined','Inclined plane','2x+3y',2,'Basic surfaces','Constant partial slopes: height increases by 2 per X unit and 3 per Y unit.'),
  explicit('paraboloid','Paraboloid','x^2+y^2',2,'Basic surfaces','Circular level sets surround the minimum at the origin.'),
  explicit('saddle','Saddle surface','x^2-y^2',2,'Basic surfaces','The surface curves upward along X and downward along Y.'),
  explicit('cone','Cone','sqrt(x^2+y^2)',3,'Basic surfaces','Height equals distance from the origin in the XY plane.'),
  explicit('sine','Sine wave','sin(x)',6,'Trigonometric surfaces','A sinusoid along X, unchanged in the Y direction.'),
  explicit('wave','Sinusoidal grid','sin(x)*cos(y)',6,'Trigonometric surfaces','Two perpendicular periodic factors create alternating peaks and valleys.'),
  explicit('ripple','Radial ripple','sin(sqrt(x^2+y^2))',8,'Trigonometric surfaces','Circular wavefronts depend only on distance from the origin.'),
  explicit('damped','Damped wave','exp(-(x^2+y^2)/10)*cos(3sqrt(x^2+y^2))',5,'Trigonometric surfaces','An exponential envelope reduces the oscillation amplitude outward.'),
  explicit('gaussian','Gaussian bell','exp(-(x^2+y^2))',2.5,'Exponential & rational','A smooth bell with a peak of 1; this is not a normalized probability density.'),
  explicit('decay','Exponential decay','exp(-sqrt(x^2+y^2))',4,'Exponential & rational','A radial exponential decreases with distance, with a sharp tip at the origin.'),
  explicit('hill','Rational hill','1/(1+x^2+y^2)',4,'Exponential & rational','A positive rational surface with no real poles and a maximum of 1.'),
  param('sphere','Sphere','2sin(u)*cos(v)','2sin(u)*sin(v)','2cos(u)',0,Math.PI,0,tau,'A sphere of radius 2, covered by polar and azimuthal parameters.'),
  param('torus','Torus','(2+0.7cos(v))*cos(u)','(2+0.7cos(v))*sin(u)','0.7sin(v)',0,tau,0,tau,'A ring with major radius 2 and tube radius 0.7.'),
  param('cylinder','Cylinder','2cos(u)','2sin(u)','v',0,tau,-2,2,'The open lateral wall of a cylinder of radius 2; end caps are not included.'),
  param('mobius','Möbius strip','(2+v*cos(u/2))*cos(u)','(2+v*cos(u/2))*sin(u)','v*sin(u/2)',0,tau,-.6,.6,'A half twist creates a nonorientable band with one boundary; shading may reveal its seam.'),
  param('helicoid','Helicoid','v*cos(u)','v*sin(u)','u/3',-tau,tau,-2,2,'A straight line rotates and rises to form a ruled surface.'),
  param('parametric-cone','Parametric cone','v*cos(u)','v*sin(u)','v',0,tau,0,3,'An open cone with circular cross sections; the apex collapses to a point.'),
  curve('helix','3D helix','2cos(t)','2sin(t)','t/3',4*tau,'Constant-radius turns climb linearly along the Z axis.'),
  curve('trefoil','Trefoil knot','sin(t)+2sin(2t)','cos(t)-2cos(2t)','-sin(3t)',tau,'A closed space curve forms a trefoil knot without surface meshing.'),
  curve('lissajous','Lissajous curve','sin(3t+pi/2)','sin(2t)','sin(5t)',tau,'Different frequencies trace a closed three-dimensional oscillation.'),
  curve('circle','Circular curve','2cos(t)','2sin(t)','0',tau,'A radius-2 circle lies in the XY plane.'),
  curve('spiral','Rising spiral','t*cos(t)/8','t*sin(t)/8','t/8',4*tau,'Both radius and height increase with the parameter.'),
  implicit('implicit-sphere','Implicit sphere','x^2+y^2+z^2-4',2.5,'The zero set encloses a sphere of radius 2; extraction approximates its boundary.'),
  implicit('ellipsoid','Ellipsoid','x^2/4+y^2/9+z^2/16-1',4.5,'Principal semiaxes are 2, 3 and 4 along X, Y and Z.'),
  implicit('double-cone','Double cone','x^2+y^2-z^2',3,'Both nappes of a cone meet at a singular apex.'),
  explicit('hemisphere','Upper hemisphere','sqrt(4-x^2-y^2)',2,'Basic surfaces','Only the upper half of a radius-2 sphere is single-valued in X and Y.'),
];
export function equationText(g) { return g.mode==='implicit'?`${g.z} = 0`:g.mode==='surface'?`z = ${g.z}`:g.mode==='points'?g.points:`x = ${g.x}; y = ${g.y}; z = ${g.z}`; }
export function domainText(g) { const a=g.mode==='curve'?'t':g.mode==='parametric'?'u':'x',b=g.mode==='parametric'?'v':'y',fmt=v=>Number(v.toFixed(3)); return `${a}: [${fmt(g.a)}, ${fmt(g.b)}]${g.mode==='curve'?'':`; ${b}: [${fmt(g.c)}, ${fmt(g.d)}]`}${g.mode==='implicit'?`; z: [${fmt(g.zmin)}, ${fmt(g.zmax)}]`:''}`; }
