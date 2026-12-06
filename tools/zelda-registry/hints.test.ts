import {
    filterHintGraph,
    HintGraphSchema,
    objectivesById,
    variantShuffling,
} from '@gameslate/sdk';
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
    it('gates OoT hints by place and age, and hides them all in a randomizer', () => {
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
        const rando = { ...state, variant: 'randomizer' };
        const shuffled = variantShuffling(rando, sohPack.catalogue) !== 'plain';
        expect(filterHintGraph(sohHints, rando, 3, { shuffled, objectives: sohObjectives })).toEqual([]);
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
});
