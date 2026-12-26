import {
    createEvaluationContext,
    evaluate,
    getMissionReach,
    namesMatcher,
    referenceFound,
    spoilerProblems,
    spoilerView,
    unseenNames,
    walkthroughReach,
    type Condition,
    type ConditionResult,
    type GameState,
    type SpoilerFacts,
    type SpoilerLevel,
    type SpoilerView,
} from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { alwaysDrawn } from '../testing/always-drawn.js';
import { NAMED_IN_OOT } from '../testing/named-from-the-start.js';
import { drawnText, linesNaming } from '../zelda/drawn-text.js';
import { OOT_OBJECTIVE_ITEMS } from '../zelda/tools/data/objective-items.js';
import { OOT_SCENES } from '../zelda/tools/data/oot-scenes.js';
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
    events?: number[];
    tokens?: number;
    at?: string;
}
function save(o: SaveOver = {}): GameState {
    const base = sohSnapshot();
    const items = (o.items ?? []).map(itemByte);
    return decodeSohSnapshot({
        ...base,
        linkAge: o.adult ? 0 : 1,
        gsTokens: o.tokens ?? 0,
        roomsEntered: new Array<number>(101).fill(0),
        eventChkInf: (o.events ?? []).reduce((words, e) => words.map((w, i) => (i === e >> 4 ? w | (1 << (e & 15)) : w)), new Array<number>(14).fill(0)),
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

/* grown, and been in one room of one dungeon */
const beenIn = (scene: number, room: number): GameState => {
    const roomsEntered = new Array<number>(101).fill(0);
    roomsEntered[scene] = 1 << room;
    return decodeSohSnapshot({ ...sohSnapshot(), linkAge: 0, sceneNum: sceneOf('kokiri_forest'), invEquipment: EQUIPMENT.master_sword, roomsEntered });
};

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
    it('the first temple’s chapter: held back on a child save with all three stones, drawn once the sword is drawn', () => {
        expect(chapterViews('forest_temple', beforeSkip)).toEqual(HELD_BACK);
        expect(chapterViews('forest_temple', afterSkip)).toEqual(DRAWN);
    });

    /* the game's own scene numbers, transcribed apart from the walkthrough */
    it.each([
        ['fire_temple', [4]],
        ['water_temple', [5, 9]],
        ['shadow_temple', [7, 8]],
        ['spirit_temple', [6]],
    ])('OOT-96: the %s chapter waits past the sword for the first room of its own dungeon', (id, scenes) => {
        expect(chapterViews(id, afterSkip)).toEqual(HELD_BACK);
        for (const scene of [4, 5, 6, 7, 8, 9])
            for (const room of [0, 26])
                expect(chapterViews(id, beenIn(scene, room)), `scene ${scene}`).toEqual(scenes.includes(scene) ? DRAWN : HELD_BACK);
    });

    const MEDALLIONS = ['light', 'forest', 'fire', 'water', 'shadow', 'spirit'].map(m => `medallion_${m}`);
    const sages = (n: number) => save({ equipment: ['master_sword'], quest: MEDALLIONS.slice(0, n), adult: true });
    it("OOT-96: Ganon's Castle, chapter and quest, waits for all six medallions", () => {
        for (const views of [chapterViews, missionViews]) {
            expect(views('ganons_castle', beforeSkip)).toEqual(HELD_BACK);
            expect(views('ganons_castle', sages(5))).toEqual(HELD_BACK);
            expect(views('ganons_castle', sages(6))).toEqual(DRAWN);
        }
    });

    it('the Ref pages on ages: held back before, drawn after', () => {
        for (const [section, id] of [['ages', 'age_rules'], ['ages', 'switching'], ['secrets', 'scarecrow']] as const) {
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

    it('names Sheik once a song of theirs is learned and the castle once the Sages are awake, at level 2', () => {
        const taught = save({ equipment: ['master_sword'], quest: ['song_minuet'], adult: true });
        expect(linesNaming(drawnText(cat, taught, 'left'), /\bSheik\b/)).not.toEqual([]);
        expect(linesNaming(drawnText(cat, sages(6), 'left'), /Ganon[’']s Castle/)).not.toEqual([]);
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
        ['quest_status', 'kokiri_emerald', 'stone_kokiri_emerald', fresh, save({ items: ['slingshot'] })],
        ['quest_status', 'goron_ruby', 'stone_goron_ruby', fresh, save({ items: ['bombs'] })],
        ['quest_status', 'zora_sapphire', 'stone_zora_sapphire', fresh, save({ items: ['boomerang'] })],
        ['quest_status', 'medallion_light', 'medallion_light', beforeSkip, afterSkip],
        ['quest_status', 'medallion_forest', 'medallion_forest', afterSkip, save({ items: ['fairy_bow'], equipment: ['master_sword'] })],
        ['quest_status', 'medallion_spirit', 'medallion_spirit', afterSkip, save({ equipment: ['master_sword', 'mirror_shield'] })],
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

describe('OOT-99: what Mido asks for is named from the start', () => {
    it.each(['left', 'all'] as const)('both steps before him, on a new game, at level %s', level => {
        const steps = linesNaming(drawnText(cat, fresh, level), /^step (kokiri_sword|deku_shield|show_mido): (Find|Buy|Show)/);
        expect(steps).toEqual([
            'step kokiri_sword: Find the Kokiri Sword',
            'step deku_shield: Buy the Deku Shield',
            'step show_mido: Show Mido you’re ready',
        ]);
    });
});

describe('OOT-95: a side quest is named once Link could first hear of it', () => {
    /* the flags as the game numbers them, transcribed apart from decode.ts */
    const [MET_MALON, ZELDAS_LETTER] = [0x10, 0x40];
    const midway = save({ events: [MET_MALON, ZELDAS_LETTER], items: ['ocarina_fairy'], quest: ['kokiri_emerald'], tokens: 3 });
    const fireTemple = save({ events: [MET_MALON, ZELDAS_LETTER], equipment: ['master_sword'], quest: [...STONES, 'song_storms'], tokens: 29, adult: true, at: 'fire_temple' });
    const NAMED_LATER = ['skulltula_house_10', 'skulltula_house_100', 'mask_shop', 'epona', 'biggoron_trade'];
    const named = (s: GameState) => NAMED_LATER.filter(id => missionViews(id, s)[1] === 'shown');

    it('none of them in a new game, the child’s by the time of the castle, the trade once grown', () => {
        expect(named(fresh)).toEqual([]);
        expect(named(midway)).toEqual(['skulltula_house_10', 'skulltula_house_100', 'mask_shop', 'epona']);
        expect(named(fireTemple)).toEqual(NAMED_LATER);
    });

    it('each by its own moment, and none is taken for reached before it', () => {
        expect(named(save({ tokens: 1 }))).toEqual(['skulltula_house_10', 'skulltula_house_100']);
        expect(named(save({ events: [ZELDAS_LETTER] }))).toEqual(['mask_shop']);
        expect(named(save({ events: [MET_MALON] }))).toEqual(['epona']);
        const reach = (id: string) => {
            const m = cat.missions.find(x => x.id === id);
            if (!m) throw new Error(`no mission ${id}`);
            return getMissionReach(m, fresh, ctxOf(fresh));
        };
        expect(NAMED_LATER.map(reach)).toEqual(NAMED_LATER.map(() => 'ahead'));
    });

    it('nor is the heading over them, which would name them just as well', () => {
        const HEADINGS = ['House of Skulltula', 'Biggoron Trade Sequence', 'Happy Mask Shop', 'Great Fairy Spells'];
        const drawn = (s: GameState) => HEADINGS.filter(h => drawnText(cat, s, 'left').includes(`section: ${h}`));
        expect(drawn(fresh)).toEqual([]);
        expect(drawn(save({ tokens: 1 }))).toEqual(['House of Skulltula']);
        expect(drawn(save({ events: [ZELDAS_LETTER] }))).toEqual(['Happy Mask Shop']);
        expect(drawn(afterSkip)).toEqual(['Biggoron Trade Sequence']);
        expect(drawn(save({ items: ['dins_fire'] }))).toEqual(['Great Fairy Spells']);
        expect(drawn({ ...fresh, flags: { ...fresh.flags, magic_acquired: true } })).toEqual(['Great Fairy Spells']);
    });

    it('says no buyer, no race and no Ingo in a new game', () => {
        for (const level of ['found', 'left'] as const)
            expect(linesNaming(drawnText(cat, fresh, level), /Ingo|Skull Kid|Graveyard boy|Running man|two races/)).toEqual([]);
        expect(linesNaming(drawnText(cat, midway, 'left'), /Ingo/)).toEqual([]);
    });

    /* one step of the Shadow Temple's chapter done, the Song of Storms: it is named, its neighbours not */
    it('OOT-96: the Fire Temple save names a chapter ahead only where something in it is done', () => {
        const adult = ['forest_temple', 'fire_temple', 'water_temple', 'shadow_temple', 'spirit_temple', 'ganons_castle'];
        const chapters = (s: GameState) => adult.filter(id => chapterViews(id, s)[1] === 'shown');
        expect(chapters(fireTemple)).toEqual(['forest_temple', 'shadow_temple']);
        expect(chapters(midway)).toEqual([]);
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
        expect(spoilerProblems(alwaysDrawn(cat), { allowedNames: NAMED_IN_OOT })).toEqual([]));
});

describe('OOT-147: the chat offers a dungeon’s reward no sooner than Missions names it', () => {
    /* what the app asks of the words it would draw, a question's or a quest's title */
    const namesHeldBack = (s: GameState, level: SpoilerLevel) =>
        namesMatcher(unseenNames({ catalogue: cat, state: s, ctx: ctxOf(s), level, isRevealed: () => false, unvisitedAreas: [] }));
    const asked = OOT_SCENES.flatMap(scene =>
        (scene.objectives ?? []).flatMap(o => {
            const reward = OOT_OBJECTIVE_ITEMS[o.id];
            return reward && !scene.id.endsWith('_boss') ? [{ place: scene.id, label: o.label, reward }] : [];
        }),
    );
    const questOf = (reward: string) => {
        const m = cat.missions.find(x => 'has' in x.done && x.done.has === reward);
        if (!m) throw new Error(`no quest for ${reward}`);
        return m;
    };

    it('covers every stone and dungeon medallion', () => {
        expect(new Set(asked.map(a => a.reward))).toEqual(new Set(Object.values(OOT_OBJECTIVE_ITEMS)));
    });

    it.each(asked)('$place: “$label”', ({ label, reward }) => {
        const quest = questOf(reward);
        const gate = quest.revealWhen;
        if (!gate || !('has' in gate)) throw new Error(`${quest.id} waits for no item`);
        const holding = (...ids: string[]): GameState => ({ ...afterSkip, inventory: ['master_sword', ...ids] });
        const unmet = { ...fresh, inventory: [] };
        for (const s of [unmet, holding(), holding(gate.has), holding(gate.has, reward)]) {
            /* as Missions draws the quest's row, its title looked through for names too */
            const facts: SpoilerFacts = {
                found: reachOf(getMissionReach(quest, s, ctxOf(s))),
                safe: safeOf(gate, s),
                kind: 'title',
                namesUnseen: namesHeldBack(s, 'left')(quest.title),
            };
            expect(namesHeldBack(s, 'left')(label)).toBe(spoilerView('left', facts) !== 'shown');
        }
        expect([unmet, holding(gate.has, reward)].map(s => namesHeldBack(s, 'left')(label))).toEqual([true, false]);
        expect(namesHeldBack(unmet, 'all')(label)).toBe(false);
    });

    it('and names no Sage, nor a boss but in its lair', () => {
        const bosses = OOT_SCENES.filter(s => s.id.endsWith('_boss')).map(s => s.name.replace(/'s Lair.*$/, ''));
        expect(bosses).toContain('Volvagia');
        expect(asked.filter(a => /\bSage\b/.test(a.label) || namesMatcher(bosses)(a.label))).toEqual([]);
    });
});
