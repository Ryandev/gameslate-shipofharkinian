import {
    createEvaluationContext,
    evaluate,
    getMissionReach,
    referenceFound,
    spoilerProblems,
    spoilerView,
    type Condition,
    type ConditionResult,
    type GameState,
    type SpoilerFacts,
    type SpoilerView,
} from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { NAMED_FROM_THE_START } from '../testing/named-from-the-start.js';
import { drawnText, linesNaming } from '../zelda/drawn-text.js';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { MM_QUEST_BITS } from './ids.js';
import pack from './pack.js';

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

describe('MM-18: the contract', () => {
    it('lists no always-drawn text giving a gated name away', () =>
        expect(spoilerProblems(cat, { allowedNames: NAMED_FROM_THE_START })).toEqual([]));
});
