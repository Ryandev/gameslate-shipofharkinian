import {
    evaluate,
    findCounterChecklist,
    isPinCollected,
    slotItemIds,
    type CollectibleEntry,
    type GameState,
    type PinRule,
    type ReferenceEntry,
} from '@gameslate/sdk';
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
import { MOVED, NOT_MOVED } from './moved.js';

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

function whereTold({ game }: FileKind, state: GameState): string[] {
    const cat = catalogueOf(game);
    return [
        ...cat.collectibles.flatMap(s => rowsDrawn(cat, s.entries ?? [], state)),
        ...guideDrawn(cat, state),
        ...referenceDrawn(cat, state).flatMap(s => (s.id === PEOPLE ? [] : s.entries)),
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

    /* the spiders are where they were: only what they leave is moved, so their list is true */
    it.each(MOVED_FILES)('$game, $kind: the one list built from the game’s own that a card opens is the spiders’', file => {
        const built = statesOf(file).flatMap(s => listsOpened(file, s).filter(l => l.localSource));
        expect(new Set(built.map(l => l.id))).toEqual(new Set(file.game === 'oot' ? ['gold_skulltulas'] : []));
    });

    it.each(MOVED_FILES)('$game, $kind: what a thing does is still told on Quest', file => {
        const [state] = statesOf(file);
        if (!state) throw new Error('no state');
        const songs = referenceDrawn(catalogueOf(file.game), state).flatMap(s => s.entries.filter(e => e.sequence));
        expect(songs.length).toBeGreaterThan(9);
        expect(songs.filter(e => !e.uses && !e.notes).map(e => e.id)).toEqual([]);
    });
});

describe('OOT-92, MM-92: a plain file, and one not read yet, say all they did', () => {
    const standsIn = (id: string) => /_(moved|anywhere)$/.test(id);
    it.each(PLAIN_FILES)('$game', file => {
        const cat = catalogueOf(file.game);
        const title = inPlay(file, 0x51, { gameMode: 1, hasValidSave: false });
        expect(title.locationId).toBe('file_select');
        const all = cat.reference.flatMap(s => s.entries);
        const listed = cat.collectibles.flatMap(s => s.entries ?? []);
        expect([...all, ...listed].filter(e => standsIn(e.id)).length).toBeGreaterThan(10);
        for (const state of [title, ...statesOf(file)]) {
            expect(guideDrawn(cat, state)).toEqual(cat.itemGuide);
            const drawn = referenceDrawn(cat, state).flatMap(s => s.entries);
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
