/** Rasterize the current SVG plan locally, keeping exact requested pixel dimensions. */
export async function planPng(svg: SVGSVGElement, width:number, height:number):Promise<string> {
  const copy=svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
  copy.setAttribute('width',String(width)); copy.setAttribute('height',String(height));
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));
  try {
    const image=new Image(); image.src=url; await image.decode();
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d'); if(!context)throw Error('Image export is unavailable in this browser.');
    context.fillStyle='#d9d4cc';context.fillRect(0,0,width,height);context.drawImage(image,0,0,width,height);
    return canvas.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}
