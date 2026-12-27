import path from 'node:path';
import type { SpoilerLevel } from '@gameslate/sdk';
import { createEvaluationContext, findRowPin } from '@gameslate/sdk';
import { describe, expect, it } from 'vitest';
import { drawnSideQuests, goesTo, nameOf, sideQuests } from '../zelda/side-row-checks.js';
import { EVERYONE_MET, momentOf, NOTEBOOK_TIMES, SIDE_QUEST_STATES, type Moment } from './fixtures/side-quests.js';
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
    return { status: entry.status, goes: nameOf(findRowPin(entry.pins, state, createEvaluationContext(catalogue, state))) };
}

describe('MM-180: a Notebook event’s Show on map', () => {
    it.each(NOTEBOOK_TIMES)('%s, %o', (event, moment, goes) => {
        const { status, goes: went } = entryAt(event, moment);
        expect([went, ['done', 'missed'].includes(status)]).toEqual([goes, false]);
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
    it.each(SIDE_QUEST_STATES)('%s, %s', (quest, _when, moment, goes) => {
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
const NAMED_FOR_A_PLACE_NOT_SEEN = [
    'fairy_woodfall: some short',
    'fairy_snowhead: some short',
    'fairy_great_bay: some short',
    'fairy_stone_tower: some short',
];

describe('MM-183: the side quests a spoiler level leaves without a button', () => {
    it('Everything: none', () => expect(keptAt('all')).toEqual([]));
    it.each(['left', 'found'] as const)('%s: those whose own title names a place not seen yet', level =>
        expect(keptAt(level)).toEqual(NAMED_FOR_A_PLACE_NOT_SEEN));
});
