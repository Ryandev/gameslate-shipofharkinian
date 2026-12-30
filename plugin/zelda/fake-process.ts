import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';

/* A fake game process for tests, handed to a session the way the core wraps its /proc reader. */
export interface FakeProcess {
    buildId: string | null;
    moduleBase: bigint;
    read(address: bigint, byteLength: number): Uint8Array | null;
    isValidRange(address: bigint, byteLength: number): boolean;
    resolveSymbol(name: string): bigint | null;
    refreshMappings(): void;
}

export function gameMemoryOf(process: FakeProcess): GameMemory {
    return {
        buildId: process.buildId,
        commandLine: [],
        moduleBase: process.moduleBase,
        read: (address, byteLength) => {
            const buf = process.read(address, byteLength);
            return buf ? new Bytes(new Uint8Array(buf.buffer, buf.byteOffset, buf.length)) : null;
        },
        isValidRange: (address, byteLength) => process.isValidRange(address, byteLength),
        resolveSymbol: name => process.resolveSymbol(name),
        refreshMappings: () => process.refreshMappings(),
    };
}
