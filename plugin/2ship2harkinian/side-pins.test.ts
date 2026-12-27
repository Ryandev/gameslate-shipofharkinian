import path from 'node:path';
import type { SpoilerLevel } from '@gameslate/sdk';
import { createEvaluationContext, findRowPin } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { drawnSideQuests, goesTo, mentions, nameOf, sideQuests, wordsOf } from '../zelda/side-row-checks.js';
import { EVERYONE_MET, momentOf, NOTEBOOK_LOST, NOTEBOOK_TIMES, SIDE_QUEST_STATES, type Moment } from './fixtures/side-quests.js';
import pack from './pack.js';
import { MM_BOMBER_SCHEDULE } from './schedule.js';
import { NOTEBOOK_PINS } from './side-pins.js';

const catalogue = pack.catalogue;
const manifestPath = path.resolve(import.meta.dirname, '../registry/games/2ship2harkinian/manifest.json');

/** An event's entry on the page at a moment, everyone met, and where its button goes. */
function entryAt(event: string, moment: Moment) {
    const state = momentOf({ ...moment, week: [...EVERYONE_MET, ...(moment.week ?? [])] });
    const entry = pack.ui?.timelines?.(state)[0]?.entries.find(e => e.id === event);
    if (!entry) throw new Error(`no entry ${event}`);
    return { status: entry.status, needs: entry.needsText, goes: nameOf(findRowPin(entry.pins, state, createEvaluationContext(catalogue, state))) };
}

describe('MM-180: a Notebook event’s Show on map', () => {
    it.each(NOTEBOOK_TIMES)('%s, %o', (event, moment, goes) => {
        const { status, goes: went } = entryAt(event, moment);
        expect([went, ['done', 'missed'].includes(status)]).toEqual([goes, false]);
    });

    it.each(NOTEBOOK_LOST)('%s is over, with %s', (event, _wrong, moment) => expect(entryAt(event, moment).status).toBe('missed'));

    it('lists the letter to post before Kafei has been met', () => {
        const ids = (week: Moment['week']) => pack.ui?.timelines?.(momentOf({ at: [2, 8, 0], week }))[0]?.entries.map(e => e.id);
        expect(ids([[50, 0x20]])).toContain('kafei_pendant_day2');
        expect(ids([])).not.toContain('kafei_pendant_day2');
    });

    it('goes on to where the last day begins as soon as Anju has what Kafei gave', () =>
        expect(entryAt('day3_curiosity_and_sakon', { at: [2, 17, 0], week: [[50, 0x80], [51, 0x01]] }).goes).toBe('curiosity_shop/act_r1_0'));

    it('names no wagon while the barn has not been defended', () =>
        expect(entryAt('cremia_milk_escort', { at: [1, 12, 0] }).goes).toBeUndefined());

    it('says what is still to do: the letter to post, then what Kafei gave to hand on', () => {
        const needs = (event: string, week: Moment['week']) => entryAt(event, { at: [2, 9, 0], week }).needs;
        expect(needs('kafei_pendant_day2', [[50, 0x20]])).toMatch(/in a postbox by 11:25 AM/);
        expect(needs('kafei_pendant_day2', [[50, 0x20], [27, 0x02], [91, 0x04]])).toMatch(/^Your letter to Kafei, delivered/);
        expect(needs('day3_curiosity_and_sakon', [[50, 0x80]])).toMatch(/Anju’s hands by noon on the Final Day/);
        expect(needs('day3_curiosity_and_sakon', [[50, 0x80], [51, 0x01]])).toBe('Sakon not stopped on Night 1');
    });

    it('says what is still to be had once the Couple’s Mask is out of reach', () => {
        const lastDay = (moment: Moment) => entryAt('day3_curiosity_and_sakon', moment);
        const PENDANT = [50, 0x80] as const;
        const GIVEN = [51, 0x01] as const;
        const left = /back room by 10:00 PM/;
        expect(lastDay({ at: [3, 13, 0], week: [PENDANT] })).toMatchObject({ status: 'now', needs: expect.stringMatching(left) });
        expect(lastDay({ at: [3, 20, 0], week: [PENDANT, GIVEN] }).needs).toMatch(left);
        for (const before of [
            { at: [3, 11, 59], week: [PENDANT] },
            { at: [3, 18, 59], week: [PENDANT, GIVEN] },
            { at: [3, 20, 0], week: [PENDANT, GIVEN], place: 'sakons_hideout' },
        ] satisfies Moment[])
            expect(lastDay(before).needs).not.toMatch(left);
    });

    it('is on every event, and every pin of each has its moment in the table', () => {
        expect(Object.keys(NOTEBOOK_PINS).sort()).toEqual(MM_BOMBER_SCHEDULE.map(e => e.id).sort());
        const tabled = new Set(NOTEBOOK_TIMES.map(([event, , goes]) => `${event} ${goes}`));
        const never = Object.entries(NOTEBOOK_PINS).flatMap(([event, pins]) =>
            pins.map(p => `${event} ${nameOf(p) ?? ''}`).filter(pin => !tabled.has(pin)),
        );
        expect(never).toEqual([]);
    });

    it('names no smith to one who has only seen his village', () =>
        expect(entryAt('mountain_smithy_gilded', { has: ['kokiri_sword'] }).goes).toBeUndefined());
});

