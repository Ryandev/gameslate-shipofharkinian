import { isPinHidden, type MapLandmark } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot } from '../decode.js';
import { sohSnapshot } from '../fixtures/snapshots.js';
import { catalogue } from '../pack.js';

const FREED_WORD = 9;
const cell = (id: string): MapLandmark => ({ id, label: 'Carpenter', world: [0, 0, 0], kind: 'npc' });

describe('OOT-208: a carpenter let out of his cell is off the Map, and the others are still on it', () => {
    /* each one's own number is the last two bits of the params the hideout's list gives him */
    it.each([
        ['none', 0, []],
        ['the first', 1 << 0, ['act_r2_5']],
        ['the second', 1 << 1, ['act_r4_8']],
        ['the third', 1 << 2, ['act_r5_6']],
        ['the fourth', 1 << 3, ['act_r1_8']],
    ])('%s', (_, freed, gone) => {
        const eventChkInf = Array.from({ length: 14 }, (_w, i) => (i === FREED_WORD ? freed : 0));
        const state = decodeSohSnapshot({ ...sohSnapshot(), eventChkInf });
        if (!state) throw new Error('no state');
        const there = { ...state, locationId: 'thieves_hideout' };
        const all = ['act_r1_8', 'act_r2_5', 'act_r4_8', 'act_r5_6'];
        expect(all.filter(id => isPinHidden(cell(id), catalogue.pinRules ?? [], there))).toEqual(gone);
    });
});
