export function cubeBinary(){
 const points=[[0,0,0],[10,0,0],[10,10,0],[0,10,0],[0,0,10],[10,0,10],[10,10,10],[0,10,10]];
 const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]];
 const b=new ArrayBuffer(684),v=new DataView(b);v.setUint32(80,12,true);faces.forEach((f,i)=>f.flatMap(p=>points[p]).forEach((n,j)=>v.setFloat32(96+i*50+j*4,n,true)));return b;
}
export function cubeAscii(){const b=cubeBinary(),v=new DataView(b);return 'solid cube\n'+Array.from({length:12},(_,i)=>'facet normal 0 0 0\nouter loop\n'+Array.from({length:3},(_,j)=>'vertex '+Array.from({length:3},(_,k)=>v.getFloat32(96+i*50+(j*3+k)*4,true)).join(' ')).join('\n')+'\nendloop\nendfacet').join('\n')+'\nendsolid cube';}
