import {
    createEvaluationContext,
    evaluate,
    namesMatcher,
    readCounterView,
    spoilerView,
    unseenNames,
    type Catalogue,
    type GameState,
} from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { decodeTwoShipSnapshot } from '../2ship2harkinian/decode.js';
import { mmSnapshot } from '../2ship2harkinian/fixtures/snapshots.js';
import mm from '../2ship2harkinian/pack.js';
import { decodeSohSnapshot } from '../ship-of-harkinian/decode.js';
import { sohSnapshot } from '../ship-of-harkinian/fixtures/snapshots.js';
import oot from '../ship-of-harkinian/pack.js';
import { NAMED_FROM_THE_START } from '../testing/named-from-the-start.js';

const NO_FLAGS = new Array<number>(120).fill(0);
const MM_EMPTY = {
    ...mmSnapshot(),
    dungeonItemsByte: 0,
    sceneFlags: { chests: NO_FLAGS, switches: NO_FLAGS, clears: NO_FLAGS, collect: NO_FLAGS },
};
const OOT_EMPTY = {
    ...sohSnapshot(),
    dungeonItemsByte: 0,
    dungeonItems: new Array<number>(20).fill(0),
    sceneChest: NO_FLAGS,
    sceneCollect: NO_FLAGS,
};

const level = 'left';

/* As the core's Items draws a card (its SPOILERS-07 and SPOILERS-18): a label that names an item not
 * found yet is kept back too, whatever the card's own reveal says. */
function cardsAtNought(catalogue: Catalogue, state: GameState) {
    const ctx = createEvaluationContext(catalogue, state);
    const names = unseenNames({ catalogue, state, ctx, level, isRevealed: () => false, unvisitedAreas: [] });
    const namesUnseen = namesMatcher(names);
    const listed = catalogue.inventoryLayouts.flatMap(l => (l.kind === 'counters' ? l.counters : []));
    return catalogue.counters.flatMap(c => {
        const reading = readCounterView(c, state);
        if (!listed.includes(c.id) || reading.kind !== 'shown' || reading.view.value > 0) return [];
        const safe = c.revealWhen && evaluate(c.revealWhen, state, ctx);
        const view = spoilerView(level, { found: 'none', safe, kind: 'title', namesUnseen: namesUnseen(c.label) });
        return [`${c.label}: ${view}`];
    });
}

describe('OOT-88, MM-86: a card on Items says you have none, never "?"', () => {
    const IN_A_DUNGEON = ['Small Keys', 'Boss Key', 'Dungeon Map', 'Compass'];
    const OUTSIDE = ['Small Keys found', 'Boss Keys found'];

    it.each([
        ['mm, in Woodfall Temple', mm, decodeTwoShipSnapshot({ ...MM_EMPTY, sceneId: 0x1b }), IN_A_DUNGEON],
        ['mm, in South Clock Town', mm, decodeTwoShipSnapshot({ ...MM_EMPTY, sceneId: 0x6f }), OUTSIDE],
        ['oot, in the Fire Temple', oot, decodeSohSnapshot({ ...OOT_EMPTY, sceneNum: 4 }), IN_A_DUNGEON],
        ['oot, on Hyrule Field', oot, decodeSohSnapshot({ ...OOT_EMPTY, sceneNum: 0x51 }), OUTSIDE],
    ] as const)('%s', (_where, pack, state, cards) => {
        const drawn = cardsAtNought(pack.catalogue, state);
        expect(drawn).toEqual(expect.arrayContaining(cards.map(c => `${c}: shown`)));
        expect(drawn.filter(c => !c.endsWith(': shown'))).toEqual([]);
    });

    /* gameMode 1 is the title and its demos, 2 the file select */
    it.each([
        ['mm, the title screen', mm, decodeTwoShipSnapshot({ ...MM_EMPTY, gameMode: 1 })],
        ['mm, file select', mm, decodeTwoShipSnapshot({ ...MM_EMPTY, gameMode: 2 })],
        ['oot, the title screen', oot, decodeSohSnapshot({ ...OOT_EMPTY, gameMode: 1 })],
        ['oot, file select', oot, decodeSohSnapshot({ ...OOT_EMPTY, gameMode: 2 })],
    ] as const)('nor a name every dungeon has, on Quest or a pin, with no save read: %s', (_where, pack, state) => {
        const { catalogue } = pack;
        expect(state.counters?.['heartContainers']).toBeUndefined();
        const ctx = createEvaluationContext(catalogue, state);
        const names = unseenNames({ catalogue, state, ctx, level, isRevealed: () => false, unvisitedAreas: [] });
        expect(names).not.toEqual([]);
        const unseen = namesMatcher(names);
        const said = NAMED_FROM_THE_START.flatMap(name => [name, `${name} Chest`]);
        expect(said.filter(unseen)).toEqual([]);
    });
});
