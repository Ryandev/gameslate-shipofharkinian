import type { InputFile } from '@mabelguide/sdk';
import { ASSET_LIMITS, assetWasmFunctions, BytesInputSet, WasmInstances } from '@mabelguide/sdk/host';
import { compileModule, MODULE } from '../../tools/build-wasm.mjs';

/*
 * A build's files outside the sandbox, with the plugin's WebAssembly module beside them: compiled
 * from its source, and run by the core's own host over the core's own checked reads, so a read the
 * core would refuse is refused here.
 */

const CALL_MS = 60_000;
let compiled: Promise<Uint8Array<ArrayBuffer>> | null = null;

/** The files as asset code gets them; the module reads these until the next call. */
export async function packInputs(files: Readonly<Record<string, Uint8Array>>) {
    compiled ??= compileModule();
    const set = new BytesInputSet(Object.entries(files).map(([name, bytes]) => ({ name, bytes })));
    const instances = new WasmInstances(
        {
            modules: [{ file: MODULE, bytes: await compiled }],
            functions: assetWasmFunctions(set),
            maxMemoryBytes: ASSET_LIMITS.wasmMemoryBytes,
            maxReadBytes: ASSET_LIMITS.maxReadBytes,
        },
        () => undefined,
    );
    Reflect.set(globalThis, '__gsWasm', {
        call: (file: string, fn: string, ...args: number[]) => instances.call(file, fn, args, CALL_MS),
        read: (file: string, ptr: number, length: number) => instances.read(file, ptr, length, CALL_MS),
        write: (file: string, ptr: number, bytes: ArrayBuffer) => {
            instances.write(file, ptr, new Uint8Array(bytes), CALL_MS);
        },
        memoryBytes: (file: string) => instances.memoryBytes(file, CALL_MS),
    });
    const inputs: InputFile[] = set.describe().map(({ handle, name, size }) => ({
        handle,
        name,
        size,
        read: (offset, length) => set.read(handle, offset, length),
    }));
    return {
        inputs,
        named: (name: string): InputFile => {
            const file = inputs.find(f => f.name === name);
            if (!file) throw new Error(`no ${name}`);
            return file;
        },
        /** why the core would switch the build off, or null */
        overBudget: () => set.budgetBroken,
    };
}
