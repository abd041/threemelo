import type {Metrics} from '../stl/types.ts';

export const limits = {bytes:500000,elements:500,nesting:32,commands:12000,points:24000,triangles:95000,coordinate:1e6,timeMs:15000};
export type Settings = {width:number;height:number;locked:boolean;depth:number;detail:number;merge:boolean;simplify:number;center:boolean;ground:boolean;orientation:'z'|'y'};
export const defaults:Settings = {width:60,height:36,locked:true,depth:3,detail:12,merge:true,simplify:0,center:true,ground:true,orientation:'z'};
export const presets = [{name:'Thin decorative shape',depth:1.5},{name:'Standard logo',depth:3},{name:'Keychain',depth:4},{name:'Nameplate',depth:3},{name:'Thick decorative sign',depth:6}];
export function validateSettings(s:Settings) {
  for(const [key,min,max] of [['width',.5,300],['height',.5,300],['depth',.5,50],['detail',4,48],['simplify',0,.1]] as const) {
    if(!Number.isFinite(s[key])||s[key]<min||s[key]>max) throw Error(`${key} must be between ${min} and ${max}.`);
  }
  if(!Number.isInteger(s.detail)||!['z','y'].includes(s.orientation)) throw Error('Choose a supported resolution and orientation.');
}
export type SourceInfo = {svg:string;warnings:string[];elements:number;shapes:number;viewBox:string;dimensions:string;bytes:number};
export type Result = {positions:Float32Array;metrics:Metrics;duplicates:number;warnings:string[];source:SourceInfo;settings:Settings;duration:number;binaryBytes:number;asciiBytes:number;status:'passed'|'warning';};
export type Request = {kind:'convert';svg:string;settings:Settings;autoSize?:boolean}|{kind:'export';format:'stl'|'ascii'};
export type Response = {kind:'result';result:Result}|{kind:'error';message:string}|{kind:'progress';message:string}|{kind:'export';blob:Blob};
export function safeFilename(name:string,s:Settings) {
  const stem=name.replace(/\.(svg|stl)$/i,'').normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,64)||'threemelo-model';
  return `${stem}-${Number(s.width.toFixed(2))}mm-${Number(s.depth.toFixed(2))}mm.stl`;
}
