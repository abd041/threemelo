import type {Settings} from './config.ts';
export type Raster={width:number;height:number;pixels:Uint8ClampedArray};
export type ImageHeader={format:'png'|'jpeg'|'webp';width:number;height:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export function inspectImage(bytes:Uint8Array,fileSize:number):ImageHeader{
 if(fileSize<=0||fileSize>20_000_000)throw Error('Choose an image no larger than 20 MB.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let format:ImageHeader['format']|undefined,width=0,height=0;
 const ascii=(offset:number,count:number)=>String.fromCharCode(...bytes.slice(offset,offset+count));
 if(bytes.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)&&ascii(12,4)==='IHDR'){format='png';width=view.getUint32(16);height=view.getUint32(20);}
 else if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216){format='jpeg';let offset=2;while(offset+8<bytes.length){if(bytes[offset]!==255)throw Error('Invalid JPEG header.');while(offset<bytes.length&&bytes[offset]===255)offset++;if(offset+3>bytes.length)break;const marker=bytes[offset++];if(marker===217||marker===218)break;if(marker===1||(marker>=208&&marker<=215))continue;const length=view.getUint16(offset);if(length<2)throw Error('Invalid JPEG segment.');if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){if(length<8||offset+7>bytes.length)throw Error('Invalid JPEG frame header.');height=view.getUint16(offset+3);width=view.getUint16(offset+5);break;}offset+=length;}}
 else if(bytes.length>=25&&ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'){format='webp';const chunk=ascii(12,4);if(chunk==='VP8X'&&bytes.length>=30){if(bytes[20]&2)throw Error('Animated WebP is not supported. Choose a still image.');width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16);height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16);}else if(chunk==='VP8 '&&bytes.length>=30&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42){width=view.getUint16(26,true)&16383;height=view.getUint16(28,true)&16383;}else if(chunk==='VP8L'&&bytes[20]===47){width=1+bytes[21]+((bytes[22]&63)<<8);height=1+(bytes[22]>>6)+(bytes[23]<<2)+((bytes[24]&15)<<10);}}
 if(!format||!width||!height)throw Error('This is not a supported PNG, JPEG or WebP image, or its header is damaged or too large.');
 if(width>16000||height>16000||width*height>32_000_000)throw Error('Image exceeds 32 megapixels or 16,000 pixels on one side. Resize it before loading.');
 return {format,width,height};
}
export function grayscale(r:number,g:number,b:number,a:number,background:number,method:'luma'|'linear'){
 const channel=(v:number)=>{v=(v*a+255*background*(1-a))/255;return method==='linear'?(v<=.04045?v/12.92:((v+.055)/1.055)**2.4):v;};
 return clamp(.2126*channel(r)+.7152*channel(g)+.0722*channel(b));
}
export function adjustLuminance(value:number,c:Settings){const leveled=clamp((value-c.black)/(c.white-c.black));return clamp((leveled-.5)*c.contrast+.5+c.brightness)**(1/c.gamma);}
export function thickness(value:number,c:Pick<Settings,'min'|'max'|'invert'>){if(!Number.isFinite(value)||value<0||value>1||!Number.isFinite(c.min)||!Number.isFinite(c.max)||c.min<=0||c.max<c.min)throw Error('Invalid luminance or thickness.');return c.min+(c.invert?value:1-value)*(c.max-c.min);}
export function prepareLuminance(source:Raster,c:Settings):Float32Array{if(!Number.isInteger(source.width)||!Number.isInteger(source.height)||source.width<1||source.height<1||source.width*source.height>6_000_000||source.pixels.length!==source.width*source.height*4)throw Error('Invalid working image.');const out=new Float32Array(source.width*source.height);for(let i=0;i<out.length;i++){const k=i*4;out[i]=adjustLuminance(grayscale(source.pixels[k],source.pixels[k+1],source.pixels[k+2],source.pixels[k+3]/255,c.background,c.grayscale),c);}return out;}
export function sourceUV(u:number,v:number,c:Settings,sourceAspect:number,targetAspect:number):[number,number]|null{
 if(c.fit!=='stretch'){const ratio=sourceAspect/targetAspect;if(c.fit==='contain'){if(ratio>1)v=(v-.5)*ratio+.5;else u=(u-.5)/ratio+.5;}else{if(ratio>1)u=(u-.5)/ratio+.5;else v=(v-.5)*ratio+.5;}}
 if(u<0||u>1||v<0||v>1)return null;
 if(c.flipX)u=1-u;if(c.flipY)v=1-v;
 let x=u,y=v;switch(c.rotation){case 90:x=v;y=1-u;break;case 180:x=1-u;y=1-v;break;case 270:x=1-v;y=u;break;}
 return [c.crop.x+x*c.crop.width,c.crop.y+y*c.crop.height];
}
export function bilinear(data:Float32Array,width:number,height:number,u:number,v:number){const x=clamp(u)*(width-1),y=clamp(v)*(height-1),ix=Math.floor(x),iy=Math.floor(y),jx=Math.min(width-1,ix+1),jy=Math.min(height-1,iy+1),fx=x-ix,fy=y-iy;return (data[iy*width+ix]*(1-fx)+data[iy*width+jx]*fx)*(1-fy)+(data[jy*width+ix]*(1-fx)+data[jy*width+jx]*fx)*fy;}
export function makeSampler(source:Raster,c:Settings,targetAspect:number){const data=prepareLuminance(source,c),rawRatio=source.width*c.crop.width/(source.height*c.crop.height),aspect=c.rotation%180?1/rawRatio:rawRatio;const sample=(u:number,v:number)=>{const uv=sourceUV(u,v,c,aspect,targetAspect);return uv?bilinear(data,source.width,source.height,uv[0],uv[1]):adjustLuminance(c.background,c);};return (u:number,v:number)=>{if(c.shape!=='cylinder'||c.seamBlend===0)return sample(u,v);const distance=Math.min(u,1-u);if(distance>=c.seamBlend)return sample(u,v);const other=sample(1-u,v),own=sample(u,v),blend=.5*(1-distance/c.seamBlend);return own*(1-blend)+other*blend;};}
export function attenuation(t:number,intensity:number,ambient:number,temperature:'warm'|'neutral'|'cool'):[number,number,number]{const transmitted=clamp(ambient+intensity*Math.exp(-.7*t)),rgb=temperature==='warm'?[1,.85,.61]:temperature==='cool'?[.76,.88,1]:[1,.97,.9];return rgb.map(x=>Math.round(255*transmitted*x)) as [number,number,number];}
export function patternSample():Raster{const width=600,height=400,pixels=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const ring=Math.hypot(x-width*.5,y-height*.5),v=Math.round(128+78*Math.sin(ring*.06)+42*Math.cos(x*.025)*Math.sin(y*.025)),k=(y*width+x)*4;pixels.set([Math.max(0,Math.min(255,v)),Math.max(0,Math.min(255,v)),Math.max(0,Math.min(255,v)),255],k);}return {width,height,pixels};}
