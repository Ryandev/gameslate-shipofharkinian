import {
    belongsNow,
    createEvaluationContext,
    evaluate,
    referenceFound,
    spoilerView,
    unseenNames,
    namesMatcher,
    type GameState,
    type ReferenceEntry,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogueOf, holdingEverything, inPlay, MOVED_FILES, PLAIN_FILES, type FileKind } from './testing/file-kinds.js';
import { drawnText, linesNaming } from './zelda/drawn-text.js';
import { WAY_ON_SECTION_ID, wayOnSection } from './zelda/way-on.js';

/* OOT-144, MM-144: Ref's "The way on", on saves decoded from hand-made snapshots. */

type Game = 'oot' | 'mm';
const plain = (game: Game): FileKind => {
    const file = PLAIN_FILES.find(f => f.game === game);
    if (!file) throw new Error(`no plain file of ${game}`);
    return file;
};
/* Hyrule Field, and South Clock Town as Link himself */
const HYRULE_FIELD = 0x51;
const SOUTH_CLOCK_TOWN = 0x6f;
const CHILD = { linkAge: 1 };
const ADULT = { linkAge: 0 };
const HUMAN = { playerForm: 4 };
const NO_MAGIC = { magicLevel: 0 };
const MAGIC = { magicLevel: 1 };

const save = (game: Game, inventory: readonly string[], raw: object = {}): GameState => ({
    ...inPlay(plain(game), game === 'oot' ? HYRULE_FIELD : SOUTH_CLOCK_TOWN, { ...NO_MAGIC, ...(game === 'oot' ? CHILD : HUMAN), ...raw }),
    inventory: [...inventory],
});

const cards = (game: Game): ReferenceEntry[] => {
    const section = catalogueOf(game).reference.find(s => s.id === WAY_ON_SECTION_ID);
    if (!section) throw new Error(`no such page in ${game}`);
    return section.entries;
};
const card = (game: Game, id: string): ReferenceEntry => {
    const c = cards(game).find(e => e.id === id);
    if (!c) throw new Error(`no card ${id}`);
    return c;
};

/* the core's own reading of "Open to you" (its REFMAN-11): what the player is told, not what `done` says */
const saysOpen = (e: ReferenceEntry, s: GameState): boolean => {
    const needs = e.needs ?? [];
    return (e.done !== undefined && evaluate(e.done, s) === 'met') || (needs.length > 0 && needs.every(has => evaluate({ has }, s) === 'met'));
};
/* what stands on a card besides its own words: the lines for things held */
const lines = (e: ReferenceEntry, s: GameState): string[] =>
    (e.rows ?? []).filter(r => r.revealWhen && evaluate(r.revealWhen, s) === 'met').map(r => `${r.label}: ${r.detail}`);

type Row = [card: string, held: string[], raw: object, open: boolean];

