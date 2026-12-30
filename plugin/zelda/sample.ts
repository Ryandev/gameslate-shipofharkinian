import { Bytes } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';

/*
 * The game's memory as one sample reads it. A failed read drops the whole sample, so no 0 of ours
 * is ever shown as the game's: the app keeps what it last showed until the next one.
 *
 * It answers zeros and is remembered, rather than stopping there: a console read over network
 * commands learns which addresses to fetch from each poll's reads, all of them in one go.
 *
 * What a game or a build can rightly lack is never read, so it can't fail: a null pointer (no
 * PlayState outside gameplay, no Link while a scene loads, the end of a list), and what a build has no verified offset for (`control`, `extras`, `enemyHealth`).
 */
export interface SampleMemory extends Pick<GameMemory, 'moduleBase' | 'isValidRange'> {
    read(address: bigint, byteLength: number): Bytes;
    /** `isValidRange` where the game says something is there: not mapped is a failed read too */
    holds(address: bigint, byteLength: number): boolean;
    /** whether any read so far failed: the sample is then dropped */
    failed(): boolean;
}

export function sampleMemory(memory: GameMemory): SampleMemory {
    let failed = false;
    return {
        moduleBase: memory.moduleBase,
        isValidRange: (address, byteLength) => memory.isValidRange(address, byteLength),
        read: (address, byteLength) => {
            const bytes = memory.read(address, byteLength);
            if (!bytes) failed = true;
            return bytes ?? new Bytes(new Uint8Array(byteLength));
        },
        holds: (address, byteLength) => {
            const isMapped = memory.isValidRange(address, byteLength);
            if (!isMapped) failed = true;
            return isMapped;
        },
        failed: () => failed,
    };
}

/**
 * One attempt at a sample: what `read` made of the memory, or 'failed' when any of it couldn't be
 * read. Not null, which `seqlockSample` stops at: an actor freed mid-read fails an attempt whose
 * frame has moved on, and the next attempt is whole.
 */
export function wholeOrFailed<T>(memory: GameMemory, read: (attempt: SampleMemory) => T | null): T | 'failed' {
    const attempt = sampleMemory(memory);
    const value = read(attempt);
    return attempt.failed() || value === null ? 'failed' : value;
}

/* what was said, kept across sessions: the core tries again five times a second */
const said = new Set<string>();

/** A port's two globals as distances from where the program is loaded, for one that exports neither. */
export type PinnedGlobals = Readonly<Record<'gSaveContext' | 'gPlayState', number>>;

/** Where a port keeps its save and its PlayState pointer: where the build pins them, else by its own
 * symbols; null, said once in the log, when the program doesn't name one. */
export function findPortGlobals(
    memory: GameMemory,
    pinned?: PinnedGlobals,
): { saveAt: bigint; playPtrAt: bigint } | null {
    if (pinned) {
        const at = (distance: number) => memory.moduleBase + BigInt(distance);
        return { saveAt: at(pinned.gSaveContext), playPtrAt: at(pinned.gPlayState) };
    }
    const saveAt = memory.resolveSymbol('gSaveContext');
    const playPtrAt = memory.resolveSymbol('gPlayState');
    if (saveAt && playPtrAt) return { saveAt, playPtrAt };
    const missing = [...(saveAt ? [] : ['gSaveContext']), ...(playPtrAt ? [] : ['gPlayState'])].join(' or ');
    const line = `not read: build ${memory.buildId ?? 'unknown'} has no symbol ${missing}`;
    if (!said.has(line)) memory.log?.(line);
    said.add(line);
    return null;
}
