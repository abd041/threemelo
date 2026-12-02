import {validateProject, type Project} from './state.ts';
export async function savedProject(action: 'save'|'load'|'clear',project?: Project): Promise<Project | undefined> {
  if (!globalThis.indexedDB) throw Error('Browser storage is unavailable. Download a project file instead.');
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('threemelo-shirt',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('projects');
    request.onerror=()=>reject(Error('Could not open browser storage. Download a project file instead.'));
    request.onblocked=()=>reject(Error('Close other ThreeMelo tabs and try again.'));
    request.onsuccess=()=>{
      const db=request.result;const tx=db.transaction('projects',action==='load'?'readonly':'readwrite'),store=tx.objectStore('projects');
      const operation=action==='save'?store.put(project,'current'):action==='clear'?store.delete('current'):store.get('current');
      let result: Project | undefined;
      operation.onsuccess=()=>{if(action==='load'&&operation.result){try{result=validateProject(operation.result);}catch{tx.abort();}}};
      tx.oncomplete=()=>{db.close();resolve(result);};
      tx.onabort=tx.onerror=()=>{db.close();reject(Error('Project storage failed or is full. Download a project file instead.'));};
    };
  });
}
