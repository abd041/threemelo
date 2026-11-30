import {inspectImage} from '../../lib/lithophane/image.ts';
export async function decodePhoto(file){
 inspectImage(new Uint8Array(await file.slice(0,524288).arrayBuffer()),file.size);
 let bitmap;
 try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});if(bitmap.width*bitmap.height>32000000||Math.max(bitmap.width,bitmap.height)>16000)throw Error('Image exceeds the decoded pixel limit.');
 const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height),Math.sqrt(6000000/(bitmap.width*bitmap.height))),width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale)),canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,width,height);
 return {width,height,pixels:ctx.getImageData(0,0,width,height).data,originalWidth:bitmap.width,originalHeight:bitmap.height,bytes:file.size,name:file.name,file};
 }catch(error){if(error.message?.includes('limit'))throw error;throw Error('The image could not be decoded. Try another PNG, JPEG or WebP image.');}finally{bitmap?.close();}
}
