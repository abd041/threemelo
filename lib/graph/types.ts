export type GraphMode = 'surface' | 'parametric' | 'curve' | 'implicit' | 'points';
export interface GraphEntry {
  id: string; name: string; mode: GraphMode; x: string; y: string; z: string;
  a: number; b: number; c: number; d: number; zmin: number; zmax: number;
  resolution: number; color: string; opacity: number; visible: boolean; wireframe: boolean; gradient: boolean;
  points: string; connect: boolean; contours: boolean; levels: string;
}
export interface Parameter { value: number; min: number; max: number; step: number }
export interface Appearance {
  grid: boolean; axes: boolean; labels: boolean; density: number; background: string;
  projection: 'perspective' | 'orthographic'; scale: [number,number,number];
}
export interface CameraState { position: number[]; target: number[]; up: number[]; zoom: number }
export interface Workspace {
  version: 1; graphs: GraphEntry[]; parameters: Record<'a'|'b'|'c'|'k',Parameter>; appearance: Appearance; camera?: CameraState;
}
export interface GraphResult {
  kind: 'mesh' | 'line' | 'points'; positions: Float32Array; indices: Uint32Array; contours: Float32Array;
  labels: string[]; triangles: number; valid: number; skipped: number; min: number[]; max: number[];
}
