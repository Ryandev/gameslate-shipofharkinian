import { getCounterView, layoutCounterIds, type GameState } from '@gameslate/sdk';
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

describe('MM-65: the cards of the place Link is in', () => {
    it.each<[string, GameState, unknown[]]>([
        [
            'Clock Town: no Gold Skulltulas outside a Spider House, no Stray Fairies outside a temple (MM-57)',
            decodeTwoShipSnapshot(mmSnapshot()),
            [
                ['Small Keys', '0', 'small_key'],
                ['Boss Key', 'No', 'boss_key'],
            ],
        ],
        [
            'the Swamp Spider House: its own tokens',
            decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x27, skullTokenCount: (5 << 16) | 9 }),
            [
                ['Small Keys', '0', 'small_key'],
                ['Boss Key', 'No', 'boss_key'],
                ['Gold Skulltulas here', '5/30', 'gold_skulltula'],
            ],
        ],
        [
            'a temple with its Boss Key and keys',
            /* the Dungeon Map and Compass bits too: neither is the Boss Key */
            decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x1b, smallKeys: 3, dungeonItemsByte: 0x07 }),
            [
                ['Small Keys', '3', 'small_key'],
                ['Boss Key', 'Yes', 'boss_key'],
                ['Stray Fairies', '1/15', FAIRY],
            ],
        ],
        [
            'a temple with its Dungeon Map and Compass alone',
            decodeTwoShipSnapshot({ ...mmSnapshot(), sceneId: 0x1b, dungeonItemsByte: 0x06 }),
            [
                ['Small Keys', '0', 'small_key'],
                ['Boss Key', 'No', 'boss_key'],
                ['Stray Fairies', '1/15', FAIRY],
            ],
        ],
        ['the title: no save read, no card', decodeTwoShipSnapshot({ ...mmSnapshot(), gameMode: 1 }), []],
    ])('%s', (_, state, expected) => expect(cards(state)).toEqual(expected));
});
