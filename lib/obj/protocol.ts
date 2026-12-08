import type {Health} from './geometry.ts';
import type {Format} from './settings.ts';
import type {Metrics} from '../stl/types.ts';
export type Request = {id:number; file:File; scale:number; format:Format; export:boolean};
export type Model = {vertices:number; faces:number; metrics:Metrics; health:Health|null; warnings:string[]; preview:Float32Array|null; normals:Float32Array|null; previewMetrics:Metrics; sourceDimensions:number[]; duration:number};
export type Response = {id:number; kind:'progress'; message:string; percent?:number} | {id:number; kind:'error'; message:string} | {id:number; kind:'ready'; model:Model; blob:Blob|null};
