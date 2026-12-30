import {
    createEvaluationContext,
    evaluate,
    findCounterChecklist,
    getActiveChips,
    getMissionProgress,
    getMissionStatus,
    belongsNow,
    layoutSlotViews,
    referenceNow,
    isPinCollected,
    slotItemIds,
    type Catalogue,
    type CollectibleEntry,
    type Condition,
    type GameState,
    type PinRule,
    type ReferenceEntry,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import {
    catalogueOf,
    guideDrawn,
    holdingEverything,
    inPlay,
    MOVED_FILES,
    packOf,
    PLAIN_FILES,
    referenceDrawn,
    rowsDrawn,
    type FileKind,
} from '../testing/file-kinds.js';
import { MASTER_QUEST_DUNGEONS } from '../ship-of-harkinian/catalogue/master-quest.js';
import { offeredPages, sectionsOn } from './drawn-text.js';
import { MOVED, NOT_MOVED } from './moved.js';
import { wordsOf } from './side-row-checks.js';
import { WAY_ON_SECTION_ID } from './way-on.js';

/* A file whose things aren't where the game put them, in both games (moved.ts). */

/* a scene no rule is about */
const SOMEWHERE = 0x55;

describe('OOT-90, MM-90: which files are laid out as the game made them', () => {
    const MASTER_QUEST: FileKind = { game: 'oot', kind: 'Master Quest', id: 1 };
    it.each([...PLAIN_FILES, MASTER_QUEST])('$game, $kind is', file => {
        expect([MOVED, NOT_MOVED].map(c => evaluate(c, inPlay(file, SOMEWHERE)))).toEqual(['unmet', 'met']);
    });
    /* a Boss Rush too, which starts with every boss's flag set: what goes by one asks NOT_MOVED first */
    it.each(MOVED_FILES)('$game, $kind is not', file => {
        expect([MOVED, NOT_MOVED].map(c => evaluate(c, inPlay(file, SOMEWHERE)))).toEqual(['met', 'unmet']);
    });
});

const ticking = (game: FileKind['game']): PinRule[] => catalogueOf(game).pinRules.filter(r => r.collectedBy);

/* a pin the rule is about, with a flag of its own (`taken` or not), on the rule's own map */
function ticked(rule: PinRule, file: FileKind, taken: boolean): boolean {
    const state = holdingEverything(file, SOMEWHERE);
    const { at, ids, label, labelContains, kind } = rule.match;
    const pin = {
        id: ids?.[0] ?? 'pin',
        label: label ?? labelContains ?? 'Pin',
        kind: kind ?? 'poi',
        collectedBy: { bit: { set: 'own', index: 0, mask: 1 } },
    };
    return isPinCollected(pin, [rule], {
        ...state,
        locationId: at ?? state.locationId,
        flagSets: { ...state.flagSets, own: [taken ? 1 : 0] },
    });
}

describe('OOT-91, MM-91: what ticks a pin where things are moved', () => {
    it.each(MOVED_FILES)('$game, $kind: with everything held and every count full, its own flag alone', file => {
        const rules = ticking(file.game);
        expect(rules.length).toBeGreaterThan(5);
        expect(rules.filter(r => ticked(r, file, false)).map(r => r.id)).toEqual([]);
        expect(rules.filter(r => !ticked(r, file, true)).map(r => r.id)).toEqual([]);
    });

    it.each(PLAIN_FILES)('$game, $kind: what is held still says so', file => {
        expect(ticking(file.game).filter(r => !ticked(r, file, false)).map(r => r.id)).toEqual([]);
    });
});

describe('MM-91: a full count says nothing of the place it is counted in', () => {
    const { counters, collectibles, inventoryLayouts } = catalogueOf('mm');
    const [PLAIN, RANDOMIZER] = [0, 1];
    const cardsAt = (scene: number, id: number, more: object) => {
        const read = inPlay({ game: 'mm', id }, scene, more).counters ?? {};
        return inventoryLayouts
            .flatMap(l => (l.kind === 'counters' ? l.counters : []))
            .flatMap(c => counters.filter(x => x.id === c && c in read && /Fairies|Skulltula/.test(x.label)))
            .map(c => [c.label, read[c.id], c.opens?.checklist ?? collectibles.find(s => s.counter === c.id)?.id]);
    };
    it.each([
        ['Stray Fairies', 0x1b, { strayFairies: 15 }, 15, 'stray_fairies_woodfall'],
        ['Gold Skulltula', 0x27, { skullTokenCount: 30 << 16 }, 30, 'gold_skulltulas'],
    ])('%s: the card says how many, and opens no list', (label, scene, more, count, list) => {
        expect(cardsAt(scene, RANDOMIZER, more)).toEqual([[expect.stringContaining(label), count, undefined]]);
        expect(cardsAt(scene, PLAIN, more)).toEqual([[expect.stringContaining(label), count, list]]);
    });
});

/* outdoors, two dungeons and, in Majora's Mask, both Spider Houses, with nothing and with everything */
const SCENES = { oot: [0x51, 3, 5, 0x0c], mm: [0x6f, 0x1b, 0x16, 0x27, 0x28] };
const statesOf = (file: FileKind): GameState[] =>
    SCENES[file.game].flatMap(scene => [inPlay(file, scene), holdingEverything(file, scene)]);

/* the one thing a list says of where, on a file whose things are moved */
const ANYWHERE = /^This kind of file doesn’t keep things where the game put them\.$/;
/* a Where line, Show on map, or what getting it takes and gives */
const FACTS = ['where', 'pinId', 'locationId', 'needs', 'needItems', 'needsText', 'reward'];
const tellsWhere = (e: CollectibleEntry | ReferenceEntry): boolean =>
    Object.entries(e).some(
        ([key, value]) => FACTS.includes(key) && value !== undefined && !(typeof value === 'string' && ANYWHERE.test(value)),
    );
/* where somebody lives, which no file moves */
const PEOPLE = 'people';
/* what an obstacle takes is no thing's place, and no file moves it (OOT-144, MM-144): only its needs are let by */
const asPlaced = (sectionId: string, { needs, needsText, ...e }: ReferenceEntry): ReferenceEntry =>
    sectionId === WAY_ON_SECTION_ID ? e : { ...e, ...(needs ? { needs } : {}), ...(needsText ? { needsText } : {}) };

function whereTold({ game }: FileKind, state: GameState): string[] {
    const cat = catalogueOf(game);
    return [
        ...cat.collectibles.flatMap(s => rowsDrawn(cat, s.entries ?? [], state)),
        ...guideDrawn(cat, state),
        ...referenceDrawn(cat, state).flatMap(s => (s.id === PEOPLE ? [] : s.entries.map(e => asPlaced(s.id, e)))),
    ]
        .filter(tellsWhere)
        .map(e => e.id);
}

/* the lists the cards on Items open */
const listsOpened = ({ game }: FileKind, state: GameState) => {
    const cat = catalogueOf(game);
    return cat.inventoryLayouts
        .flatMap(l => (l.kind === 'counters' ? l.counters : []))
        .filter(id => state.counters?.[id] !== undefined)
        .flatMap(id => findCounterChecklist(cat, id) ?? []);
};

/* what a tapped slot says besides its guide entry (the item's `source`) */
const slotSources = ({ game }: FileKind): string[] => {
    const { inventoryLayouts, items } = catalogueOf(game);
    const slots = inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? l.slots.flatMap(slotItemIds) : []));
    return items.filter(i => i.source !== undefined && slots.includes(i.id)).map(i => i.id);
};

