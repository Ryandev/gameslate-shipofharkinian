import { collectibleRowStatus, evaluate, findCounterChecklist, getCounterView, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot, type SohRawSnapshot } from './decode.js';
import { sohSnapshot } from './fixtures/snapshots.js';
import { catalogue } from './pack.js';

/* OOT-84 to OOT-86: the Hearts card's list, the sizes of what Link carries things in, and the Bottles. */

const [MASTER_QUEST, RANDOMIZER, BOSS_RUSH] = [1, 2, 3];
const SCENES = 101;
/* inventory.upgrades: the quiver in bits 0-2, the bomb bag in 3-5, the wallet in 12-13, the seeds in 14-16 */
const upgrades = (p: { quiver?: number; bombs?: number; wallet?: number; seeds?: number }) =>
    (p.quiver ?? 0) | ((p.bombs ?? 0) << 3) | ((p.wallet ?? 0) << 12) | ((p.seeds ?? 0) << 14);
/* a set of flags as the game's 16-bit words */
const flagWords = (words: number, flags: readonly number[]) =>
    Array.from({ length: words }, (_, w) =>
        flags.filter(f => f >> 4 === w).reduce((all, f) => all | (1 << (f & 0xf)), 0),
    );

interface Had {
    size?: Parameters<typeof upgrades>[0];
    given?: readonly number[];
    events?: readonly number[];
    hearts?: number;
    taken?: readonly number[];
    questId?: number;
}
const save = ({ size = {}, given = [], events = [], hearts = 3, taken = [], questId = 0 }: Had = {}): GameState => {
    const over: Partial<SohRawSnapshot> = {
        questId,
        invUpgrades: upgrades(size),
        itemGetInf: flagWords(4, given),
        eventChkInf: flagWords(14, events),
        healthCapacity: hearts * 0x10,
        sceneCollect: Array.from({ length: SCENES }, (_, s) => (taken.includes(s) ? 0x80000000 : 0)),
    };
    return decodeSohSnapshot({ ...sohSnapshot(), ...over });
};

const rows = (counter: string, state: GameState) => {
    const set = findCounterChecklist(catalogue, counter);
    if (!set) throw new Error(`${counter} opens nothing`);
    return (set.entries ?? []).flatMap(entry => {
        const status = collectibleRowStatus(entry, state);
        return status === null ? [] : [{ ...entry, status }];
    });
};
const owned = (counter: string, state: GameState) =>
    rows(counter, state).flatMap(r => (r.status === 'collected' ? [r.id] : []));
const left = (counter: string, state: GameState) =>
    rows(counter, state).flatMap(r => (r.status === 'missing' ? [`${r.locationId} ${r.pinId}`] : []));

describe('OOT-85: every size up to the one owned is ticked', () => {
    const none = [0, 1, 2, 3];
    it.each([
        ['walletTier', 'wallet', [0, 1, 2], [1, 2, 3]],
        ['quiverTier', 'quiver', none, none],
        ['bombBagTier', 'bombs', none, none],
        ['bulletBagTier', 'seeds', none, none],
    ] as const)('%s', (counter, bag, tiers, counts) => {
        for (const questId of [0, MASTER_QUEST, RANDOMIZER]) {
            const saves = tiers.map(t => save({ questId, size: { [bag]: t } }));
            expect(saves.map(s => owned(counter, s).length)).toEqual(counts);
            expect(saves.map(s => rows(counter, s).filter(r => r.status === 'untracked'))).toEqual(saves.map(() => []));
        }
    });

    it.each([
        ['walletTier', 'rupees'],
        ['quiverTier', 'arrows'],
        ['bombBagTier', 'bombs'],
        ['bulletBagTier', 'seeds'],
    ])('%s names each size as its card does', (counter, noun) => {
        const shown = Object.values(catalogue.counters.find(c => c.id === counter)?.display ?? {});
        const names = [0, MASTER_QUEST, RANDOMIZER].map(questId => {
            const all = rows(counter, save({ questId })).map(r => /^\d+ \w+/.exec(r.name)?.[0]);
            return all.length === shown.length || counter !== 'walletTier' ? all : ['lost a size'];
        });
        const want = shown.filter(v => v !== 'None').map(v => `${v} ${noun}`);
        expect(names).toEqual([want, want, want]);
    });
});