describe('MM-180: a side quest’s Show on map', () => {
    it.each(SIDE_QUEST_STATES.map(([quest, when, moment, goes]) => [quest, when, moment, goes] as const))('%s, %s', (quest, _when, moment, goes) => {
        expect(goesTo(catalogue, quest, momentOf(moment))).toBe(goes);
    });

    it('is on every side quest, and every pin of each has its state in the table', () => {
        const went = new Set(SIDE_QUEST_STATES.map(([quest, , , goes]) => `${quest} ${goes ?? ''}`));
        const never = sideQuests(catalogue).flatMap(m =>
            m.pins ? m.pins.map(p => `${m.id} ${nameOf(p) ?? ''}`).filter(pin => !went.has(pin)) : [`${m.id}: none`],
        );
        expect(never).toEqual([]);
    });
});

const keptAt = (level: SpoilerLevel): string[] =>
    SIDE_QUEST_STATES.flatMap(([quest, when, moment, goes]) => {
        const state = momentOf(moment);
        const drawn = drawnSideQuests({ catalogue, state, level, manifestPath }).includes(quest);
        return goes === undefined || drawn ? [] : [`${quest}: ${when}`];
    });

/* each title names its place, so it is a "?" till this device has been there or one of its fairies is caught */
const NAMED_FOR_A_PLACE_NOT_SEEN = ['woodfall', 'snowhead', 'great_bay', 'stone_tower'];

describe('MM-183: the side quests a spoiler level leaves without a button', () => {
    it('Everything: none', () => expect(keptAt('all')).toEqual([]));
    it.each(['left', 'found'] as const)('%s: those whose own title names a place not seen yet', level =>
        expect([...new Set(keptAt(level).map(row => row.split(':')[0]))]).toEqual(NAMED_FOR_A_PLACE_NOT_SEEN.map(id => `fairy_${id}`)));
});

/* what a row calls someone or somewhere the Map has a name for */
const DESCRIBED_AS: Readonly<Record<string, string>> = {};

describe('MM-186: what Show on map shows is in the row’s own words', () => {
    it.each(SIDE_QUEST_STATES.filter(([, , , goes]) => goes !== undefined).map(([quest, when, , , whom]) => [quest, when, whom] as const))(
        '%s, %s: %s',
        (quest, _when, whom) => {
            const row = catalogue.missions.find(m => m.id === quest);
            if (!row) throw new Error(`no mission ${quest}`);
            expect([wordsOf(row), mentions(wordsOf(row), whom ?? '', DESCRIBED_AS)]).toEqual([wordsOf(row), true]);
        },
    );

    it.each(NOTEBOOK_TIMES.map(([event, moment, , whom]) => [event, whom, moment] as const))('%s: %s, %o', (event, whom, moment) => {
        const state = momentOf({ ...moment, week: [...EVERYONE_MET, ...(moment.week ?? [])] });
        const entry = pack.ui?.timelines?.(state)[0]?.entries.find(e => e.id === event);
        if (!entry) throw new Error(`no entry ${event}`);
        expect([wordsOf(entry), mentions(wordsOf(entry), whom, DESCRIBED_AS)]).toEqual([wordsOf(entry), true]);
    });
});
