import {analyzeMeshes} from '../../lib/model-viewer/analysis.ts';
self.onmessage=e=>{try{self.postMessage({id:e.data.id,result:analyzeMeshes(e.data.meshes)});}catch(error){self.postMessage({id:e.data.id,error:error instanceof Error?error.message:'Geometry analysis failed.'});}};
