declare module 'three/addons/libs/fflate.module.js' {
  export class Inflate {
    constructor(cb?: (chunk: Uint8Array, final: boolean) => void);
    ondata: (chunk: Uint8Array, final: boolean) => void;
    push(chunk: Uint8Array, final?: boolean): void;
  }
  export class Unzlib {
    constructor(cb?: (chunk: Uint8Array, final: boolean) => void);
    ondata: (chunk: Uint8Array, final: boolean) => void;
    push(chunk: Uint8Array, final?: boolean): void;
  }
  export function inflateSync(data: Uint8Array, opts?: { out?: Uint8Array }): Uint8Array;
  export function unzlibSync(data: Uint8Array, opts?: { out?: Uint8Array }): Uint8Array;
  export function zlibSync(data: Uint8Array, opts?: { level?: number }): Uint8Array;
  export function deflateSync(data: Uint8Array, opts?: { level?: number }): Uint8Array;
}