/* one row for each branch of each card, both ways */
const OOT_ROWS: Row[] = [
    ['gate_webs', [], CHILD, false],
    ['gate_webs', ['deku_stick'], CHILD, true],
    ['gate_webs', ['deku_stick'], ADULT, false],
    ['gate_webs', ['dins_fire'], { ...CHILD, ...MAGIC }, true],
    ['gate_webs', ['dins_fire'], { ...ADULT, ...MAGIC }, true],
    ['gate_webs', ['dins_fire'], { ...ADULT, ...NO_MAGIC }, false],
    ['gate_webs', ['fairy_bow', 'fire_arrows'], { ...ADULT, ...MAGIC }, true],
    ['gate_webs', ['fairy_bow', 'fire_arrows'], { ...ADULT, ...NO_MAGIC }, false],
    ['gate_webs', ['fairy_bow', 'fire_arrows'], { ...CHILD, ...MAGIC }, false],
    ['gate_webs', ['fire_arrows'], { ...ADULT, ...MAGIC }, false],
    ['gate_eyes', ['slingshot'], CHILD, true],
    ['gate_eyes', ['slingshot'], ADULT, false],
    ['gate_eyes', ['fairy_bow'], ADULT, true],
    ['gate_eyes', ['fairy_bow'], CHILD, false],
    ['gate_boulders', [], CHILD, false],
    ['gate_boulders', ['bombs'], CHILD, true],
    ['gate_boulders', ['bombchu'], ADULT, true],
    ['gate_boulders', ['megaton_hammer'], ADULT, false],
    ['gate_crest', ['ocarina_fairy', 'song_lullaby'], CHILD, true],
    ['gate_crest', ['song_lullaby'], CHILD, false],
    ['gate_crest', ['ocarina_fairy'], CHILD, false],
    ['gate_hook', ['hookshot'], ADULT, true],
    ['gate_hook', ['hookshot'], CHILD, false],
    ['gate_time_blocks', ['ocarina_fairy', 'ocarina_time', 'song_time'], ADULT, true],
    ['gate_time_blocks', ['song_time'], ADULT, false],
    ['gate_time_blocks', ['ocarina_fairy'], ADULT, false],
    ['gate_heat', ['goron_tunic'], ADULT, true],
    ['gate_heat', ['goron_tunic'], CHILD, false],
    ['gate_rusty_switches', ['megaton_hammer'], ADULT, true],
    ['gate_rusty_switches', ['megaton_hammer'], CHILD, false],
    ['gate_red_ice', ['bottle', 'blue_fire'], ADULT, true],
    ['gate_red_ice', ['bottle'], ADULT, false],
    ['gate_false_walls', ['lens_of_truth'], CHILD, true],
    ['gate_false_walls', [], ADULT, false],
    ['gate_silver_blocks', ['gorons_bracelet', 'silver_gauntlets'], ADULT, true],
    ['gate_silver_blocks', ['gorons_bracelet', 'silver_gauntlets'], CHILD, false],
    ['gate_silver_blocks', ['gorons_bracelet'], ADULT, false],
];
const MM_ROWS: Row[] = [
    ['gate_flowers', ['deku_mask'], {}, true],
    ['gate_flowers', [], {}, false],
    /* MM-214: cursed, before the mask */
    ['gate_flowers', [], { playerForm: 3 }, true],
    ['gate_webs', ['deku_stick'], {}, true],
    ['gate_webs', ['heros_bow', 'fire_arrows'], MAGIC, true],
    ['gate_webs', ['heros_bow', 'fire_arrows'], NO_MAGIC, false],
    ['gate_webs', ['fire_arrows'], MAGIC, false],
    ['gate_boulders', ['bombs'], {}, true],
    ['gate_boulders', ['bombchu'], {}, true],
    ['gate_boulders', ['blast_mask'], {}, true],
    ['gate_boulders', ['goron_mask'], {}, false],
    ['gate_huge_boulders', ['powder_keg', 'goron_mask'], {}, true],
    ['gate_huge_boulders', ['powder_keg'], {}, false],
    ['gate_huge_boulders', ['bombs', 'goron_mask'], {}, false],
    ['gate_fences', ['ocarina_of_time', 'song_epona'], {}, true],
    ['gate_fences', ['ocarina_of_time'], {}, false],
    ['gate_fences', ['song_epona'], {}, false],
    ['gate_ice', ['heros_bow', 'fire_arrows'], MAGIC, true],
    ['gate_ice', ['heros_bow', 'fire_arrows'], NO_MAGIC, false],
    ['gate_ice', ['fire_arrows'], MAGIC, false],
    ['gate_ice', ['hot_spring_water'], {}, true],
    ['gate_ice', ['spring_water'], {}, false],
    ['gate_unseen_steps', ['lens_of_truth'], {}, true],
    ['gate_unseen_steps', [], {}, false],
    ['gate_wide_gaps', ['goron_mask'], MAGIC, true],
    ['gate_wide_gaps', ['goron_mask'], NO_MAGIC, false],
    ['gate_deep_water', ['zora_mask'], {}, true],
    ['gate_deep_water', [], {}, false],
    ['gate_hook', ['hookshot'], {}, true],
    ['gate_hook', [], {}, false],
    ['gate_open_water', ['heros_bow', 'ice_arrows'], MAGIC, true],
    ['gate_open_water', ['heros_bow', 'ice_arrows'], NO_MAGIC, false],
    ['gate_open_water', ['ice_arrows'], MAGIC, false],
    ['gate_floor_switches', ['ocarina_of_time', 'song_elegy'], {}, true],
    ['gate_floor_switches', ['ocarina_of_time'], {}, false],
    ['gate_floor_switches', ['song_elegy'], {}, false],
    ['gate_sun_blocks', ['heros_bow', 'light_arrows'], MAGIC, true],
    ['gate_sun_blocks', ['heros_bow', 'light_arrows'], NO_MAGIC, false],
    ['gate_sun_blocks', ['light_arrows'], MAGIC, false],
    ['gate_sun_blocks', ['mirror_shield'], MAGIC, false],
];
/* a room, a key or the depth decides these */
const NEVER_OPEN = { oot: ['gate_barred_doors', 'gate_deep_water', 'gate_locked_doors'], mm: ['gate_locked_doors'] };

