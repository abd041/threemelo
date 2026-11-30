'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {initialWorkspace,validateWorkspace,decodeWorkspace,parameterValues,STORAGE_KEY} from '../../lib/graph/config.mjs';

export function samplingKey(graph,parameters) {
  const {mode,x,y,z,a,b,c,d,zmin,zmax,resolution,points,connect,contours,levels}=graph;
  return JSON.stringify([mode,x,y,z,a,b,c,d,zmin,zmax,resolution,points,connect,contours,levels,parameterValues(parameters)]);
}
export function useWorkspace() {
  const [workspace,setWorkspace]=useState(initialWorkspace),[hydrated,setHydrated]=useState(false),[notice,setNotice]=useState(''),[records,setRecords]=useState({}),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0),[historyState,setHistoryState]=useState([0,0]);
  const [restoreRevision,setRestoreRevision]=useState(0);
  const current=useRef(workspace),history=useRef({past:[],future:[]}),cache=useRef({}),workerRef=useRef(null),cancelRef=useRef(()=>{}),restoreFailed=useRef(false);
  useEffect(()=>{
    function restore(){
    let restored;
    try {
      if(location.hash.startsWith('#graph='))restored=decodeWorkspace(location.hash.slice(7));
      else {const raw=localStorage.getItem(STORAGE_KEY);if(raw){if(raw.length>200000)throw Error('Saved workspace is too large.');restored=validateWorkspace(JSON.parse(raw));}}
      if(restored){restoreFailed.current=false;current.current=restored;setWorkspace(restored);history.current={past:[],future:[]};setHistoryState([0,0]);setRestoreRevision(v=>v+1);setNotice(location.hash.startsWith('#graph=')?'Shared workspace restored.':'Saved workspace restored.');}
    }catch(e){restoreFailed.current=true;const fallback=initialWorkspace();current.current=fallback;setWorkspace(fallback);setRestoreRevision(v=>v+1);setNotice(`${e.message} The default workspace is available; your previously saved workspace is preserved.`);}
    setHydrated(true);
    }
    restore();const hashChange=()=>{if(location.hash.startsWith('#graph='))restore();};window.addEventListener('hashchange',hashChange);return()=>window.removeEventListener('hashchange',hashChange);
  },[]);
  const commit=useCallback(next=>{
    try {
      const value=validateWorkspace(typeof next==='function'?next(current.current):next);
      restoreFailed.current=false;
      history.current.past.push(current.current);history.current.past=history.current.past.slice(-30);history.current.future=[];
      current.current=value;setWorkspace(value);setHistoryState([history.current.past.length,0]);return true;
    }catch(e){setNotice(e.message);return false;}
  },[]);
  function travel(direction) {
    const source=direction==='undo'?'past':'future',target=direction==='undo'?'future':'past';if(!history.current[source].length)return;
    history.current[target].push(current.current);current.current=history.current[source].pop();setWorkspace(current.current);setHistoryState([history.current.past.length,history.current.future.length]);
  }
  useEffect(()=>{
    if(!hydrated)return;
    let gone=false,worker=null,timer;
    const next={};for(const g of workspace.graphs)if(cache.current[g.id])next[g.id]=cache.current[g.id];cache.current=next;setRecords({...next});
    const pending=workspace.graphs.filter(g=>next[g.id]?.key!==samplingKey(g,workspace.parameters));
    setBusy(pending.length>0);
    function stop(){gone=true;clearTimeout(timer);worker?.terminate();workerRef.current=null;}
    cancelRef.current=()=>{stop();setBusy(false);setNotice('Sampling cancelled. Previous valid graphs are retained. Choose Retry sampling to update.');};
    function run() {
      if(gone)return;
      const graph=pending.shift();
      if(!graph){worker?.terminate();workerRef.current=null;setBusy(false);setNotice(message=>message==='Sampling the expression…'?'Graph updated.':message);return;}
      if(!worker){
        try{worker=new Worker(new URL('./graph-worker.js',import.meta.url));workerRef.current=worker;}
        catch(e){setNotice(`The sampling worker could not start: ${e.message}`);setBusy(false);return;}
      }
      worker.onmessage=({data})=>{
        if(gone)return;
        const previous=cache.current[graph.id],key=samplingKey(graph,workspace.parameters);
        cache.current[graph.id]=data.error?{...previous,key,error:data.error}:{key,graph,result:data.result,error:''};
        setRecords({...cache.current});run();
      };
      worker.onerror=()=>{if(gone)return;cache.current[graph.id]={...cache.current[graph.id],error:'Sampling failed. Reduce resolution and retry.'};setRecords({...cache.current});worker.terminate();worker=null;run();};
      worker.postMessage({graph,parameters:parameterValues(workspace.parameters)});
    }
    timer=setTimeout(run,160);return stop;
  },[workspace,hydrated,retry]);
  useEffect(()=>{
    if(!hydrated||busy||restoreFailed.current||workspace.graphs.some(g=>!records[g.id]?.result||records[g.id].error||records[g.id].key!==samplingKey(g,workspace.parameters)))return;
    const timer=setTimeout(()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(workspace));}catch{setNotice('Browser storage is unavailable. Your workspace still works; use a share link to save it.');}},600);
    return()=>clearTimeout(timer);
  },[workspace,hydrated,busy,records]);
  function reset(){cancelRef.current();try{localStorage.removeItem(STORAGE_KEY);window.history.replaceState(null,'',location.pathname+location.search);}catch{}commit(initialWorkspace());setNotice('Workspace reset. Undo is available for this session.');}
  return {workspace,commit,records,busy,hydrated,restoreRevision,notice,setNotice,undo:()=>travel('undo'),redo:()=>travel('redo'),canUndo:historyState[0]>0,canRedo:historyState[1]>0,reset,cancel:()=>cancelRef.current(),retry:()=>{cache.current={};setRetry(v=>v+1);}};
}