describe('OOT-85: the next size names who still has one to give', () => {
    /* the flags each giver sets, transcribed apart from catalogue/sizes.ts */
    const [TEN_TOKENS, THIRTY_TOKENS] = [0xda, 0xdc];
    const [CHILD_GALLERY, GROWN_GALLERY, ARCHERY, BOWLING, WOODS] = [0x0d, 0x0e, 0x0f, 0x11, 0x1d];
    const house = 'kakariko_village ex_12';
    const [gallery, archery] = ['kakariko_village ex_11', 'gerudos_fortress archery'];
    const [goron, bowling] = ['goron_city act_r3_17', 'market ex_8'];
    const [market, woods] = ['market ex_9', 'lost_woods woods_target'];
    it.each<[string, string, Had, string[]]>([
        ['the bow alone', 'quiverTier', { size: { quiver: 1 } }, [gallery, archery]],
        ['the gallery first', 'quiverTier', { size: { quiver: 2 }, given: [GROWN_GALLERY] }, [archery]],
        ['the archery first', 'quiverTier', { size: { quiver: 2 }, given: [ARCHERY] }, [gallery]],
        ['both', 'quiverTier', { size: { quiver: 3 }, given: [GROWN_GALLERY, ARCHERY] }, []],
        ['the first bomb bag', 'bombBagTier', { size: { bombs: 1 } }, [goron, bowling]],
        ['the Goron first, whose own flag isn’t read', 'bombBagTier', { size: { bombs: 2 } }, [bowling]],
        ['the bowling first', 'bombBagTier', { size: { bombs: 2 }, given: [BOWLING] }, [goron]],
        ['both', 'bombBagTier', { size: { bombs: 3 }, given: [BOWLING] }, []],
        ['the slingshot alone', 'bulletBagTier', { size: { seeds: 1 } }, [market, woods]],
        ['the gallery first', 'bulletBagTier', { size: { seeds: 2 }, given: [CHILD_GALLERY] }, [woods]],
        ['the woods first', 'bulletBagTier', { size: { seeds: 2 }, given: [WOODS] }, [market]],
        ['both', 'bulletBagTier', { size: { seeds: 3 }, given: [CHILD_GALLERY, WOODS] }, []],
        ['no tokens', 'walletTier', {}, [house, house]],
        ['both wallets', 'walletTier', { size: { wallet: 2 }, events: [TEN_TOKENS, THIRTY_TOKENS] }, []],
    ])('%s: %s', (_, counter, had, expected) => expect(left(counter, save(had))).toEqual(expected));

    it.each([
        [[TEN_TOKENS], /30 Gold Skulltula/],
        [[THIRTY_TOKENS], /10 Gold Skulltula/],
    ])('one wallet given, by event %j', (events, asks) => {
        const [next, ...rest] = rows('walletTier', save({ size: { wallet: 1 }, events })).filter(
            r => r.status === 'missing',
        );
        expect(rest).toEqual([]);
        expect(next?.where).toMatch(asks);
    });

    it.each([1, 2, 3])('each size once where the givers’ flags aren’t read: tier %i', tier => {
        const invUpgrades = upgrades({ quiver: tier, bombs: tier, seeds: tier });
        const state = decodeSohSnapshot({ ...sohSnapshot(), invUpgrades });
        expect(state.flagSets?.['itemGetInf']).toBeUndefined();
        for (const counter of ['quiverTier', 'bombBagTier', 'bulletBagTier']) {
            expect(rows(counter, state)).toHaveLength(3);
            expect(owned(counter, state)).toHaveLength(tier);
        }
    });

    it('with both bags given, each stands by the size it comes with in the usual order', () => {
        const both = rows('bombBagTier', save({ size: { bombs: 3 }, given: [BOWLING] }));
        expect(both.map(r => `${r.locationId} ${r.pinId}`).slice(1)).toEqual([goron, bowling]);
    });

    it('the wallet is yours from the start, so its card is never held back', () => {
        const reveal = catalogue.counters.find(c => c.id === 'walletTier')?.revealWhen;
        expect(reveal && evaluate(reveal, save())).toBe('met');
    });
});

