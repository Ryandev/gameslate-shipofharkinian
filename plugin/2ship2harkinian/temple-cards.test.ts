import { findCounterChecklist, getCounterView, layoutCounterIds, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';

/* The first cards on Items: the keys, fairies and tokens of the place Link is in. */
const cards = (state: GameState) => {
    const layout = catalogue.inventoryLayouts[0];
    if (layout?.kind !== 'counters') throw new Error('no layout of cards');
    return layoutCounterIds(layout, state).map(id => {
        const counter = catalogue.counters.find(c => c.id === id);
        if (!counter) throw new Error(`no counter ${id}`);
        return [counter.label, getCounterView(counter, state)?.text, counter.icon];
    });
};
const FAIRY = 'stray_fairy_woodfall';
const SCENES = 120;
/* chests opened, as [scene, flag]: Woodfall Temple's key, two of Snowhead's and its Boss Key, and one
 * of Clock Town's own, which is no key */
const OPENED = [
    [0x1b, 1],
    [0x21, 1],
    [0x21, 3],
    [0x21, 30],
    [0x6f, 1],
] as const;
const sceneFlags = () => {
    const chests = new Array<number>(SCENES).fill(0);
    for (const [scene, flag] of OPENED) chests[scene] = ((chests[scene] ?? 0) | (1 << flag)) >>> 0;
    return {
        chests,
        collect: new Array<number>(SCENES).fill(0),
        switches: new Array<number>(SCENES * 2).fill(0),
        clears: new Array<number>(SCENES).fill(0),
    };
};

describe('MM-65: the cards of the place Link is in', () => {
    it.each<[string, GameState, unknown[]]>([
        [
            'Clock Town: no Gold Skulltulas outside a Spider House, no Stray Fairies outside a temple (MM-57)',
            decodeTwoShipSnapshot(mmSnapshot()),
            [],
        ],
        [
            'MM-80: Clock Town: the keys found over all four temples, and none held',
            decodeTwoShipSnapshot({ ...mmSnapshot(), sceneFlags: sceneFlags() }),
            [
                ['Small Keys found', '3/9', 'small_key'],
                ['Boss Keys found', '1/4', 'boss_key'],
            ],
        ],
        [
            "MM-80: a boss's room is still its temple's",
            decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x1f, sceneFlags: sceneFlags() }),
            [
                ['Small Keys', '0', 'small_key'],
                ['Boss Key', 'No', 'boss_key'],
                ['Dungeon Map', 'No', 'dungeon_map'],
                ['Compass', 'No', 'compass'],
                ['Stray Fairies', '1/15', FAIRY],
            ],
        ],
        [
            'the Swamp Spider House: its own tokens',
            decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x27, skullTokenCount: (5 << 16) | 9 }),
            [['Gold Skulltulas here', '5/30', 'gold_skulltula']],
        ],
        [
            'a temple with its Boss Key and keys',
            decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x1b, smallKeys: 3, dungeonItemsByte: 0x05 }),
            [
                ['Small Keys', '3', 'small_key'],
                ['Boss Key', 'Yes', 'boss_key'],
                ['Dungeon Map', 'Yes', 'dungeon_map'],
                ['Compass', 'No', 'compass'],
                ['Stray Fairies', '1/15', FAIRY],
            ],
        ],
        [
            'MM-84: a temple with its Compass alone',
            decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x1b, dungeonItemsByte: 0x02 }),
            [
                ['Small Keys', '0', 'small_key'],
                ['Boss Key', 'No', 'boss_key'],
                ['Dungeon Map', 'No', 'dungeon_map'],
                ['Compass', 'Yes', 'compass'],
                ['Stray Fairies', '1/15', FAIRY],
            ],
        ],
        ['the title: no save read, no card', decodeTwoShipSnapshot({ ...mmSnapshot(), gameMode: 1 }), []],
    ])('%s', (_, state, expected) => expect(cards(state)).toEqual(expected));

    it.each([
        ['smallKeysFound', 'small_keys'],
        ['bossKeysFound', 'boss_keys'],
    ])('MM-80: %s opens the list its temple card does', (counter, list) =>
        expect(findCounterChecklist(catalogue, counter)?.id).toBe(list));
});
