import {
    createEvaluationContext,
    evaluate,
    getMissionReach,
    referenceFound,
    spoilerProblems,
    spoilerView,
    walkthroughReach,
    type Condition,
    type ConditionResult,
    type GameState,
    type SpoilerFacts,
    type SpoilerView,
} from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { NAMED_FROM_THE_START } from '../testing/named-from-the-start.js';
import { drawnText, linesNaming } from '../zelda/drawn-text.js';
import { decodeSohSnapshot } from './decode.js';
import { sohSnapshot } from './fixtures/snapshots.js';
import { OOT_ITEM_IDS, OOT_QUEST_BITS, OOT_SCENE_IDS } from './ids.js';
import pack from './pack.js';

/*
 * OOT-20: what each spoiler level draws of Ocarina of Time's gated things, before and after the
 * moment each gate names, on saves decoded from hand-made snapshots. The views are the sdk's, given
 * the facts the core gives them (docs/specs/spoilers.md in the core). Each row is [level 1, level
 * 2, level 3]: "Only what I've found", "What's left, not what it is", "Everything".
 */

const cat = pack.catalogue;
const LEVELS = ['found', 'left', 'all'] as const;
type Views = readonly [SpoilerView, SpoilerView, SpoilerView];
const HELD_BACK: Views = ['withheld', 'masked', 'shown'];
const DRAWN: Views = ['shown', 'shown', 'shown'];
const views = (facts: SpoilerFacts): SpoilerView[] => LEVELS.map(level => spoilerView(level, facts));

const itemByte = (id: string): number => {
    const hit = Object.entries(OOT_ITEM_IDS).find(([, v]) => v === id);
    if (!hit) throw new Error(`no item ${id}`);
    return Number(hit[0]);
};
const questBit = (id: string): number => {
    const hit = OOT_QUEST_BITS.find(([, v]) => v === id);
    if (!hit) throw new Error(`no quest item ${id}`);
    return hit[0];
};
const sceneOf = (id: string): number => {
    const hit = Object.entries(OOT_SCENE_IDS).find(([, v]) => v === id);
    if (!hit) throw new Error(`no scene ${id}`);
    return Number(hit[0]);
};
/* decode.ts's equipment bits */
const EQUIPMENT = { master_sword: 0x0002, mirror_shield: 0x0040, hover_boots: 0x4000 } as const;

interface SaveOver {
    items?: string[];
    equipment?: Array<keyof typeof EQUIPMENT>;
    quest?: string[];
    adult?: boolean;
    at?: string;
}
function save(o: SaveOver = {}): GameState {
    const base = sohSnapshot();
    const items = (o.items ?? []).map(itemByte);
    return decodeSohSnapshot({
        ...base,
        linkAge: o.adult ? 0 : 1,
        sceneNum: sceneOf(o.at ?? 'kokiri_forest'),
        invItems: [...items, ...base.invItems.slice(items.length)],
        invEquipment: (o.equipment ?? []).reduce((acc, e) => acc | EQUIPMENT[e], 0),
        questItems: (o.quest ?? []).reduce((acc, q) => acc | (1 << questBit(q)), base.questItems) >>> 0,
    });
}

const STONES = ['kokiri_emerald', 'goron_ruby', 'zora_sapphire'];
const fresh = save();
/* everything a child does: three stones and the Ocarina of Time, the sword not yet drawn */
const beforeSkip = save({ items: ['ocarina_time', 'slingshot', 'bombs', 'boomerang'], quest: [...STONES, 'song_time'] });
const afterSkip = save({ equipment: ['master_sword'], quest: [...STONES, 'song_time'], adult: true });

const ctxOf = (s: GameState) => createEvaluationContext(cat, s);
const safeOf = (gate: Condition | undefined, s: GameState): ConditionResult | undefined =>
    gate === undefined ? undefined : evaluate(gate, s, ctxOf(s));

function getChapter(id: string) {
    const c = cat.walkthrough?.chapters.find(x => x.id === id);
    if (!c) throw new Error(`no chapter ${id}`);
    return c;
}
const chapterViews = (id: string, s: GameState) => {
    if (!cat.walkthrough) throw new Error('no walkthrough');
    return views({ found: walkthroughReach(cat.walkthrough, s, ctxOf(s)).chapter(id), safe: safeOf(getChapter(id).revealWhen, s), kind: 'title' });
};
const stepViews = (chapterId: string, stepId: string, s: GameState) => {
    if (!cat.walkthrough) throw new Error('no walkthrough');
    const step = getChapter(chapterId).steps.find(x => x.id === stepId);
    if (!step) throw new Error(`no step ${stepId}`);
    return views({ found: walkthroughReach(cat.walkthrough, s, ctxOf(s)).step(stepId), safe: safeOf(step.revealWhen, s), kind: 'title' });
};
const reachOf = (r: string): ConditionResult => (r === 'reached' ? 'met' : r === 'ahead' ? 'unmet' : 'unknown');
const missionViews = (id: string, s: GameState) => {
    const m = cat.missions.find(x => x.id === id);
    if (!m) throw new Error(`no mission ${id}`);
    return views({ found: reachOf(getMissionReach(m, s, ctxOf(s))), safe: safeOf(m.revealWhen, s), kind: 'title' });
};
const refViews = (sectionId: string, id: string, s: GameState) => {
    const e = cat.reference.find(x => x.id === sectionId)?.entries.find(x => x.id === id);
    if (!e) throw new Error(`no Ref entry ${sectionId}/${id}`);
    return views({ found: referenceFound(e, s, ctxOf(s)), safe: safeOf(e.revealWhen, s), kind: 'title' });
};

