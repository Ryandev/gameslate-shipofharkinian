import { type GamePlugin } from '@mabelguide/sdk/plugin';
import { gameMemoryOf, type FakeProcess } from './fake-process.js';
import { describe, expect, it } from 'vitest';
import { twoShipPlugin } from '../2ship2harkinian/source.js';
import { shipOfHarkinianPlugin } from '../ship-of-harkinian/source.js';

/* The title and file-select screens: gPlayState is null and the save context is still empty. */
const fakeMenuProcess = (plugin: GamePlugin): FakeProcess => ({
    buildId: [...plugin.supportedBuildIds.keys()][0] ?? null,
    moduleBase: 0n,
    refreshMappings: () => undefined,
    isValidRange: () => true,
    resolveSymbol: name => ({ gSaveContext: 0x100000n, gPlayState: 0x200000n })[name] ?? null,
    read: (_address, length) => Buffer.alloc(length),
});

describe.each<[string, GamePlugin]>([
    ['2Ship', twoShipPlugin],
    ['Ship of Harkinian', shipOfHarkinianPlugin],
])('%s outside gameplay', (_name, plugin) => {
    /* Regression: the "no PlayState" frame counter advanced on every read, so the seqlock's two
     * reads never matched and the menus were never reported (the decoder has a menu phase). */
    it('reports the menu instead of nothing', () => {
        const session = plugin.createSession(gameMemoryOf(fakeMenuProcess(plugin)));
        const state = session?.poll();
        expect(state?.phase).toBe('menu');
        expect(state?.locationId).toBe('file_select');
    });

    /* the empty save context there is no one's inventory: unread, so "not tracked", not "nothing" */
    it('leaves the inventory out', () => {
        const state = plugin.createSession(gameMemoryOf(fakeMenuProcess(plugin)))?.poll();
        expect(state).toBeTruthy();
        expect(state).not.toHaveProperty('inventory');
        expect(state).not.toHaveProperty('equipped');
    });
});