describe('OOT-92, MM-92: no list or guide entry gives a Where or a Show on map', () => {
    it.each(MOVED_FILES)('$game, $kind', file => {
        for (const state of statesOf(file)) expect([...new Set(whereTold(file, state))]).toEqual([]);
        expect(slotSources(file)).toEqual([]);
    });

    it.each(MOVED_FILES)('$game, $kind: no mission on the page says where a moved thing is', file => {
        for (const state of statesOf(file)) {
            const rows = catalogueOf(file.game).missions.filter(m => belongsNow(m.when, state, createEvaluationContext(catalogueOf(file.game), state)));
            expect(rows.filter(m => /Laundry Pool|East Clock Town/.test(wordsOf(m))).map(m => m.id)).toEqual([]);
            if (file.game === 'mm') expect(rows.map(m => m.title)).toContain('Clock Town’s fountain');
        }
    });

    /* the spiders are where they were: only what they leave is moved, so their list is true */
    it.each(MOVED_FILES)('$game, $kind: the one list built from the game’s own that a card opens is the spiders’', file => {
        const built = statesOf(file).flatMap(s => listsOpened(file, s).filter(l => l.localSource));
        expect(new Set(built.map(l => l.id))).toEqual(new Set(file.game === 'oot' ? ['gold_skulltulas'] : []));
    });

    it.each(MOVED_FILES)('$game, $kind: Ref keeps what says nothing of getting a thing', file => {
        const [state] = statesOf(file);
        if (!state) throw new Error('no state');
        const cat = catalogueOf(file.game);
        const kept = referenceDrawn(cat, state).flatMap(s => s.entries.map(e => e.id));
        const placeless = cat.reference.flatMap(s => s.entries).filter(e => !tellsWhere(e)).map(e => e.id);
        expect(placeless.length).toBeGreaterThan(9);
        expect(kept).toEqual(expect.arrayContaining(placeless));
    });
});

