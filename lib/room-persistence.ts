export interface StoredRoom { id: string; updated?: number; created?: number; [key: string]: unknown }
const KEY='threemelo-room-projects';
function fallback(): StoredRoom[] {
  const raw: unknown=JSON.parse(localStorage.getItem(KEY)||'[]');
  if(!Array.isArray(raw)) throw Error('Local project storage is damaged. Export the open room before clearing browser storage.');
  return raw.filter((v):v is StoredRoom=>!!v && typeof v==='object' && typeof v.id==='string');
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB) { reject(Error('IndexedDB unavailable')); return; }
    const request=indexedDB.open('threemelo-room',1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('projects')) request.result.createObjectStore('projects',{keyPath:'id'});};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(Error('Close other room planner tabs and retry saving.'));
  });
}
async function transaction<T>(mode:IDBTransactionMode, run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
  const db=await database();
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction('projects',mode); let result:T;
      const request=run(tx.objectStore('projects'));
      request.onsuccess=()=>{result=request.result;};
      // Request success is not a durable save: the transaction may still abort.
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(tx.error||Error('Project transaction aborted.'));
      tx.onerror=()=>reject(tx.error||Error('Project transaction failed.'));
    });
  } finally { db.close(); }
}
export async function listStoredRooms():Promise<StoredRoom[]> {
  let rows:StoredRoom[]=[]; let dbError:unknown;
  try { rows=await transaction('readonly',store=>store.getAll()); } catch(error) { dbError=error; }
  let local:StoredRoom[]=[];
  try { local=fallback(); } catch(error) { if(dbError) throw error; }
  const merged=new Map<string,StoredRoom>();
  for(const row of [...rows,...local]) if(!merged.has(row.id) || (row.updated||0)>(merged.get(row.id)?.updated||0)) merged.set(row.id,row);
  return [...merged.values()].sort((a,b)=>(b.updated||0)-(a.updated||0));
}
export async function saveStoredRoom(record:StoredRoom):Promise<StoredRoom> {
  const now=Date.now(), next={...record,created:record.created||now,updated:now};
  if(!record.id) throw Error('Project needs an ID before saving.');
  try { await transaction('readwrite',store=>store.put(next)); return next; }
  catch {
    try {
      const rows=fallback().filter(row=>row.id!==next.id); rows.push(next);
      // Never silently evict older projects to make room.
      localStorage.setItem(KEY,JSON.stringify(rows)); return next;
    } catch { throw Error('Browser storage refused the save. Export a project file as a backup.'); }
  }
}
export async function removeStoredRoom(id:string):Promise<void> {
  let dbFailed=false;
  try { await transaction('readwrite',store=>store.delete(id)); } catch { dbFailed=true; }
  try {
    const rows=fallback();
    if(dbFailed && !rows.some(row=>row.id===id)) throw Error('Could not reach the saved project.');
    localStorage.setItem(KEY,JSON.stringify(rows.filter(row=>row.id!==id)));
  } catch { throw Error('Could not remove every saved copy. Retry when browser storage is available.'); }
}
