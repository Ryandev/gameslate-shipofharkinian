import {
    createEvaluationContext,
    evaluate,
    getMissionReach,
    isMissionAvailable,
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
    type SpoilerView,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { alwaysDrawn } from '../testing/always-drawn.js';
import { NAMED_FROM_THE_START } from '../testing/named-from-the-start.js';
import { drawnText, linesNaming } from '../zelda/drawn-text.js';
import { MM_SCENES } from '../zelda/tools/data/mm-scenes.js';
import { MM_OBJECTIVE_ITEMS } from '../zelda/tools/data/objective-items.js';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { STAGES, stateOf } from './fixtures/story.js';
import { MM_QUEST_BITS } from './ids.js';
import pack from './pack.js';
import { getChapterReveal } from './walkthrough.js';

/*
 * MM-18: what each spoiler level draws of Majora's Mask's gated things, before and after the
 * moment each gate names, on saves decoded from hand-made snapshots. Each row is [level 1, level
 * 2, level 3], as the Ocarina of Time pack's spoilers.test.ts.
 */

const cat = pack.catalogue;
const LEVELS = ['found', 'left', 'all'] as const;
type Views = readonly [SpoilerView, SpoilerView, SpoilerView];
const HELD_BACK: Views = ['withheld', 'masked', 'shown'];
const DRAWN: Views = ['shown', 'shown', 'shown'];
const views = (facts: SpoilerFacts): SpoilerView[] => LEVELS.map(level => spoilerView(level, facts));

const questBit = (id: string): number => {
    const hit = MM_QUEST_BITS.find(([, v]) => v === id);
    if (!hit) throw new Error(`no quest item ${id}`);
    return hit[0];
};
const save = (quest: string[] = []): GameState =>
    decodeTwoShipSnapshot({
        ...mmSnapshot(),
        isFirstCycle: 0,
        questItems: quest.reduce((acc, q) => acc | (1 << questBit(q)), 0) >>> 0,
    });

const fresh = save();
const songOfTime = save(['song_time']);
const odolwaBeaten = save(['song_time', 'remains_odolwa']);
const allRemains = save(['song_time', 'remains_odolwa', 'remains_goht', 'remains_gyorg', 'remains_twinmold']);

const ctxOf = (s: GameState) => createEvaluationContext(cat, s);
const safeOf = (gate: Condition | undefined, s: GameState): ConditionResult | undefined =>
    gate === undefined ? undefined : evaluate(gate, s, ctxOf(s));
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

describe('MM-18: the Giants and the bosses wait for the first temple', () => {
    it("the Clock Tower's last quest: held back before a Giant is freed, its title drawn after", () => {
        expect(missionViews('moon', songOfTime)).toEqual(HELD_BACK);
        expect(missionViews('moon', odolwaBeaten)).toEqual(DRAWN);
    });

    it('names no Giant and no boss on a save past the first cycle, at levels 1 and 2', () => {
        for (const level of ['found', 'left'] as const) {
            const lines = drawnText(cat, songOfTime, level);
            expect(linesNaming(lines, /\bGiants?\b(?!['’]s)/)).toEqual([]);
            expect(linesNaming(lines, /\b(Odolwa|Goht|Gyorg|Twinmold|Majora['’]s (Wrath|Incarnation))\b/)).toEqual([]);
        }
    });

    /* the quest itself opens with all four remains (availableWhen) */
    it('names the Giants once all four are freed, at level 2, and everything at level 3', () => {
        expect(linesNaming(drawnText(cat, allRemains, 'left'), /\bGiants\b/)).not.toEqual([]);
        expect(linesNaming(drawnText(cat, songOfTime, 'all'), /\bGiants\b/)).not.toEqual([]);
    });

    it('heads each temple quest with its place, and its steps name no boss', () => {
        for (const id of ['woodfall', 'snowhead', 'great_bay', 'ikana']) {
            const m = cat.missions.find(x => x.id === id);
            expect(m?.where).toBeTruthy();
            expect([m?.title, m?.where, m?.detail, m?.ask, ...(m?.steps ?? []).map(s => s.label)].join(' ')).not.toMatch(
                /Odolwa|Goht|Gyorg|Twinmold|Giant/,
            );
        }
    });
});

describe("MM-18: what a reset keeps waits for the Song of Time", () => {
    it('the rows: held back before the song, drawn after', () => {
        expect(refViews('cycle_persistence', 'cycle_persistence_rows', fresh)).toEqual(HELD_BACK);
        expect(refViews('cycle_persistence', 'cycle_persistence_rows', songOfTime)).toEqual(DRAWN);
    });

    it('heads the card with the cycle, not the song', () =>
        expect(cat.reference.find(s => s.id === 'cycle_persistence')?.title).not.toMatch(/Song of Time/));
});

describe('MM-95: a side quest is named once Link could first hear of it', () => {
    /* the week events as the game numbers them, transcribed apart from walkthrough.ts */
    const been = (...events: Array<[number, number]>): GameState => {
        const weekEventReg = new Array<number>(100).fill(0);
        for (const [index, mask] of events) weekEventReg[index] = (weekEventReg[index] ?? 0) | mask;
        return decodeTwoShipSnapshot({ ...mmSnapshot(), isFirstCycle: 0, weekEventReg });
    };
    const side = cat.missions.filter(m => m.group === 'side').map(m => m.id);
    const isDrawn = (id: string, s: GameState) => cat.missions.some(m => m.id === id && isMissionAvailable(m, s, ctxOf(s)));
    const named = (s: GameState) => side.filter(id => isDrawn(id, s) && missionViews(id, s)[1] === 'shown');
    const TOWN = 'fairy_clock_town';

    it('only the town’s own in a new game, then each with its place', () => {
        expect(named(been())).toEqual([TOWN]);
        expect(named(been([1, 0x01]))).toEqual([TOWN, 'spider_swamp']);
        expect(named(been([1, 0x08]))).toEqual([TOWN, 'spider_ocean']);
        expect(named(been([2, 0x40]))).toEqual([TOWN, 'fairy_woodfall']);
        expect(named(been([2, 0x80]))).toEqual([TOWN, 'fairy_snowhead']);
        expect(named(been([3, 0x02]))).toEqual([TOWN, 'fairy_stone_tower']);
        expect(named(save(['song_bossa_nova']))).toEqual([TOWN, 'fairy_great_bay']);
    });

    /* a save may hold the remains without the song or the visit: the temple is behind it all the same */
    it.each([
        ['remains_odolwa', 'swamp_temple', 'fairy_woodfall'],
        ['remains_goht', 'mountain_temple', 'fairy_snowhead'],
        ['remains_gyorg', 'sea_temple', 'fairy_great_bay'],
        ['remains_twinmold', 'tower_temple', 'fairy_stone_tower'],
    ])('with %s held, %s and its fountain are named', (remains, chapterId, fairy) => {
        const s = save([remains]);
        expect(evaluate(getChapterReveal(chapterId), s, ctxOf(s))).toBe('met');
        expect(named(s)).toContain(fairy);
    });

    it('no heading over the Spider Houses until one could be met', () => {
        const headings = (s: GameState) => linesNaming(drawnText(cat, s, 'left'), /^section: Spider Houses/).length > 0;
        expect([been(), been([1, 0x01]), been([1, 0x08])].map(headings)).toEqual([false, true, true]);
    });

    it('a chapter ahead is named once its place is reached or the one before is done, the last once all four are', () => {
        const chapters = (s: GameState) => {
            if (!cat.walkthrough) throw new Error('no walkthrough');
            const reach = walkthroughReach(cat.walkthrough, s, ctxOf(s));
            return cat.walkthrough.chapters
                .filter(c => spoilerView('left', { found: reach.chapter(c.id), safe: safeOf(c.revealWhen, s), kind: 'title' }) === 'shown')
                .map(c => c.id);
        };
        const first = decodeTwoShipSnapshot({ ...mmSnapshot(), isFirstCycle: 1, questItems: 0, invItems: new Array<number>(48).fill(0xff) });
        expect(chapters(first)).toEqual(['first_three_days']);
        expect(chapters(been([1, 0x01]))).not.toContain('the_last_night');
        expect(chapters(save(['remains_odolwa', 'remains_goht', 'remains_gyorg']))).not.toContain('the_last_night');
        expect(chapters(allRemains)).toContain('the_last_night');
    });
});

describe('MM-18: the contract', () => {
    it('lists no always-drawn text giving a gated name away', () =>
        expect(spoilerProblems(alwaysDrawn(cat), { allowedNames: NAMED_FROM_THE_START })).toEqual([]));
});

describe('MM-150: the chat’s questions name no boss before his lair', () => {
    const LAIR = /['’]s Lair$/;
    /* every boss with a lair, by the lair's own name; the game's title names its last */
    const lairs = MM_SCENES.filter(s => LAIR.test(s.name));
    const bosses = [...lairs.filter(s => s.id !== 'majoras_lair').map(s => s.name.replace(LAIR, '')), 'Igos du Ikana'];
    const asked = MM_SCENES.filter(s => !lairs.includes(s)).flatMap(s =>
        (s.objectives ?? []).map(o => ({ place: s.id, id: o.id, label: o.label })),
    );
    const temple = asked.filter(a => MM_OBJECTIVE_ITEMS[a.id]?.startsWith('remains_'));

    it('in any place of the game', () => {
        expect(bosses).toEqual(expect.arrayContaining(['Odolwa', 'Goht', 'Gyorg', 'Twinmold']));
        const names = namesMatcher(bosses);
        expect(bosses.every(b => names(`Defeat ${b}`))).toBe(true);
        expect(asked.filter(a => names(a.label))).toEqual([]);
        expect(linesNaming(asked.map(a => a.label), /\bGiants\b/)).toEqual([]);
    });

    it('covers all four temples', () =>
        expect(new Set(temple.map(a => a.id))).toEqual(new Set(['odolwa', 'goht', 'gyorg', 'twinmold'])));

    /* the story's own saves, every place seen: some save before the remains are won offers it */
    it.each(temple)('$place: “$label” is there to ask before the temple is done', ({ id, label }) => {
        const before = STAGES.map(([, s]) => stateOf(s)).filter(s => !s.inventory?.includes(MM_OBJECTIVE_ITEMS[id] ?? ''));
        const held = before.map(s =>
            namesMatcher(unseenNames({ catalogue: cat, state: s, ctx: ctxOf(s), level: 'left', isRevealed: () => false, unvisitedAreas: [] }))(label),
        );
        expect(held).toContain(false);
    });
});
