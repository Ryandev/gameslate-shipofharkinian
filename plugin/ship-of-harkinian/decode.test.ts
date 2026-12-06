import { evaluate, getObjectiveStatus, type ObjectiveMeta } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot, type SohRawSnapshot } from './decode.js';
import { sohSnapshot, waterTempleSnapshot } from './fixtures/snapshots.js';

describe('decodeSohSnapshot', () => {
    it('decodes adult Link in the Water Temple: age, items, keys, chests and heading', () => {
        const state = decodeSohSnapshot(waterTempleSnapshot());
        expect(state.locationId).toBe('water_temple');
        expect(state.flags['is_adult']).toBe(true);
        expect(state.inventory).toContain('iron_boots');
        expect(state.stats?.['smallKeys']).toBe(2);
        expect(state.stats?.['chestFlags']).toBe(32);
        expect(state.position?.headingDeg).toBeCloseTo(180, 1);
        expect(state.stats?.['heartContainers']).toBe(10); // 0xa0 / 16
        expect(state.stats?.['heartPieces']).toBe(0);
        expect(state.stats?.['isAdult']).toBe(1);
    });

    it('decodes hearts, Pieces of Heart and upgrade tiers', () => {
        expect(decodeSohSnapshot(sohSnapshot()).stats).toMatchObject({
            heartContainers: 3,
            heartPieces: 3,
            quiverTier: 2,
            bombBagTier: 1,
            walletTier: 2,
            bulletBagTier: 1,
            isAdult: 0,
        });
    });

    /* Kokiri Forest "GS Know It All House" = params 0x4C02 -> byte 0x0C, bit 0x02 */
    it('streams the Gold Skulltula token flags four bytes to a word', () => {
        const state = decodeSohSnapshot({ ...sohSnapshot(), gsFlags: [0, 0, 0, 0x02, 0, 0] });
        expect(state.stats?.['gsFlags3']).toBe(0x02);
    });

    /* Giant's Knife and Biggoron's Sword share an equipment bit; bgsFlag tells them apart */
    it("tells the Giant's Knife from Biggoron's Sword", () => {
        const knife = decodeSohSnapshot({ ...sohSnapshot(), invEquipment: 0x0004, bgsFlag: 0 });
        expect(knife.inventory).toContain('giants_knife');
        expect(knife.inventory).not.toContain('biggoron_sword');
        const bgs = decodeSohSnapshot({ ...sohSnapshot(), invEquipment: 0x0004, bgsFlag: 1 });
        expect(bgs.inventory).toContain('biggoron_sword');
    });
});

/* gSaveContext.gameMode 1 is the title (its attract demo), 2 the file select: not the player's file. */
describe("the player's save", () => {
    /* Water Temple Link, holding the Kokiri Emerald (quest bit 18) as well */
    const withEmerald = (over: Partial<SohRawSnapshot> = {}) =>
        decodeSohSnapshot({
            ...waterTempleSnapshot(),
            questItems: waterTempleSnapshot().questItems | (1 << 18),
            ...over,
        });
    const emerald: ObjectiveMeta = { id: 'emerald', label: "Obtain the Kokiri's Emerald" };

    it.each([
        ['on the title', { gameMode: 1 }],
        ['on the file select', { gameMode: 2 }],
        ['with no valid save', { hasValidSave: false }],
    ])('is not read %s: unread, not empty or false', (_, over) => {
        const state = withEmerald(over);
        for (const field of ['inventory', 'equipped', 'counters', 'stats', 'flagSets']) {
            expect(state).not.toHaveProperty(field);
        }
        expect(evaluate({ has: 'iron_boots' }, state)).toBe('unknown');
        expect(state.objectives).toEqual({});
        expect(state.flags).toEqual({});
        expect(getObjectiveStatus(emerald, state, false)).not.toBe('complete');
    });

    it.each([
        ['in play', {}],
        ['paused', { pauseState: 1 }],
        ['in a screen transition', { inTransition: true }],
    ])('is read %s', (_, over) => {
        const state = withEmerald(over);
        expect(state.inventory).toContain('iron_boots');
        expect(state.equipped).toBe('master_sword');
        expect(state.counters?.['heartContainers']).toBe(10);
        expect(state.flags['deku_tree_clear']).toBe(true);
        expect(getObjectiveStatus(emerald, state, false)).toBe('complete');
    });
});