describe.each([['oot', OOT_ROWS], ['mm', MM_ROWS]] as const)('OOT-144, MM-144: "Open to you" is never wrong, %s', (game, rows) => {
    it.each(rows)('%s, holding %j, %j: %s', (id, held, raw, open) => expect(saysOpen(card(game, id), save(game, held, raw))).toBe(open));

    it('has a row that opens and one that doesn’t for every card but those that never say it', () => {
        const tried = (open: boolean) => new Set(rows.filter(r => r[3] === open).map(r => r[0]));
        const all = cards(game).map(c => c.id);
        for (const open of [true, false])
            expect(all.filter(id => !tried(open).has(id) && !NEVER_OPEN[game].includes(id)), String(open)).toEqual([]);
    });

    it('never says it of what no item decides, whatever is held', () => {
        for (const raw of [CHILD, ADULT])
            for (const id of NEVER_OPEN[game]) {
                expect(saysOpen(card(game, id), { ...holdingEverything(plain(game), SOUTH_CLOCK_TOWN), ...raw }), id).toBe(false);
                expect([card(game, id).needs, card(game, id).done], id).toEqual([undefined, undefined]);
            }
    });

    /* the core opens a card by its list of needs too, so a list never says more than `done` does */
    it('says it by its list only where it says it by all it takes, at each age, with every mix of its things', () => {
        const heldOn = (e: ReferenceEntry) => [...new Set([...(e.needs ?? []), 'heros_bow', 'fairy_bow'])];
        for (const e of cards(game).filter(c => c.needs))
            for (let mix = 0; mix < 1 << heldOn(e).length; mix++) {
                const held = heldOn(e).filter((_, i) => (mix >> i) & 1);
                for (const age of [CHILD, ADULT])
                    for (const magic of [MAGIC, NO_MAGIC]) {
                        const s = save(game, held, game === 'oot' ? { ...age, ...magic } : magic);
                        if (!e.done) throw new Error(`${e.id} has a list and no done`);
                        expect(saysOpen(e, s), `${e.id} ${held.join()}`).toBe(evaluate(e.done, s) === 'met');
                    }
            }
    });

    it('says it of nothing where nothing is read', () => {
        const { inventory: _, ...unread } = save(game, []);
        expect(cards(game).filter(e => saysOpen(e, unread)).map(e => e.id)).toEqual([]);
    });
});

describe('OOT-144: an upgrade opens what the first form did, as the save has it', () => {
    /* z64item.h: the Longshot's own item, and the strength upgrade in bits 6 to 8 */
    const LONGSHOT = 0x0b;
    const GOLDEN = 3 << 6;
    it('the Longshot alone, and the Golden Gauntlets alone', () => {
        const s = inPlay(plain('oot'), HYRULE_FIELD, { ...ADULT, invItems: [LONGSHOT], invUpgrades: GOLDEN });
        expect([saysOpen(card('oot', 'gate_hook'), s), saysOpen(card('oot', 'gate_silver_blocks'), s)]).toEqual([true, true]);
    });
});

