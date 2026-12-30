import {
    collectibleRowStatus,
    collectReferences,
    findCounterChecklist,
    getCounterView,
    type GameState,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { rowsDrawn } from '../testing/file-kinds.js';

/* MM-68: the six bottles, opened from their count on Items. */

const SCENES = 120;
const DAMPES_HOUSE = 0x30;
type Flags = NonNullable<TwoShipRawSnapshot['sceneFlags']>;
const noFlags = (): Flags => ({
    chests: new Array<number>(SCENES).fill(0),
    collect: new Array<number>(SCENES).fill(0),
    switches: new Array<number>(SCENES * 2).fill(0),
    clears: new Array<number>(SCENES).fill(0),
});
const save = (over: Partial<TwoShipRawSnapshot>): GameState =>
    decodeTwoShipSnapshot({ ...mmSnapshot(), sceneFlags: noFlags(), ...over });
const withEvent = (index: number, mask: number): GameState => {
    const weekEventReg = new Array<number>(100).fill(0);
    weekEventReg[index] = mask;
    return save({ weekEventReg });
};
const inScene = (words: 'chests' | 'collect', bit: number): GameState => {
    const sceneFlags = noFlags();
    sceneFlags[words][DAMPES_HOUSE] = (1 << bit) >>> 0;
    return save({ sceneFlags });
};

const bottles = () => {
    const set = findCounterChecklist(catalogue, 'bottlesOwned');
    if (!set) throw new Error('the Bottles card opens nothing');
    return set;
};
const listed = (state: GameState) => rowsDrawn(catalogue, bottles().entries ?? [], state);
const ticked = (state: GameState) =>
    listed(state).filter(e => collectibleRowStatus(e, state) === 'collected').map(e => e.id);

describe('MM-68: the six bottles', () => {
    /* transcribed apart from bottles.ts, from 2 Ship 2 Harkinian 4.0.2's named week events */
    it.each<[string, GameState]>([
        ['bottle_kotake', withEvent(12, 0x10)],
        ['bottle_romani', withEvent(22, 0x02)],
        ['bottle_beavers', withEvent(23, 0x80)],
        ['bottle_gold_dust', withEvent(41, 0x08)],
        ['bottle_aroma', withEvent(57, 0x08)],
        ['bottle_dampe', inScene('chests', 0)],
        /* the bit the Song of Time leaves of that chest */
        ['bottle_dampe', inScene('collect', 31)],
    ])('%s ticks by its giver’s own flag, alone', (id, state) => expect(ticked(state)).toEqual([id]));

    it.each<[string, GameState]>([
        ['beating the beavers, whether or not a bottle came of it', withEvent(93, 0x01)],
        ["giving Madame Aroma the letter, her bottle's or not", withEvent(57, 0x04)],
    ])('nothing ticks by a flag the Song of Time clears: %s', (_, state) =>
        expect(ticked(state)).toEqual([]));

    it('the list is the count’s: as many rows as the card’s whole, headed by the bottles held', () => {
        const counter = catalogue.counters.find(c => c.id === 'bottlesOwned');
        if (!counter) throw new Error('no Bottles card');
        expect(listed(save({}))).toHaveLength(6);
        expect(counter.max).toBe(6);
        expect(bottles().counter).toBe('bottlesOwned');
        expect(getCounterView(counter, save({}))?.text).toBe('0/6');
    });

    it('each says where, what it takes, and has a pin to show', () => {
        const items = new Set(catalogue.items.map(i => i.id));
        for (const e of listed(save({}))) {
            expect([e.id, e.pinId !== undefined, (e.where ?? '') !== '']).toEqual([e.id, true, true]);
            expect((e.needItems ?? []).filter(i => !items.has(i))).toEqual([]);
            if (!e.collectedBy) throw new Error(`${e.id} has no condition`);
            const { flagSets } = collectReferences(e.collectedBy);
            expect(flagSets.filter(s => !catalogue.flagSets?.includes(s))).toEqual([]);
        }
    });

    it('an old launch wrapper’s chests read not tracked, never missing', () => {
        const dampe = bottles().entries?.find(e => e.id === 'bottle_dampe');
        if (!dampe) throw new Error("no Dampé's bottle");
        expect(collectibleRowStatus(dampe, save({ sceneFlags: undefined }))).toBe('untracked');
    });
});