const isFound = (id: string) => id.startsWith('found_');

describe('OOT-92, MM-92: a plain file, and one not read yet, say all they did', () => {
    const standsIn = (id: string) => /_anywhere$/.test(id);
    it.each(PLAIN_FILES)('$game', file => {
        const cat = catalogueOf(file.game);
        const title = inPlay(file, 0x51, { gameMode: 1, hasValidSave: false });
        expect(title.locationId).toBe('file_select');
        /* what is found only is there by what is held, not by the kind of file (OOT-141) */
        const always = (es: readonly ReferenceEntry[]) => es.filter(e => !isFound(e.id));
        const all = always(cat.reference.flatMap(s => s.entries));
        const listed = cat.collectibles.flatMap(s => s.entries ?? []);
        expect([...all, ...listed].filter(e => standsIn(e.id)).length).toBeGreaterThan(10);
        for (const state of [title, ...statesOf(file)]) {
            expect(guideDrawn(cat, state)).toEqual(cat.itemGuide);
            const drawn = always(referenceDrawn(cat, state).flatMap(s => s.entries));
            expect(drawn.map(e => e.id)).toEqual(all.map(e => e.id).filter(id => !standsIn(id)));
            const rows = cat.collectibles.flatMap(s => rowsDrawn(cat, s.entries ?? [], state));
            expect(rows.map(r => r.id).filter(standsIn)).toEqual([]);
            expect(rows.length).toBeGreaterThan(20);
        }
    });
});

describe('MM-93: the Bombers’ Notebook', () => {
    const notebook = (id: number) => packOf('mm').ui?.timelines?.(inPlay({ game: 'mm', id }, 0x6f, { day: 1 }))?.map(t => t.id);
    it('is left out where nobody gives what they gave, and there in the plain game', () => {
        const [PLAIN, RANDOMIZER] = [0, 1];
        expect([PLAIN, RANDOMIZER].map(notebook)).toEqual([['bombers_notebook'], []]);
    });
});

