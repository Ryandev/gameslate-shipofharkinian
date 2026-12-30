import {
    filterHintGraph,
    HintGraphSchema,
    objectivesById,
    variantShuffling,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { decodeTwoShipSnapshot } from '../../plugin/2ship2harkinian/decode.js';
import { mmSnapshot, woodfallSnapshot } from '../../plugin/2ship2harkinian/fixtures/snapshots.js';
import { decodeSohSnapshot } from '../../plugin/ship-of-harkinian/decode.js';
import { waterTempleSnapshot } from '../../plugin/ship-of-harkinian/fixtures/snapshots.js';
import sohPack from '../../plugin/ship-of-harkinian/pack.js';
import { MM_HINTS } from './data/mm-hints.js';
import { OOT_HINTS } from './data/oot-hints.js';
import { MM, OOT } from './games.js';
import { toHintNode, type HintSpec } from './hints.js';
import { gameManifest } from './manifest.js';

/* The hint graphs as the builder writes them to hints.json. */
const graph = (gameId: string, hints: readonly HintSpec[]) =>
    HintGraphSchema.parse({ schemaVersion: 1, gameId, hints: hints.map(toHintNode) });
const sohHints = graph('ship-of-harkinian', OOT_HINTS);
const mmHints = graph('2ship2harkinian', MM_HINTS);
/* the objectives as the manifest lists them, whose items complete them */
const sohObjectives = objectivesById(gameManifest(OOT));
const mmObjectives = objectivesById(gameManifest(MM));

describe('Zelda hint gating', () => {
    it('gates OoT hints by place and age, and hides them all on an unknown quest', () => {
        const state = decodeSohSnapshot(waterTempleSnapshot());
        const ids = filterHintGraph(sohHints, state, 2, { shuffled: false, objectives: sohObjectives }).map(h => h.id);
        expect(ids).toContain('oot-water-temple');
        /* the Water Medallion completes the temple's objective (its completedByItems) */
        if (!state.inventory) throw new Error('an in-play snapshot reads the inventory');
        const done = { ...state, inventory: [...state.inventory, 'medallion_water'] };
        expect(
            filterHintGraph(sohHints, done, 2, { shuffled: false, objectives: sohObjectives }).map(
                h => h.id,
            ),
        ).not.toContain('oot-water-temple');
        /* a randomizer save (unsupported) decodes to an undeclared variant */
        const unknownQuest = decodeSohSnapshot({ ...waterTempleSnapshot(), questId: 2 });
        const shuffled = variantShuffling(unknownQuest, sohPack.catalogue) !== 'plain';
        expect(filterHintGraph(sohHints, unknownQuest, 3, { shuffled, objectives: sohObjectives })).toEqual([]);
    });

    it('gates MM hints by cycle, form and songs learned', () => {
        const night1 = decodeTwoShipSnapshot(mmSnapshot());
        const ids = filterHintGraph(mmHints, night1, 1, { shuffled: false, objectives: mmObjectives }).map(h => h.id);
        expect(ids).toContain('mm-first-cycle-fairy');
        expect(ids).not.toContain('mm-inverted-time-tip'); // no Ocarina yet
        const woodfall = decodeTwoShipSnapshot(woodfallSnapshot());
        expect(filterHintGraph(mmHints, woodfall, 2, {
            shuffled: false,
            objectives: mmObjectives,
        }).map(h => h.id)).toContain(
            'mm-woodfall-raise',
        );
    });

    /* Odolwa's Remains complete the objective (its completedByItems), so a hint for an undone
     * Woodfall goes once they're held, though the decoder reports no objectives. */
    it("hides MM's Woodfall hints once Odolwa's Remains are held", () => {
        const woodfall = decodeTwoShipSnapshot(woodfallSnapshot());
        if (!woodfall.inventory) throw new Error('an in-play snapshot reads the inventory');
        const odolwaHints = MM_HINTS.filter(h => h.objectivesIncomplete?.includes('odolwa'));
        const ids = (state: typeof woodfall) =>
            filterHintGraph(mmHints, state, 2, { shuffled: false, objectives: mmObjectives }).map(
                h => h.id,
            );
        expect(ids(woodfall)).toContain('mm-woodfall-raise');
        expect(odolwaHints.map(h => h.id)).toContain('mm-woodfall-raise');
        const done = { ...woodfall, inventory: [...woodfall.inventory, 'remains_odolwa'] };
        expect(ids(done).filter(id => odolwaHints.some(h => h.id === id))).toEqual([]);
    });
});

/* An objective id a hint names that the manifest lacks reads unknown, so the hint would never
 * show: every one must be an objective the manifest lists. */
describe.each([
    ['ship-of-harkinian', OOT_HINTS, sohObjectives],
    ['2ship2harkinian', MM_HINTS, mmObjectives],
] as const)('%s hints name only objectives the manifest lists', (_game, hints, objectives) => {
    it.each(hints.map(h => [h.id, h] as const))('%s', (_id, h) => {
        const named = [...(h.objectivesIncomplete ?? []), ...(h.objectivesComplete ?? [])];
        expect(named.filter(id => !objectives.has(id))).toEqual([]);
    });
});
