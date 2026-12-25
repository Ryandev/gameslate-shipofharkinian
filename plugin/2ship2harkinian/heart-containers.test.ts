import {
    collectibleRowStatus,
    collectReferences,
    findCounterChecklist,
    getCounterView,
    type GameState,
} from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { PIECES_OF_HEART } from './hearts.js';
import { rowsDrawn } from '../testing/file-kinds.js';

/* MM-81: what the 20 hearts are made of, opened from the Hearts card on Items. */

const SCENES = 120;
const UNITS_PER_HEART = 0x10;
const save = (hearts: number, taken: readonly number[] = [], every = 0): GameState => {
    const collect = new Array<number>(SCENES).fill(every);
    for (const scene of taken) collect[scene] = 0x80000000;
    const over: Partial<TwoShipRawSnapshot> = {
        healthCapacity: hearts * UNITS_PER_HEART,
        weekEventReg: new Array<number>(100).fill(every & 0xff),
        sceneFlags: {
            chests: new Array<number>(SCENES).fill(every),
            collect,
            switches: new Array<number>(SCENES * 2).fill(every),
            clears: new Array<number>(SCENES).fill(0),
        },
    };
    return decodeTwoShipSnapshot({ ...mmSnapshot(), ...over });
};

const hearts = () => {
    const set = findCounterChecklist(catalogue, 'heartContainers');
    if (!set) throw new Error('the Hearts card opens nothing');
    return set;
};
const ticked = (state: GameState) =>
    (hearts().entries ?? []).filter(e => collectibleRowStatus(e, state) === 'collected').map(e => e.id);

describe('MM-81: what the hearts are made of', () => {
    it('adds up to the card’s 20: the start, four bosses, and four pieces to a heart', () => {
        const counter = catalogue.counters.find(c => c.id === 'heartContainers');
        if (!counter) throw new Error('no Hearts card');
        const bosses = (hearts().entries ?? []).filter(e => e.id.startsWith('heart_container_'));
        expect(bosses).toHaveLength(4);
        expect(3 + bosses.length + PIECES_OF_HEART.length / 4).toBe(counter.max);
        expect(hearts().counter).toBe('heartContainers');
        expect(getCounterView(counter, save(5))?.text).toBe('5/20');
    });

    it('says on each row how many of the 20 it is', () => {
        const each = rowsDrawn(catalogue, hearts().entries ?? [], save(3)).map(e => Number(/^(\d+) hearts?: /.exec(e.name)?.[1]));
        expect(each).toEqual([3, 1, 1, 1, 1, 13]);
        expect(each.reduce((a, b) => a + b, 0)).toBe(20);
    });

    /* the boss rooms' scene numbers, transcribed apart from the module */
    it.each([
        ['heart_container_woodfall', 0x1f],
        ['heart_container_snowhead', 0x44],
        ['heart_container_great_bay', 0x5f],
        ['heart_container_stone_tower', 0x36],
    ])('%s ticks by the flag of its own boss’s room, alone', (id, lair) =>
        expect(ticked(save(4, [lair]))).toEqual(['hearts_start', id]));

    it('the pieces’ row ticks once all 52 are found, not before', () => {
        expect(ticked(save(3))).toEqual(['hearts_start']);
        expect(ticked(save(20, [], 0xffffffff))).toHaveLength(6);
        /* one place's flags back at none: a piece of its own is missing there */
        const oneShort = save(20, [], 0xffffffff);
        const weekEvents = [...(oneShort.flagSets?.['weekEvents'] ?? [])];
        weekEvents[81] = 0;
        const state = { ...oneShort, flagSets: { ...oneShort.flagSets, weekEvents } };
        expect(ticked(state)).not.toContain('hearts_from_pieces');
    });

    it('reads only sets the pack declares, and needs only items it knows', () => {
        const items = new Set(catalogue.items.map(i => i.id));
        for (const e of hearts().entries ?? []) {
            if (!e.collectedBy) throw new Error(`${e.id} has no condition`);
            const { flagSets } = collectReferences(e.collectedBy);
            expect(flagSets.filter(s => !catalogue.flagSets?.includes(s))).toEqual([]);
            expect((e.needItems ?? []).filter(i => !items.has(i))).toEqual([]);
        }
    });
});