describe('OOT-20: the seven-year skip waits for the Master Sword', () => {
    it.each(['forest_temple', 'fire_temple', 'water_temple', 'shadow_temple', 'spirit_temple', 'ganons_castle'])(
        'the %s chapter: held back on a child save with all three stones, drawn once the sword is drawn',
        id => {
            expect(chapterViews(id, beforeSkip)).toEqual(HELD_BACK);
            expect(chapterViews(id, afterSkip)).toEqual(DRAWN);
        },
    );

    it("Ganon's Castle's quest and the Ref pages on ages: held back before, drawn after", () => {
        expect(missionViews('ganons_castle', beforeSkip)).toEqual(HELD_BACK);
        expect(missionViews('ganons_castle', afterSkip)).toEqual(DRAWN);
        for (const [section, id] of [['age_items', 'age_rules'], ['time_travel', 'switching'], ['secrets', 'scarecrow']] as const) {
            expect(refViews(section, id, beforeSkip)).toEqual(HELD_BACK);
            expect(refViews(section, id, afterSkip)).toEqual(DRAWN);
        }
    });

    /* the words that give the second half away, and where they first become true */
    const TWISTS = [/\bSheik\b/, /seven years/i, /Ganon[’']s Castle/, /\bSages?\b/, /\bas (an )?adult\b/i, /\bAdult Link\b/i, /\bAdult Only\b/i];
    it.each(TWISTS.map(w => [String(w), w] as const))(
        'names nothing matching %s on a child save, at levels 1 and 2',
        (_, word) => {
            for (const s of [fresh, beforeSkip])
                for (const level of ['found', 'left'] as const) expect(linesNaming(drawnText(cat, s, level), word)).toEqual([]);
        },
    );

    it('names Sheik and the castle once the sword is drawn, at level 2', () => {
        const lines = drawnText(cat, afterSkip, 'left');
        expect(linesNaming(lines, /\bSheik\b/)).not.toEqual([]);
        expect(linesNaming(lines, /Ganon[’']s Castle/)).not.toEqual([]);
    });

    it('draws it all at level 3, on a fresh save', () =>
        expect(linesNaming(drawnText(cat, fresh, 'all'), /\bSheik\b/)).not.toEqual([]));

    it('says only where in the always-drawn headings', () => {
        expect(cat.missions.find(m => m.id === 'ganons_castle')?.section).toBe('Hyrule Castle');
        expect(getChapter('temple_of_time').title).toBe('The Temple of Time');
    });

    it("never says who gives the Light Arrows in the quest's steps (the Sheik twist)", () => {
        const steps = cat.missions.find(m => m.id === 'ganons_castle')?.steps ?? [];
        expect(steps.map(s => s.label).filter(l => /Zelda|Sheik/.test(l))).toEqual([]);
    });
});

describe("OOT-20: a dungeon's boss waits for the dungeon's item", () => {
    const BOSSES: Array<[string, string, string, GameState]> = [
        ['deku_tree', 'gohma', 'slingshot', save({ items: ['slingshot'] })],
        ['dodongos_cavern', 'king_dodongo', 'bombs', save({ items: ['bombs'] })],
        ['jabu_jabu', 'barinade', 'boomerang', save({ items: ['boomerang'] })],
        ['forest_temple', 'phantom_ganon', 'fairy_bow', save({ items: ['fairy_bow'], equipment: ['master_sword'] })],
        ['fire_temple', 'volvagia', 'megaton_hammer', save({ items: ['megaton_hammer'], equipment: ['master_sword'] })],
        ['water_temple', 'morpha', 'longshot', save({ items: ['longshot'], equipment: ['master_sword'] })],
        ['shadow_temple', 'bongo_bongo', 'hover_boots', save({ equipment: ['master_sword', 'hover_boots'] })],
        ['spirit_temple', 'twinrova', 'mirror_shield', save({ equipment: ['master_sword', 'mirror_shield'] })],
    ];
    const swordOnly = save({ equipment: ['master_sword'] });
    it.each(BOSSES)('%s step %s: held back without the %s, drawn with it', (chapterId, stepId, _item, after) => {
        expect(stepViews(chapterId, stepId, chapterId.endsWith('_temple') ? swordOnly : fresh)).toEqual(HELD_BACK);
        expect(stepViews(chapterId, stepId, after)).toEqual(DRAWN);
    });

    it.each(['Queen Gohma', 'King Dodongo', 'Barinade', 'Phantom Ganon', 'Volvagia', 'Morpha', 'Bongo Bongo', 'Twinrova'])(
        'names %s nowhere on a fresh save at levels 1 and 2',
        boss => {
            for (const level of ['found', 'left'] as const)
                expect(linesNaming(drawnText(cat, fresh, level), new RegExp(`\\b${boss}\\b`))).toEqual([]);
        },
    );
});

describe("OOT-20: a stone's or medallion's row names its boss, so waits for the meeting", () => {
    it.each<[string, string, string, GameState, GameState]>([
        ['stones', 'kokiri_emerald', 'stone_kokiri_emerald', fresh, save({ items: ['slingshot'] })],
        ['stones', 'goron_ruby', 'stone_goron_ruby', fresh, save({ items: ['bombs'] })],
        ['stones', 'zora_sapphire', 'stone_zora_sapphire', fresh, save({ items: ['boomerang'] })],
        ['medallions', 'medallion_light', 'medallion_light', beforeSkip, afterSkip],
        ['medallions', 'medallion_forest', 'medallion_forest', afterSkip, save({ items: ['fairy_bow'], equipment: ['master_sword'] })],
        ['medallions', 'medallion_spirit', 'medallion_spirit', afterSkip, save({ equipment: ['master_sword', 'mirror_shield'] })],
    ])('%s/%s and its quest: held back before, drawn after', (section, refId, missionId, before, after) => {
        expect(refViews(section, refId, before)).toEqual(HELD_BACK);
        expect(missionViews(missionId, before)).toEqual(HELD_BACK);
        expect(refViews(section, refId, after)).toEqual(DRAWN);
        expect(missionViews(missionId, after)).toEqual(DRAWN);
    });
});

describe('OOT-20: the last fight is named only in the collapsing castle', () => {
    const tower = save({ equipment: ['master_sword'], items: ['light_arrows'], adult: true, at: 'ganons_tower' });
    const collapse = save({ equipment: ['master_sword'], items: ['light_arrows'], adult: true, at: 'ganons_castle_collapse' });
    it.each(['escape', 'ganon'])('the %s step', id => {
        expect(stepViews('ganons_castle', id, tower)).toEqual(HELD_BACK);
        expect(stepViews('ganons_castle', id, collapse)).toEqual(DRAWN);
    });
});

/* the sdk's own sweep reads no quest's detail line before 0.14 (its SPOILERS-38), so this does */
describe("OOT-25: a quest's detail line names nothing the pack holds back elsewhere", () => {
    /* a chapter's title may name two places ("The Ice Cavern and the Water Temple") */
    const temples = ['Forest', 'Fire', 'Water', 'Shadow', 'Spirit'].map(t => {
        const chapter = cat.walkthrough?.chapters.find(c => c.title.includes(`${t} Temple`));
        return { name: `${t} Temple`, gate: chapter?.revealWhen };
    });
    const gated = [
        ...temples,
        ...(cat.walkthrough?.chapters ?? []).map(c => ({ name: c.title.replace(/^The /, ''), gate: c.revealWhen })),
        ...cat.reference.flatMap(s => s.entries).map(e => ({ name: e.title, gate: e.revealWhen })),
    ].filter(g => g.gate);
    it('over every gated chapter and Ref entry', () => {
        expect(temples.map(t => t.gate)).not.toContain(undefined);
        expect(gated.map(g => g.name)).toContain("Zelda's Lullaby");
        const told = cat.missions.flatMap(m =>
            gated
                .filter(g => m.detail?.includes(g.name) && m.title !== g.name)
                .filter(g => JSON.stringify(g.gate) !== JSON.stringify(m.revealWhen))
                .map(g => `${m.id} names ${g.name}`),
        );
        expect(told).toEqual([]);
    });
    it.each([
        ['forest', 'Sacred Forest Meadow'],
        ['fire', 'Death Mountain Crater'],
        ['water', 'Lake Hylia'],
        ['shadow', 'Kakariko Graveyard'],
        ['spirit', 'Desert Colossus'],
    ])('the %s medallion says where its temple stands', (id, place) => {
        expect(cat.missions.find(m => m.id === `medallion_${id}`)?.detail).toContain(place);
    });
});

describe('OOT-20: the contract', () => {
    it('lists no always-drawn text giving a gated name away', () =>
        expect(spoilerProblems(cat, { allowedNames: NAMED_FROM_THE_START })).toEqual([]));
});