describe('OOT-144, MM-144: a line for each thing held that could do it, and none before', () => {
    it('says the age only once Link is known to have two', () => {
        const eyes = card('oot', 'gate_eyes');
        expect(lines(eyes, save('oot', []))).toEqual([]);
        expect(lines(eyes, save('oot', ['slingshot']))).toEqual(['Fairy Slingshot: Its seeds do it.']);
        expect(lines(eyes, save('oot', ['slingshot', 'fairy_bow', 'master_sword'], ADULT))).toEqual([
            'Fairy Slingshot: Its seeds do it. Only as a child.',
            'Fairy Bow: Any arrow does it. Only as an adult.',
        ]);
    });

    it('says where the Mirror Shield is enough, which never opens the card', () =>
        expect(lines(card('mm', 'gate_sun_blocks'), save('mm', ['mirror_shield']))).toEqual([
            'Mirror Shield: Only where a beam of light comes in.',
        ]));

    it('refuses a thing the pack has no name for', () =>
        expect(() =>
            wayOnSection({ items: [], cards: [{ id: 'x', title: 'X', summary: 'x', needsText: 'x', opens: 'ways', ways: [{ item: 'nothing', says: 'x' }] }] }),
        ).toThrow(/no item nothing/));
});

/* what the page draws on a save at a level, a listed need by its name where the level lets it be named */
const views = (game: Game, s: GameState | null, level: 'found' | 'left' | 'all', view: 'shown' | 'masked' = 'shown') => {
    const cat = catalogueOf(game);
    return cards(game).filter(e => {
        if (!s) return spoilerView(level, { found: e.done ? 'unknown' : 'none', ...(e.revealWhen ? { safe: 'unknown' as const } : {}), kind: 'title' }) === view;
        const ctx = createEvaluationContext(cat, s);
        const names = namesMatcher(unseenNames({ catalogue: cat, state: s, ctx, level, isRevealed: () => false, unvisitedAreas: [] }));
        const safe = e.revealWhen ? { safe: evaluate(e.revealWhen, s, ctx) } : {};
        return spoilerView(level, { found: referenceFound(e, s, ctx), ...safe, kind: 'title', namesUnseen: names(e.title) }) === view;
    }).map(e => e.id);
};

const OOT_LATER = ['gate_rusty_switches', 'gate_red_ice', 'gate_silver_blocks'];
const MM_LATER = ['gate_unseen_steps', 'gate_wide_gaps', 'gate_deep_water', 'gate_open_water', 'gate_floor_switches', 'gate_sun_blocks'];
const idsBut = (game: Game, not: string[]) => cards(game).map(c => c.id).filter(id => !not.includes(id));

describe('OOT-144, MM-144: what waits, and for what', () => {
    it('oot: three wait for the Master Sword', () => {
        const fresh = save('oot', []);
        expect(views('oot', fresh, 'left', 'masked')).toEqual(OOT_LATER);
        expect(views('oot', fresh, 'left')).toEqual(idsBut('oot', OOT_LATER));
        expect(views('oot', save('oot', ['master_sword'], ADULT), 'left', 'masked')).toEqual([]);
        expect(views('oot', null, 'left', 'masked')).toEqual(OOT_LATER);
    });

    /* the week events as the game numbers them, transcribed apart from walkthrough.ts */
    const been = (...events: Array<[number, number]>) => {
        const weekEventReg = new Array<number>(100).fill(0);
        for (const [index, mask] of events) weekEventReg[index] = (weekEventReg[index] ?? 0) | mask;
        return save('mm', [], { weekEventReg });
    };
    const MOUNTAIN_VILLAGE: [number, number] = [0, 0x20];
    const GREAT_BAY: [number, number] = [1, 0x08];
    const IKANA: [number, number] = [0, 0x04];
    it.each<[string, GameState, string[]]>([
        ['a new game', been(), MM_LATER],
        ['the mountains reached', been(MOUNTAIN_VILLAGE), MM_LATER.slice(2)],
        ['the first temple done', save('mm', ['remains_odolwa']), MM_LATER.slice(2)],
        ['the sea reached too', been(MOUNTAIN_VILLAGE, GREAT_BAY), MM_LATER.slice(4)],
        ['Ikana reached alone', been(IKANA), MM_LATER.slice(0, 4)],
        ['the third temple done, Ikana not yet reached: its name waits', save('mm', ['remains_odolwa', 'remains_goht', 'remains_gyorg']), ['gate_floor_switches']],
        ['all of it', been(MOUNTAIN_VILLAGE, GREAT_BAY, IKANA), []],
    ])('mm: %s', (_, s, waiting) => {
        expect(views('mm', s, 'left', 'masked')).toEqual(waiting);
        expect(views('mm', s, 'left')).toEqual(idsBut('mm', waiting));
    });

    it('shows them all at "Everything", and once everything is held at every level', () => {
        for (const game of ['oot', 'mm'] as const) {
            expect(views(game, save(game, []), 'all')).toEqual(idsBut(game, []));
            const s = { ...holdingEverything(plain(game), SOUTH_CLOCK_TOWN) };
            for (const level of ['found', 'left', 'all'] as const) expect(views(game, s, level, 'masked')).toEqual([]);
            expect(views(game, s, 'left')).toEqual(idsBut(game, []));
        }
    });

    it('at "Only what I’ve found", a new game has the cards no item opens', () => {
        expect(views('oot', save('oot', []), 'found')).toEqual(NEVER_OPEN.oot);
        expect(views('mm', save('mm', []), 'found')).toEqual(NEVER_OPEN.mm);
        expect(views('oot', save('oot', ['deku_stick']), 'found')).toContain('gate_webs');
    });
});

