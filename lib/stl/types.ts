export type Vec3 = [
    number,
    number,
    number
];
export type Unit = 'unitless' | 'mm' | 'cm' | 'm' | 'in';
export type Transform = {
    translation: Vec3;
    rotation: Vec3;
    scale: Vec3;
};
export type Diagnostics = {
    uniqueVertices: number;
    boundaryEdges: number;
    nonManifoldEdges: number;
    inconsistentEdges: number;
    components: number;
    closed: boolean;
    tolerance: number;
};
export type Metrics = {
    triangles: number;
    min: Vec3;
    max: Vec3;
    dimensions: Vec3;
    area: number;
    volume: number | null;
    degenerate: number;
    diagnostics: Diagnostics | null;
    volumeReason: string;
};
export type Parsed = {
    positions: Float32Array;
    encoding: 'Binary' | 'ASCII' | 'Sample';
};
export type Measurement = {
    id: number;
    a: Vec3;
    b: Vec3;
};
export type WorkerRequest = {
    kind: 'load';
    buffer: ArrayBuffer;
} | {
    kind: 'analyze';
    positions: Float32Array;
    transform: Transform;
    topology: boolean;
} | {
    kind: 'export';
    positions: Float32Array;
    transform: Transform;
    format: 'stl' | 'ascii' | 'obj';
};
export type WorkerResponse = {
    kind: 'progress';
    message: string;
} | {
    kind: 'error';
    message: string;
} | {
    kind: 'loaded';
    parsed: Parsed;
    metrics: Metrics;
    normals: Float32Array;
} | {
    kind: 'analyzed';
    metrics: Metrics;
} | {
    kind: 'exported';
    blob: Blob;
};