describe('OOT-91, MM-91: what ticks a side quest where things are moved', () => {
    const ticked = (game: 'oot' | 'mm', s: GameState) => {
        const cat = catalogueOf(game);
        const ctx = createEvaluationContext(cat, s);
        return cat.missions.filter(m => m.group === 'side' && getMissionStatus(m, s, ctx) === 'done').map(m => m.id);
    };
    const stepsDone = (s: GameState) =>
        catalogueOf('oot').missions.filter(m => m.group === 'side').flatMap(m => (m.steps ?? []).filter(x => evaluate(x.done, s) === 'met').map(x => x.id));
    const [PLAIN, RANDOMIZER] = [0, 1];
    const OOT_RANDOMIZER = 2;
    const FIELD = 0x51;
    const everyItem = (game: 'oot' | 'mm', s: GameState): GameState => ({ ...s, inventory: catalogueOf(game).items.map(i => i.id) });

    it('Ocarina: with everything held and no place done, only what the game keeps no record of', () => {
        const all = (id: number) => everyItem('oot', inPlay({ game: 'oot', id }, FIELD));
        const NO_RECORD = ['biggoron_trade', 'fire_arrows_quest', 'diving_scale', 'spell_dins_fire', 'spell_farores_wind', 'spell_nayrus_love'];
        expect(ticked('oot', all(OOT_RANDOMIZER))).toEqual(NO_RECORD);
        expect(ticked('oot', all(PLAIN))).toEqual(expect.arrayContaining([...NO_RECORD, 'mask_shop', 'gerudo_training', 'song_sun_quest', 'song_storms_quest']));
        expect(stepsDone(all(OOT_RANDOMIZER)).filter(s => /mask|hood|carpenters|gtg|silver/.test(s))).toEqual([]);
    });

    /* the flags and the chest as the game numbers them, transcribed apart from missions.ts */
    it('Ocarina: by the place’s own record, with nothing held', () => {
        const eventChkInf = new Array<number>(14).fill(0);
        eventChkInf[3] = 1 << 8;
        eventChkInf[5] = (1 << 10) | (1 << 11);
        eventChkInf[8] = 0xf000;
        eventChkInf[9] = 0xf;
        const sceneChest = new Array<number>(101).fill(0);
        sceneChest[0x0b] = 1 << 0x0c;
        const s = inPlay({ game: 'oot', id: OOT_RANDOMIZER }, FIELD, { eventChkInf, sceneChest });
        expect(ticked('oot', s)).toEqual(['mask_shop', 'gerudo_training', 'song_sun_quest', 'song_storms_quest']);
        expect(stepsDone(s)).toEqual(expect.arrayContaining(['rescue_carpenters', 'clear_gtg', 'silver_scale_step']));
        const three = inPlay({ game: 'oot', id: OOT_RANDOMIZER }, FIELD, { eventChkInf: eventChkInf.map((w, i) => (i === 9 ? 0x7 : w)) });
        expect(stepsDone(three)).not.toContain('rescue_carpenters');
    });

    it('OOT-93: the House of Skulltula pays by the tokens held, the card counts the spiders', () => {
        const FIFTY_SPIDERS = [0xffffffff, 0x3ffff, 0, 0, 0, 0];
        const s = inPlay({ game: 'oot', id: OOT_RANDOMIZER }, FIELD, { gsTokens: 3, gsFlags: FIFTY_SPIDERS });
        expect(s.counters).toMatchObject({ skulltulas: 50, skulltulaTokens: 3 });
        expect(ticked('oot', s)).toEqual([]);
        const fifty = catalogueOf('oot').missions.find(m => m.id === 'skulltula_house_50');
        expect(fifty && getMissionProgress(fifty, s)).toEqual({ current: 3, target: 50 });
        const paid = inPlay({ game: 'oot', id: OOT_RANDOMIZER }, FIELD, { gsTokens: 20 });
        expect(ticked('oot', paid)).toEqual(['skulltula_house_10', 'skulltula_house_20']);
    });

    it('Majora’s: a Spider House by its count and not by its prize', () => {
        const houses = (id: number, more: object = {}) =>
            ticked('mm', everyItem('mm', inPlay({ game: 'mm', id }, 0x6f, { invUpgrades: 2 << 12, ...more }))).filter(m => m.startsWith('spider_'));
        expect(houses(PLAIN)).toEqual(['spider_swamp', 'spider_ocean']);
        expect(houses(RANDOMIZER)).toEqual([]);
        expect(houses(RANDOMIZER, { skullTokenCount: 30 << 16 })).toEqual(['spider_swamp']);
        expect(houses(RANDOMIZER, { skullTokenCount: 30 })).toEqual(['spider_ocean']);
    });

    it('MM-93: the chat’s chip of the day’s events goes with the Notebook', () => {
        const chips = (id: number) => {
            const s = inPlay({ game: 'mm', id }, 0x6f, { day: 1 });
            const cat = catalogueOf('mm');
            return getActiveChips(cat, s, { location: 'here', difficulty: 'Day 1' }, createEvaluationContext(cat, s)).map(c => c.id);
        };
        expect(chips(PLAIN)).toContain('schedule');
        expect(chips(RANDOMIZER)).toEqual(['where_next']);
    });
});

describe('OOT-94: the item sheets on a Master Quest file', () => {
    const cat = catalogueOf('oot');
    const [PLAIN, MASTER_QUEST] = [0, 1];
    const placed = (id: number) =>
        guideDrawn(cat, inPlay({ game: 'oot', id }, 0x51)).flatMap(e => (e.locationId === undefined ? [] : [[e.id, e.locationId]]));
    it('leave out what lies in a dungeon Master Quest lays out anew, and keep the rest', () => {
        const isMoved = ([, at]: string[]) => MASTER_QUEST_DUNGEONS.some(d => d === at);
        const plain = placed(PLAIN);
        expect(plain.filter(isMoved).map(([id]) => id)).toEqual(expect.arrayContaining(['slingshot', 'longshot', 'iron_boots']));
        expect(placed(MASTER_QUEST)).toEqual(plain.filter(p => !isMoved(p)));
        expect(placed(MASTER_QUEST).map(([id]) => id)).toEqual(expect.arrayContaining(['hookshot', 'mirror_shield']));
    });
});

