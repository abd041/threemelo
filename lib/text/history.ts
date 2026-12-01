import type { Config } from './config.ts';
export type History = {
    past: Config[];
    present: Config;
    future: Config[];
};
export const history = (c: Config): History => ({ past: [], present: { ...c }, future: [] });
export function commit(h: History, c: Config): History { if (JSON.stringify(h.present) === JSON.stringify(c))
    return h; return { past: [...h.past, h.present].slice(-80), present: { ...c }, future: [] }; }
export function undo(h: History): History { if (!h.past.length)
    return h; return { past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future].slice(0, 80) }; }
export function redo(h: History): History { if (!h.future.length)
    return h; return { past: [...h.past, h.present].slice(-80), present: h.future[0], future: h.future.slice(1) }; }
