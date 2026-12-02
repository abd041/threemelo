// Read dimensions before the browser allocates a decoded raster. MIME alone is not trusted.
export function imageDimensions(bytes: Uint8Array): [number, number] | null {
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ascii=(at:number,n:number)=>String.fromCharCode(...bytes.slice(at,at+n));
  if(bytes.length>=24&&v.getUint32(0)===0x89504e47&&ascii(12,4)==='IHDR')return [v.getUint32(16),v.getUint32(20)];
  if(bytes.length>=30&&ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'){
    const kind=ascii(12,4),u24=(at:number)=>bytes[at]+(bytes[at+1]<<8)+(bytes[at+2]<<16);
    if(kind==='VP8X')return [u24(24)+1,u24(27)+1];
    if(kind==='VP8 '&&bytes[23]===0x9d&&bytes[24]===0x01&&bytes[25]===0x2a)return [v.getUint16(26,true)&0x3fff,v.getUint16(28,true)&0x3fff];
    if(kind==='VP8L'&&bytes[20]===0x2f)return [1+((bytes[22]&0x3f)<<8|bytes[21]),1+((bytes[24]&15)<<10|bytes[23]<<2|bytes[22]>>6)];
  }
  if(bytes.length>4&&bytes[0]===255&&bytes[1]===216){let at=2;while(at+4<bytes.length){if(bytes[at++]!==255)break;while(bytes[at]===255)at++;const marker=bytes[at++];if(marker===0xda||marker===0xd9)break;const size=v.getUint16(at);if(size<2||at+size>bytes.length)break;if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&size>=7)return [v.getUint16(at+5),v.getUint16(at+3)];at+=size;}}
  return null;
}
export function validateDimensions(size: [number,number] | null){if(size&&(!size[0]||!size[1]||size[0]*size[1]>32000000||Math.max(...size)>16384))throw Error('Image exceeds 32 megapixels or 16,384 pixels on one edge. Resize it before uploading.');}