describe('OOT-84: what the hearts are made of', () => {
    /* the lairs' scene numbers, transcribed apart from dungeons.ts */
    const LAIRS: Record<string, number> = {
        deku_tree: 0x11,
        dodongos_cavern: 0x12,
        jabu_jabu: 0x13,
        forest_temple: 0x14,
        fire_temple: 0x15,
        water_temple: 0x16,
        spirit_temple: 0x17,
        shadow_temple: 0x18,
    };
    const everyLair = Object.values(LAIRS);

    it('adds up to the card’s 20', () => {
        const counter = catalogue.counters.find(c => c.id === 'heartContainers');
        if (!counter) throw new Error('no Hearts card');
        expect(getCounterView(counter, save({ hearts: 5 }))?.text).toBe('5/20');
        expect(3 + everyLair.length + 36 / 4).toBe(counter.max);
        expect(rows('heartContainers', save()).map(r => r.id)).toEqual([
            'hearts_start',
            ...Object.keys(LAIRS).map(id => `heart_container_${id}`),
            'hearts_from_pieces',
        ]);
    });

    it.each(Object.entries(LAIRS))('the boss of %s, by the flag of its own room alone', (id, lair) => {
        for (const questId of [0, MASTER_QUEST])
            expect(owned('heartContainers', save({ hearts: 4, taken: [lair], questId }))).toEqual([
                'hearts_start',
                `heart_container_${id}`,
            ]);
    });

    it.each<[string, Had, boolean]>([
        ['all nine and no boss', { hearts: 12 }, true],
        ['eight and one boss, as many hearts', { hearts: 12, taken: [0x11] }, false],
        ['everything', { hearts: 20, taken: everyLair }, true],
        ['every boss, one heart of pieces short', { hearts: 19, taken: everyLair }, false],
    ])('the pieces’ nine: %s', (_, had, done) =>
        expect(owned('heartContainers', save(had)).includes('hearts_from_pieces')).toBe(done));

    /* the Fire Temple save of the player's-eye review: 9 hearts, four bosses beaten, two made from pieces */
    it.each<[string, Had, string[]]>([
        ['none made', { hearts: 4, taken: [0x11] }, ['9 hearts: from Pieces of Heart']],
        ['two', { hearts: 9, taken: [0x11, 0x12, 0x13, 0x14] }, ['2 hearts: made from Pieces of Heart so far', '7 more hearts: from the Pieces of Heart still out there']],
        ['all nine', { hearts: 20, taken: everyLair }, ['9 hearts: from Pieces of Heart']],
    ])('OOT-97: the hearts from pieces, %s: the ticked rows add up to the hearts there are', (_, had, expected) => {
        const state = save(had);
        const drawn = rows('heartContainers', state);
        expect(drawn.map(r => r.name).filter(n => n.includes('Pieces'))).toEqual(expected);
        const sum = (es: typeof drawn) => es.reduce((n, r) => n + Number(/^\d+/.exec(r.name)?.[0]), 0);
        const ticked = new Set(owned('heartContainers', state));
        expect([sum(drawn.filter(r => ticked.has(r.id))), sum(drawn)]).toEqual([had.hearts, 20]);
    });

    it('OOT-97: the card of the four pieces says what they count toward, and not that they are all of them', () =>
        expect(catalogue.counters.filter(c => c.id.startsWith('heartPieces')).map(c => c.label)).toEqual(['Pieces toward a heart', 'Pieces toward a heart']));
});

describe.each([RANDOMIZER, BOSS_RUSH])('OOT-86: the lists of a file of kind %i name nobody and no place', questId => {
    const state = save({ questId, hearts: 20, given: [0x02], size: { quiver: 1, bombs: 1, seeds: 1 } });
    it.each([
        ['walletTier', 3],
        ['quiverTier', 3],
        ['bombBagTier', 3],
        ['bulletBagTier', 3],
        ['bottlesOwned', 4],
        ['heartContainers', 1],
    ])('%s', (counter, count) => {
        const listed = rows(counter, state);
        expect(listed).toHaveLength(count);
        for (const r of listed) {
            expect([r.id, r.locationName, r.locationId, r.pinId, r.needItems, r.needs]).toEqual([
                r.id,
                'Anywhere',
                ...Array<undefined>(4),
            ]);
        }
        /* and in the plain game none of those rows is there */
        expect(rows(counter, save()).filter(r => r.locationName === 'Anywhere')).toEqual([]);
    });

    it('the bottles held are counted, whoever gave them', () => {
        const invItems = [0x14, 0x15, ...Array<number>(22).fill(0xff)];
        const two = decodeSohSnapshot({ ...sohSnapshot(), questId: RANDOMIZER, invItems });
        expect(owned('bottlesOwned', two)).toEqual(['bottle_1_anywhere', 'bottle_2_anywhere']);
    });

    it('the smallest of each in Master Quest is in its dungeon, in no chest of the plain game’s', () => {
        const first = ['quiverTier', 'bombBagTier', 'bulletBagTier'].map(c => rows(c, save({ questId: MASTER_QUEST }))[0]);
        expect(first.map(r => [r?.locationId, r?.pinId])).toEqual([
            ['forest_temple', undefined],
            ['dodongos_cavern', undefined],
            ['deku_tree', undefined],
        ]);
    });
});

it('OOT-84, OOT-85: the lists need only items the pack knows', () => {
    const items = new Set(catalogue.items.map(i => i.id));
    const needs = ['walletTier', 'quiverTier', 'bombBagTier', 'bulletBagTier', 'heartContainers'].flatMap(c =>
        (findCounterChecklist(catalogue, c)?.entries ?? []).flatMap(e => e.needItems ?? []),
    );
    expect(needs.length).toBeGreaterThan(0);
    expect(needs.filter(i => !items.has(i))).toEqual([]);
});
