export const MODULE: string;
export function compileModule(source?: string): Promise<Uint8Array<ArrayBuffer>>;
export function shippedProblem(dir: string, expected: Uint8Array): string | null;
