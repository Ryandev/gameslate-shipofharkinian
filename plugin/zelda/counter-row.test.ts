import { counterRowViews, type Catalogue, type GameState } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot } from '../ship-of-harkinian/decode.js';
import { sohSnapshot, waterTempleSnapshot } from '../ship-of-harkinian/fixtures/snapshots.js';
import sohPack from '../ship-of-harkinian/pack.js';

/*
 * The Inventory panel's key and token row, from decoded snapshots. The rows are what the core drew
 * from its own Zelda-named counters before the packs declared them (sdk 0.3.36): the same cells,
 * labels, values, mutes and icons, checked then against 1296 decoded states.
 */
const row = (catalogue: Catalogue, state: GameState) =>
    counterRowViews(catalogue, state).map(c => [c.label, c.value, c.muted, c.icon]);

const SMALL_KEY = 'small_key';
const BOSS_KEY = 'boss_key';
const SKULLTULA = 'gold_skulltula';

describe('the counter row', () => {
    it.each<[string, GameState, unknown[]]>([
        [
            'the Water Temple, Compass and Map but no Boss Key',
            decodeSohSnapshot(waterTempleSnapshot()),
            [
                ['Small Key', '02', false, SMALL_KEY],
                ['Boss Key', 'No', true, BOSS_KEY],
                ['Skulltulas', '24', false, SKULLTULA],
            ],
        ],
        [
            'the Water Temple with its Boss Key',
            decodeSohSnapshot({ ...waterTempleSnapshot(), dungeonItemsByte: 0x07 }),
            [
                ['Small Key', '02', false, SMALL_KEY],
                ['Boss Key', 'Yes', false, BOSS_KEY],
                ['Skulltulas', '24', false, SKULLTULA],
            ],
        ],
        [
            'Kokiri Forest on a new file: all muted',
            decodeSohSnapshot(sohSnapshot()),
            [
                ['Small Key', '00', true, SMALL_KEY],
                ['Boss Key', 'No', true, BOSS_KEY],
                ['Skulltulas', '00', true, SKULLTULA],
            ],
        ],
        ['the title: no save read, no row', decodeSohSnapshot({ ...waterTempleSnapshot(), gameMode: 1 }), []],
    ])('Ocarina of Time: %s', (_, state, cells) => {
        expect(row(sohPack.catalogue, state)).toEqual(cells);
    });
});