describe('OOT-93: the Gold Skulltulas card', () => {
    const card = (id: number, more: object) => inPlay({ game: 'oot', id }, 0x51, more).counters?.['skulltulas'];
    const [PLAIN, RANDOMIZER] = [0, 2];
    const three = { gsTokens: 40, gsFlags: [0x00000005, 0, 0x80000000, 0, 0, 0] };
    it('counts the tokens in the plain game, and the spiders beaten where a token comes from anywhere', () => {
        expect([PLAIN, RANDOMIZER].map(id => card(id, three))).toEqual([40, 3]);
    });
    it('is left out where the spiders’ flags aren’t read, never the tokens', () => {
        expect(card(RANDOMIZER, { gsTokens: 40, gsFlags: undefined })).toBeUndefined();
    });
});

/*
 * What each page draws, as "section | row", from a state or from none. Ref alone is drawn with no state read
 * (the core's `referenceNow`); Items, Missions and a list's sheet draw no row until there is one.
 */
function drawnRows(cat: Catalogue, state: GameState | null): string[] {
    const ctx = state ? createEvaluationContext(cat, state) : {};
    const now = <T extends { when?: Condition | undefined }>(rows: readonly T[]) => rows.filter(r => belongsNow(r.when, state, ctx));
    const onPages = sectionsOn(offeredPages(cat, state, 'left'));
    const ref = referenceNow(cat.reference, state, ctx).filter(s => onPages.has(s.id)).flatMap(s => s.entries.map(e => `Ref ${s.id} | ${e.title}`));
    if (!state) return ref;
    return [
        ...ref,
        ...now(cat.itemGuide ?? []).map(e => `item sheet | ${e.title}`),
        ...now(cat.missions).map(m => `Missions ${m.section ?? m.group} | ${m.title}`),
        ...cat.inventoryLayouts.flatMap(l => {
            if (l.kind === 'slotGrid') return layoutSlotViews(l, state, ctx).map(v => `Items ${l.id} | ${v.id}`);
            if (l.kind === 'counters') return l.counters.filter(id => state.counters?.[id] !== undefined).map(id => `Items ${l.id} | ${id}`);
            return [];
        }),
        /* two rows of one name in two places are two things: a list heads each place */
        ...cat.collectibles.flatMap(s => now(s.entries ?? []).map(e => `list ${s.id} | ${e.locationId ?? ''} ${e.where ?? ''} | ${e.name}`)),
    ];
}
/* the lists whose every row's name is its own: a size, a heart, a bottle, whoever gives it */
const twice = (rows: readonly string[]) => rows.filter((r, i) => rows.indexOf(r) !== i);
const sizesTwice = (cat: Catalogue, state: GameState) =>
    cat.collectibles
        .filter(s => (s.entries ?? []).some(e => e.id.endsWith('_anywhere')))
        .flatMap(s => twice(rowsDrawn(cat, s.entries ?? [], state).map(e => `${s.id} | ${e.name}`)));

describe('OOT-128, MM-130: nothing is drawn twice, whether or not the save says its things are moved', () => {
    const without = (state: GameState): GameState => {
        const { things_moved: _, ...flags } = state.flags;
        return { ...state, flags };
    };
    describe.each(PLAIN_FILES)('$game', file => {
        const cat = catalogueOf(file.game);
        const title = inPlay(file, 0x51, { gameMode: 1, hasValidSave: false });
        const moved = MOVED_FILES.filter(f => f.game === file.game).flatMap(statesOf);
        const played = statesOf(file);

        it('with no state read, the flag not read, false or true, and on the title screen', () => {
            expect(played.map(s => s.flags['things_moved'])).toEqual(played.map(() => false));
            expect(moved.map(s => s.flags['things_moved'])).toEqual(moved.map(() => true));
            for (const state of [null, title, without(title), ...played, ...played.map(without), ...played.map(s => ({ ...s, flags: {} })), ...moved]) {
                expect(twice(drawnRows(cat, state))).toEqual([]);
                if (state) expect(sizesTwice(cat, state)).toEqual([]);
            }
        });

        it('a flag not read draws the plain game’s rows, and so does no state in Ref', () => {
            for (const state of played) {
                expect(drawnRows(cat, without(state))).toEqual(drawnRows(cat, state));
                /* with no save there is no page that waits for one (OOT-140, OOT-141) */
                expect(drawnRows(cat, null)).toEqual(drawnRows(cat, state).filter(r => /^Ref (?!found_|ages |songs |quest_status )/.test(r)));
            }
            expect(drawnRows(cat, null).length).toBeGreaterThan(30);
        });
    });
});
