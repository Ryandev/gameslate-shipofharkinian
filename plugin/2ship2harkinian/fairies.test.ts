import {
    collectibleRowStatus,
    collectReferences,
    findCounterChecklist,
    getCounterView,
    type CollectibleSet,
    type GameState,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';

/* MM-65: each temple's 15 Stray Fairies, opened from the count on Items. */

type Kind = 'chest' | 'collect' | 'switch';

/*
 * Transcribed apart from fairies.ts, from 2 Ship 2 Harkinian 4.0.2's check list: which flag each
 * fairy sets, and the room it is in. A wrong flag or room in a row fails here.
 */
const CAUGHT: Record<string, ReadonlyArray<readonly [Kind, number, string]>> = {
    woodfall: [
        ['chest', 0x17, 'Main hall'],
        ['chest', 0x19, 'Dark room'],
        ['chest', 0x18, 'Entrance room'],
        ['switch', 0x2b, 'Entrance room'],
        ['switch', 0x30, 'Main hall'],
        ['switch', 0x2e, 'Main hall'],
        ['collect', 0x1c, 'Main hall'],
        ['collect', 0x1d, 'Block maze'],
        ['switch', 0x2f, 'Block maze'],
        ['switch', 0x31, 'Block maze'],
        ['switch', 0x2a, 'Room before the boss'],
        ['switch', 0x2c, 'Room before the boss'],
        ['switch', 0x2d, 'Room before the boss'],
        ['switch', 0x32, 'Room before the boss'],
        ['collect', 0x1e, 'East water room'],
    ],
    snowhead: [
        ['chest', 0x15, 'Stacked blocks room'],
        ['chest', 0x17, 'Tall hall'],
        ['chest', 0x14, 'Tall hall'],
        ['chest', 0x19, 'Compass room'],
        ['chest', 0x16, 'Icicle room'],
        ['chest', 0x13, 'Map room'],
        ['chest', 0x18, 'Green door room'],
        ['switch', 0x30, 'Broken bridge room'],
        ['switch', 0x2f, 'Broken bridge room'],
        ['collect', 0x1e, 'Compass room'],
        ['switch', 0x2d, 'Top floor'],
        ['switch', 0x31, 'Top floor'],
        ['switch', 0x2c, 'Coloured switches room'],
        ['switch', 0x32, 'Map room'],
        ['switch', 0x2b, 'Eeno room'],
    ],
    great_bay: [
        ['chest', 0x19, 'Bio Deku Baba room'],
        ['chest', 0x18, 'Entrance'],
        ['chest', 0x15, 'North green pipe room'],
        ['chest', 0x17, 'Lifts and waterfall room'],
        ['chest', 0x14, 'Lifts and waterfall room'],
        ['chest', 0x16, 'Seesaw room'],
        ['collect', 0x1c, 'Whirlpool room'],
        ['collect', 0x1b, 'Whirlpool room'],
        ['collect', 0x1d, 'Compass room'],
        ['collect', 0x1a, 'Seesaw room'],
        ['collect', 0x1e, 'Map room'],
        ['switch', 0x31, 'Room before the boss'],
        ['switch', 0x2f, 'Room before the boss'],
        ['switch', 0x30, 'Waterwheel room'],
        ['switch', 0x32, 'Waterwheel room'],
    ],
    stone_tower: [
        ['chest', 0x14, 'Spiked roller room'],
        ['chest', 0x18, 'Shallow pool'],
        ['chest', 0x16, 'Entrance hall'],
        ['chest', 0x12, 'Entrance hall'],
        ['chest', 0x13, 'Tall updraught room'],
        ['chest', 0x0e, 'Tall updraught room'],
        ['chest', 0x10, 'Entrance hall'],
        ['chest', 0x11, 'Wizzrobe'],
        ['chest', 0x0f, 'Mirror room'],
        ['chest', 0x0b, 'Mirror room'],
        ['chest', 0x15, 'Armos basement'],
        ['chest', 0x0c, 'Bridge over the pool'],
        ['chest', 0x17, 'Deep pool'],
        ['chest', 0x0d, 'Lava and updraughts'],
        ['chest', 0x19, 'Lava and updraughts'],
    ],
};

const TEMPLES = [
    ['woodfall', 'woodfall_temple', 0x1b, 0x1f, 'stray_fairy_woodfall'],
    ['snowhead', 'snowhead_temple', 0x21, 0x44, 'stray_fairy_snowhead'],
    ['great_bay', 'great_bay_temple', 0x49, 0x5f, 'stray_fairy_great_bay'],
    ['stone_tower', 'stone_tower_temple', 0x16, 0x36, 'stray_fairy_stone_tower'],
] as const;
const INVERTED = 0x18;
const SCENES = 120;
const PIN_PREFIX: Record<Kind, string> = { chest: 'chest_', collect: 'fairy_c', switch: 'fairy_s' };

const flagsOf = (scene: number, caught: ReadonlyArray<readonly [Kind, number, string]>) => {
    const flags = {
        chests: new Array<number>(SCENES).fill(0),
        collect: new Array<number>(SCENES).fill(0),
        switches: new Array<number>(SCENES * 2).fill(0),
        clears: new Array<number>(SCENES).fill(0),
    };
    for (const [kind, flag] of caught) {
        const words = kind === 'chest' ? flags.chests : kind === 'collect' ? flags.collect : flags.switches;
        const at = kind === 'switch' ? scene * 2 + (flag >> 5) : scene;
        words[at] = ((words[at] ?? 0) | (1 << (flag & 31))) >>> 0;
    }
    return flags;
};
const save = (over: Partial<TwoShipRawSnapshot>): GameState =>
    decodeTwoShipSnapshot({ ...mmSnapshot(), sceneFlags: flagsOf(0, []), ...over });

/** The card of the fairies on Items here: the one of the layout's counters the state reads. */
const card = (state: GameState) => {
    const layout = catalogue.inventoryLayouts.find(l => l.id === 'here');
    if (layout?.kind !== 'counters') throw new Error('no layout of cards');
    expect(layout.hideMissing).toBe(true);
    const cards = catalogue.counters.filter(
        c => c.label === 'Stray Fairies' && layout.counters.includes(c.id) && getCounterView(c, state),
    );
    expect(cards.length).toBeLessThanOrEqual(1);
    return cards[0];
};
const cardOf = (state: GameState) => {
    const found = card(state);
    if (!found) throw new Error('no fairy card here');
    return found;
};
const listFrom = (state: GameState): CollectibleSet => {
    const set = findCounterChecklist(catalogue, cardOf(state).id);
    if (!set) throw new Error('the card opens nothing');
    return set;
};
/** The rows in the list here, with their state. */
const rowsIn = (state: GameState) =>
    (listFrom(state).entries ?? []).flatMap(e => {
        const status = collectibleRowStatus(e, state);
        return status === null ? [] : [{ ...e, status }];
    });
const ticked = (state: GameState) => rowsIn(state).filter(r => r.status === 'collected');

describe.each(TEMPLES)('MM-65: the Stray Fairies of %s', (temple, at, scene, lair, icon) => {
    const caught = CAUGHT[temple] ?? [];

    it('says how many of 15, in its own fairy', () => {
        const state = save({ sceneId: scene, strayFairies: 11 });
        expect(getCounterView(cardOf(state), state)?.text).toBe('11/15');
        expect(cardOf(state).icon).toBe(icon);
        expect(card(save({ sceneId: 0x6f }))).toBeUndefined();
    });

    it('lists its 15 and no other temple’s, in the boss’s room too', () => {
        for (const sceneId of [scene, lair]) {
            const rows = rowsIn(save({ sceneId }));
            expect(rows.map(r => r.locationId)).toEqual(Array(15).fill(at));
            expect(new Set(rows.map(r => r.name)).size).toBe(15);
        }
    });

    it.each(caught)('%s flag %i ticks the one in %s, and only it', (kind, flag, room) => {
        const state = save({ sceneId: scene, sceneFlags: flagsOf(scene, [[kind, flag, room]]) });
        const rows = ticked(state);
        expect(rows.map(r => r.pinId)).toEqual([`${PIN_PREFIX[kind]}${flag}`]);
        expect(rows[0]?.name).toContain(room);
    });

    it('stays ticked once the fairies are given back, and unticks with the song', () => {
        const all = save({ sceneId: scene, strayFairies: 0, sceneFlags: flagsOf(scene, caught) });
        expect(ticked(all)).toHaveLength(15);
        expect(ticked(save({ sceneId: scene }))).toHaveLength(0);
    });

    it('needs only items the pack knows, and reads only sets it declares', () => {
        const items = new Set(catalogue.items.map(i => i.id));
        for (const e of listFrom(save({ sceneId: scene })).entries ?? []) {
            expect((e.needItems ?? []).filter(i => !items.has(i))).toEqual([]);
            if (!e.collectedBy) throw new Error(`${e.id} has no condition`);
            const { flagSets } = collectReferences(e.collectedBy);
            expect(flagSets.filter(s => !catalogue.flagSets?.includes(s))).toEqual([]);
        }
    });
});

describe('MM-65: Stone Tower Temple upside down', () => {
    it('lists the same 15 by the same flags, on the map of the way up it is', () => {
        const caught = CAUGHT['stone_tower'] ?? [];
        const upright = rowsIn(save({ sceneId: 0x16 }));
        const inverted = rowsIn(save({ sceneId: INVERTED }));
        /* but for the four in rooms it has only the right way up (MM-122) */
        const elsewhere = inverted.filter(r => r.locationId !== 'stone_tower_temple_inverted');
        expect(elsewhere.map(r => [r.locationId, r.pinId]).sort()).toEqual(
            ['chest_11', 'chest_13', 'chest_15', 'chest_25'].map(pin => ['stone_tower_temple', pin]),
        );
        expect(inverted).toHaveLength(15);
        expect(inverted.map(r => [r.pinId, r.name])).toEqual(upright.map(r => [r.pinId, r.name]));
        expect(ticked(save({ sceneId: INVERTED, sceneFlags: flagsOf(0x16, caught) }))).toHaveLength(15);
    });

    it('each says which way up the temple must be', () => {
        for (const r of rowsIn(save({ sceneId: 0x16 })))
            expect(r.where).toMatch(/right way up|upside down|upside-down/);
    });
});

describe('MM-65: an old launch wrapper, which sends no flags', () => {
    it('reads not tracked, never missing', () => {
        const { sceneFlags: _, ...raw } = { ...mmSnapshot(), sceneId: 0x1b, sceneFlags: undefined };
        const rows = rowsIn(decodeTwoShipSnapshot(raw));
        expect(new Set(rows.map(r => r.status))).toEqual(new Set(['untracked']));
    });
});

describe('MM-65: at the spoiler levels', () => {
    /* as the Pieces of Heart: no row is safe by itself, so the level decides */
    it('no row says it is safe before it is found', () => {
        for (const s of catalogue.collectibles.filter(c => c.id.startsWith('stray_fairies_')))
            expect((s.entries ?? []).filter(e => e.revealWhen).map(e => e.id)).toEqual([]);
    });
});
