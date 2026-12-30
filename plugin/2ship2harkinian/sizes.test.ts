import { collectibleRowStatus, findCounterChecklist, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';

/* MM-82: the sizes of the Wallet, the Quiver and the Bomb Bag, opened from their cards on Items. */

/* inventory.upgrades: the quiver in bits 0-2, the bomb bag in 3-5, the wallet in 12-13 */
const upgrades = (p: { quiver?: number; bombBag?: number; wallet?: number }) =>
    (p.quiver ?? 0) | ((p.bombBag ?? 0) << 3) | ((p.wallet ?? 0) << 12);
/* week events by index and mask, transcribed apart from sizes.ts */
const BANK = [10, 0x08] as const;
const SPIDER_HOUSE = [13, 0x40] as const;
const TOWN = [59, 0x20] as const;
const SWAMP = [59, 0x10] as const;
const save = (held: Parameters<typeof upgrades>[0], given: ReadonlyArray<readonly [number, number]> = []) => {
    const weekEventReg = new Array<number>(100).fill(0);
    for (const [index, mask] of given) weekEventReg[index] = (weekEventReg[index] ?? 0) | mask;
    return decodeTwoShipSnapshot({ ...mmSnapshot(), invUpgrades: upgrades(held), weekEventReg });
};

const rows = (counter: string, state: GameState) => {
    const set = findCounterChecklist(catalogue, counter);
    if (!set) throw new Error(`${counter} opens nothing`);
    return (set.entries ?? []).flatMap(e => {
        const status = collectibleRowStatus(e, state);
        return status === null ? [] : [{ name: e.name, status, at: `${e.locationId} ${e.pinId}` }];
    });
};
const owned = (counter: string, state: GameState) =>
    rows(counter, state)
        .filter(r => r.status === 'collected')
        .map(r => r.name);
const left = (counter: string, state: GameState) =>
    rows(counter, state)
        .filter(r => r.status === 'missing')
        .map(r => r.at);

describe('MM-82: every size up to the one owned is ticked', () => {
    it.each<[string, Array<Parameters<typeof upgrades>[0]>, number[]]>([
        ['walletTier', [{ wallet: 0 }, { wallet: 1 }, { wallet: 2 }], [1, 2, 3]],
        ['quiverTier', [{ quiver: 0 }, { quiver: 1 }, { quiver: 2 }, { quiver: 3 }], [0, 1, 2, 3]],
        ['bombBagTier', [{ bombBag: 0 }, { bombBag: 1 }, { bombBag: 2 }, { bombBag: 3 }], [0, 1, 2, 3]],
    ])('%s', (counter, saves, counts) => {
        for (const held of saves) expect(rows(counter, save(held))).toHaveLength(3);
        expect(saves.map(held => owned(counter, save(held)).length)).toEqual(counts);
    });

    it('names each size as its card does', () => {
        for (const [counter, noun] of [
            ['walletTier', 'rupees'],
            ['quiverTier', 'arrows'],
            ['bombBagTier', 'bombs'],
        ] as const) {
            const shown = Object.values(catalogue.counters.find(c => c.id === counter)?.display ?? {});
            const names = rows(counter, save({})).map(r => r.name);
            expect(names.map(n => /^\d+ \w+/.exec(n)?.[0])).toEqual(
                shown.filter(v => v !== 'None').map(v => `${v} ${noun}`),
            );
        }
    });
});

describe('MM-82: the next size names who still has one to give', () => {
    const bank = 'west_clock_town act_r0_21';
    const house = 'oceanside_spider_house act_r0_2';
    const town = 'town_shooting_gallery act_r0_2';
    const swamp = 'swamp_shooting_gallery act_r0_1';
    it.each<[string, string, GameState, string[]]>([
        ['neither wallet given', 'walletTier', save({}), [bank, house]],
        ['the bank first', 'walletTier', save({ wallet: 1 }, [BANK]), [house]],
        ['the spider house first', 'walletTier', save({ wallet: 1 }, [SPIDER_HOUSE]), [bank]],
        ['both wallets', 'walletTier', save({ wallet: 2 }, [BANK, SPIDER_HOUSE]), []],
        ['the bow alone', 'quiverTier', save({ quiver: 1 }), [town, swamp]],
        ['the town gallery first', 'quiverTier', save({ quiver: 2 }, [TOWN]), [swamp]],
        ['the swamp gallery first', 'quiverTier', save({ quiver: 2 }, [SWAMP]), [town]],
        ['both galleries', 'quiverTier', save({ quiver: 3 }, [TOWN, SWAMP]), []],
    ])('%s', (_, counter, state, expected) => expect(left(counter, state)).toEqual(expected));

    it('the wallet is yours from the start, so its card is never held back', () => {
        const wallet = catalogue.counters.find(c => c.id === 'walletTier');
        expect(wallet?.revealWhen).toEqual({ counter: 'walletTier', gte: 0 });
    });

    it('needs only items the pack knows', () => {
        const items = new Set(catalogue.items.map(i => i.id));
        const needs = ['walletTier', 'quiverTier', 'bombBagTier'].flatMap(c =>
            (findCounterChecklist(catalogue, c)?.entries ?? []).flatMap(e => e.needItems ?? []),
        );
        expect(needs.length).toBeGreaterThan(0);
        expect(needs.filter(i => !items.has(i))).toEqual([]);
    });
});
