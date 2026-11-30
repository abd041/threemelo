import {generateGraph} from '../../lib/graph/sampling.mjs';
self.onmessage=({data})=>{
  try {
    const result=generateGraph(data.graph,data.parameters);
    self.postMessage({id:data.graph.id,result},[result.positions.buffer,result.indices.buffer,result.contours.buffer]);
  } catch(error) {self.postMessage({id:data.graph.id,error:error.message});}
};
