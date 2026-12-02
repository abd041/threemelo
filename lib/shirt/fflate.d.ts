declare module 'three/addons/libs/fflate.module.js' {
  export function zipSync(files: Record<string, Uint8Array>, options?: {level?: number}): Uint8Array;
}