describe('OOT-144, MM-144: names nothing not found and no place', () => {
    const MIDWAY = {
        oot: save('oot', ['ocarina_fairy', 'ocarina_time', 'slingshot', 'bombs', 'bottle', 'song_lullaby', 'master_sword'], ADULT),
        mm: save('mm', ['ocarina_of_time', 'deku_mask', 'goron_mask', 'heros_bow', 'fire_arrows', 'bombs', 'remains_odolwa', 'song_epona'], MAGIC),
    };
    /* the core draws this page's words as they are, so they are matched against every name and place of the pack */
    const PLACES = {
        oot: /Kokiri|Hyrule|Kakariko|Zora[’']s|Goron City|Death Mountain|Lon Lon|Lost Woods|Gerudo|Jabu|Dodongo|Lake Hylia|Colossus|Temple|Castle|Door of Time/,
        mm: /Clock Town|Termina|Woodfall|Snowhead|Great Bay|Stone Tower|Ikana|Romani|Milk Road|Swamp/i,
    };
    const pageText = (game: Game, s: GameState, level: 'found' | 'left') =>
        linesNaming(drawnText(catalogueOf(game), s, level), /^reference (section )?(gate_|way_on)/);

    it.each(['oot', 'mm'] as const)('%s: on a new file, midway and with everything held', game => {
        const cat = catalogueOf(game);
        for (const s of [save(game, []), MIDWAY[game], holdingEverything(plain(game), SOUTH_CLOCK_TOWN)])
            for (const level of ['found', 'left'] as const) {
                const text = pageText(game, s, level);
                expect(text.length).toBeGreaterThan(5);
                const unfound = cat.items.filter(i => evaluate({ has: i.id }, s) !== 'met').map(i => i.label);
                expect(text.filter(namesMatcher(unfound))).toEqual([]);
                if (!s.inventory?.includes('song_elegy')) expect(linesNaming(text, PLACES[game])).toEqual([]);
            }
    });
    it('names Ikana only once there', () => {
        const there = save('mm', [], { weekEventReg: [0x04, ...new Array<number>(99).fill(0)] });
        expect(linesNaming(pageText('mm', there, 'left'), /Ikana/).length).toBe(1);
    });

    /* the same obstacles stand where the game's things are moved */
    it.each(MOVED_FILES)('$game, $kind: every card is there', file => {
        const s = holdingEverything(file, SOUTH_CLOCK_TOWN);
        const ctx = createEvaluationContext(catalogueOf(file.game), s);
        expect(cards(file.game).filter(e => !belongsNow(e.when, s, ctx))).toEqual([]);
    });
});
