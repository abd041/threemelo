'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { defaults, geometryKey, validateConfig } from '../../lib/text/config.ts';
import { history, commit, undo, redo } from '../../lib/text/history.ts';
import { parseProject, project, serializeProject, inspectFont } from '../../lib/text/project.ts';
export function runWorker(message, onPhase = () => { }, timeout = 20000) {
    const worker = new Worker(new URL('./worker.js', import.meta.url));
    let timer, rejectTask;
    const promise = new Promise((resolve, reject) => { rejectTask = reject; timer = setTimeout(() => { worker.terminate(); reject(Error('Processing took too long. Use shorter text or a simpler font.')); }, timeout); worker.onmessage = ({ data }) => { if (data.phase) {
        onPhase(data.phase);
        return;
    } clearTimeout(timer); worker.terminate(); data.error ? reject(Error(data.error)) : resolve(data); }; worker.onerror = () => { clearTimeout(timer); worker.terminate(); reject(Error('Processing could not start. Reload the page and try again.')); }; worker.postMessage(message); });
    return { promise, cancel() { clearTimeout(timer); worker.terminate(); rejectTask(Error('Cancelled.')); } };
}
export function useWorkspace() {
    const [config, setConfig] = useState({ ...defaults }), [customFont, setFont] = useState(null), [mesh, setMesh] = useState(null), [meshKey, setMeshKey] = useState(''), [metrics, setMetrics] = useState(null), [pending, setPending] = useState(true), [error, setError] = useState(''), [geometryError, setGeometryError] = useState(''), [status, setStatus] = useState(''), [historyState, setHistory] = useState(history(defaults));
    const current = useRef(config), timeline = useRef(history(defaults)), batch = useRef(null), gesture = useRef(false), saved = useRef(JSON.stringify(defaults)), savedFont = useRef(null), camera = useRef(null), fontTask = useRef(null), fontVersion = useRef(0), fontRef = useRef(null), fontHistory = useRef(new WeakMap());
    current.current = config;
    const flush = useCallback(() => { gesture.current = false; clearTimeout(batch.current); batch.current = null; const before = timeline.current; let next = commit(before, current.current); if (next === before && (fontHistory.current.get(before.present) || null) !== fontRef.current)
        next = { past: [...before.past, before.present].slice(-80), present: { ...current.current }, future: [] }; timeline.current = next; fontHistory.current.set(next.present, fontRef.current); setHistory(next); }, []);
    const change = useCallback((patch, immediate = false) => { if (immediate) flush(); try {
        const next = validateConfig({ ...current.current, ...patch });
        current.current = next;
        setConfig(next);
        setError('');
        clearTimeout(batch.current);
        if (immediate)
            flush();
        else if (!gesture.current)
            batch.current = setTimeout(flush, 450);
    }
    catch (e) {
        setError(e.message);
    } }, [flush]);
    const move = useCallback(direction => { flush(); timeline.current = (direction === 'undo' ? undo : redo)(timeline.current); current.current = timeline.current.present; fontRef.current = fontHistory.current.get(current.current) || null; setFont(fontRef.current); setConfig(current.current); setHistory(timeline.current); setError(''); }, [flush]);
    const key = geometryKey(config);
    useEffect(() => { let active = true, task; setPending(true); setError(''); setGeometryError(''); const timer = setTimeout(() => { task = runWorker({ kind: 'preview', config: current.current, customFont }); task.promise.then(result => { if (!active)
        return; setMesh(result.mesh); setMeshKey(key); setMetrics(result.metrics); setPending(false); setError(''); }).catch(e => { if (active) {
        setPending(false);
        setGeometryError(e.message);
    } }); }, 180); return () => { active = false; clearTimeout(timer); task?.cancel(); }; }, [key, customFont]);
    useEffect(() => () => { clearTimeout(batch.current); fontVersion.current++; fontTask.current?.cancel(); }, []);
    const importText = useCallback(text => { const result = parseProject(text), p = result.project; flush(); fontRef.current = p.customFont; setFont(p.customFont); current.current = p.config; setConfig(p.config); flush(); camera.current = p.camera; setError(''); setStatus(result.migrated ? 'Legacy project restored with safe bevel limits. Review the new physical dimensions.' : 'Project restored.'); }, [flush]);
    function serialize(engine) { flush(); return serializeProject(project(current.current, customFont, engine?.cameraState() || null)); }
    function save(engine) { try {
        const text = serialize(engine);
        localStorage.setItem('threemelo-text-v2', text);
        saved.current = JSON.stringify(current.current);
        savedFont.current = fontRef.current;
        setStatus('Saved on this browser. Download a project file for a portable backup.');
        return true;
    }
    catch (e) {
        setStatus('Could not save locally. ' + e.message + ' Download a project file instead.');
        return false;
    } }
    function restore() { try {
        const text = localStorage.getItem('threemelo-text-v2') || localStorage.getItem('threemelo-text-v1');
        if (!text)
            throw Error('No saved text project in this browser.');
        importText(text);
        saved.current = JSON.stringify(current.current);
        savedFont.current = fontRef.current;
    }
    catch (e) {
        setStatus(e.message);
    } }
    function clearSaved() { try {
        localStorage.removeItem('threemelo-text-v2');
        localStorage.removeItem('threemelo-text-v1');
        setStatus('Saved text project removed from this browser.');
    }
    catch {
        setStatus('Browser storage is unavailable.');
    } }
    async function uploadFont(file) { if (!file)
        return; const request = ++fontVersion.current; fontTask.current?.cancel(); try {
        if (file.size > 2000000)
            throw Error('Choose a static font no larger than 2 MB.');
        const buffer = await file.arrayBuffer();
        if (request !== fontVersion.current) return;
        inspectFont(new Uint8Array(buffer));
        fontTask.current?.cancel();
        const task = runWorker({ kind: 'font', buffer }, () => { }, 12000);
        fontTask.current = task;
        setStatus('Reading local font…');
        const result = await task.promise;
        if (fontTask.current !== task || request !== fontVersion.current)
            return;
        flush();
        fontRef.current = result.font;
        setFont(result.font);
        current.current = validateConfig({...current.current, font: 'custom'});
        setConfig(current.current);
        flush();
        setStatus('Local font loaded. Confirm that its license permits your intended use.');
    }
    catch (e) {
        if (request === fontVersion.current) setStatus(e.message);
    } }
    function reset() {
        flush();
        fontRef.current = null;
        setFont(null);
        current.current = {...defaults};
        setConfig(current.current);
        flush();
        setError('');
        setStatus('Default design restored. Undo is available.');
    }
    return { config, customFont, mesh, metrics, pending: pending || (!geometryError && meshKey !== key), error: error || geometryError, status, setError, setStatus, change, flush, beginGesture() { flush(); gesture.current = true; }, move, canUndo: historyState.past.length > 0 || JSON.stringify(config) !== JSON.stringify(historyState.present), canRedo: historyState.future.length > 0, dirty: JSON.stringify(config) !== saved.current || (config.font === 'custom' && customFont !== savedFont.current), save, restore, clearSaved, serialize, importText, uploadFont, reset, camera };
}
