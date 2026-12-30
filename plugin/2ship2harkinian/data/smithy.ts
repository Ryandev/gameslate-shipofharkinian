import type { BitCondition } from '../../zelda/live.js';
import type { Condition } from '@mabelguide/sdk';
import type { MmScheduleEntry } from './bombers.js';

/*
 * What the Mountain Smithy has of Link's. Zubora takes the sword off him, and the word his scene keeps for itself says
 * which work it is for (func_80B40C74 to func_80B40DB4, z_en_kgy.c): the first sword comes back as the Razor Sword, and
 * the Razor Sword with Gold Dust as the Gilded Sword.
 */
export const MM_SMITHY_SCENE = 0x2c;
export const MM_SMITHY_SET = 'smithy';
/* a cartridge build doesn't read the word, and a condition on a set that isn't there is unknown */
export const MM_SMITHY_READ_FLAG = 'smithy_read';
export const MM_SMITHY_WORK = 0x01;
export const MM_SMITHY_GIVEN_ON_DAY_1 = 0x02;
export const MM_SMITHY_GOLD_DUST = 0x04;

const smithy = (mask: number): BitCondition => ({ bit: { set: MM_SMITHY_SET, index: 0, mask } });
const has = (id: string): Condition => ({ has: id });
const not = (c: Condition): Condition => ({ not: c });
const all = (...of: Condition[]): Condition => ({ all: of });
const either = (...of: Condition[]): Condition => ({ any: of });

/** A sword of his own on Link. */
export const SWORD = either(has('kokiri_sword'), has('razor_sword'), has('gilded_sword'));
const ON_DAY_1 = either({ difficulty: 'day_1' }, { difficulty: 'night_1' });
const ON_DAY_2 = either({ difficulty: 'day_2' }, { difficulty: 'night_2' });
const ON_DAY_3 = either({ difficulty: 'day_3' }, { difficulty: 'night_3' });
const DUST = has('gold_dust');

/* Link has no sword, and that is all there is to go by */
const UNREAD = all(not(SWORD), not({ flag: MM_SMITHY_READ_FLAG }));
const AT_WORK = all(not(SWORD), smithy(MM_SMITHY_WORK));
const RAZOR_WORK = all(AT_WORK, not(smithy(MM_SMITHY_GOLD_DUST)));
const GILDED_WORK = all(AT_WORK, smithy(MM_SMITHY_GOLD_DUST));
const GIVEN_ON_DAY_1 = smithy(MM_SMITHY_GIVEN_ON_DAY_1);
/* handed over on Day 1 it is ready on Day 2, on any other day on Day 3 */
const READY = either(ON_DAY_3, all(ON_DAY_2, GIVEN_ON_DAY_1));
const RAZOR_READY = all(RAZOR_WORK, ON_DAY_2, GIVEN_ON_DAY_1);
/* ready only once he takes no more work */
const RAZOR_TOO_LATE = all(RAZOR_WORK, either(ON_DAY_3, all(ON_DAY_2, not(GIVEN_ON_DAY_1))));

/** Link's sword is at the smithy, as far as it can be told. */
export const SWORD_AT_THE_SMITHY = either(AT_WORK, UNREAD);

/** There is something to do there now: hand a sword over with what it takes, or collect one. */
export const SMITHY_DOABLE = either(
    all(has('razor_sword'), DUST),
    all(has('kokiri_sword'), { counter: 'rupees', gte: 100 }),
    all(RAZOR_READY, DUST),
    all(GILDED_WORK, READY),
    all(UNREAD, ON_DAY_3),
);
/** The two nights he needs are no longer left: the first sword still to be handed over after Day 1, or handed over then. */
export const IN_TIME_FOR_BOTH = not(either(has('kokiri_sword'), RAZOR_TOO_LATE));
/** Past Night 2, only what he already has the Gold Dust for. */
export const GILDED_ON_THE_WAY = either(GILDED_WORK, UNREAD);

const NO_MORE_WORK = 'It is too late this cycle: Zubora keeps each sword overnight, and takes no more on the last day.';

/** What the smith is waiting for, from the sword Link has or the one he has of Link's. */
export const SMITHY_LEFT: MmScheduleEntry['needsLeft'] = [
    {
        when: all(GILDED_WORK, READY),
        text: 'Only a visit: your sword is ready',
        summary: 'Collect it from Zubora before you go back to the First Day.',
    },
    {
        when: GILDED_WORK,
        text: 'Only a night’s wait: Zubora has your sword and the Gold Dust',
        summary: 'It is ready in the morning. Collect it before you go back to the First Day.',
    },
    {
        when: RAZOR_TOO_LATE,
        text: 'Your sword and 100 Rupees, handed over on Day 1',
        summary:
            'It is too late this cycle: what Zubora has for you is the Razor Sword, and he takes no more work on Day 3. The Song of Time takes it back too, so begin again on Day 1 of the next.',
    },
    {
        when: all(RAZOR_READY, DUST),
        text: 'The Razor Sword, ready at Zubora’s, and the Gold Dust, which you have: hand both over by the end of Night 2',
        summary:
            'Collect the sword, then hand it back with the dust. Zubora keeps it overnight. Collect it on Day 3, before you go back to the First Day.',
    },
    {
        when: RAZOR_READY,
        text: 'Gold Dust from the Goron Races, by the end of Night 2',
        summary:
            'Your Razor Sword is ready at Zubora’s. Collect it, bring the dust and hand both over by the end of Night 2, and collect it on Day 3.',
    },
    {
        when: all(RAZOR_WORK, DUST),
        text: 'A night’s wait for the Razor Sword, then hand it back with the Gold Dust, which you have',
        summary: 'It is ready on Day 2. Collect it, and hand both over by the end of Night 2.',
    },
    {
        when: RAZOR_WORK,
        text: 'A night’s wait for the Razor Sword, then Gold Dust from the Goron Races',
        summary: 'It is ready on Day 2. Collect it, bring the dust and hand both over by the end of Night 2.',
    },
    {
        when: all(UNREAD, ON_DAY_3),
        text: 'A visit: Zubora has your sword ready',
        summary:
            'If you gave him Gold Dust with it, collect it before you go back to the First Day. If it was your first, it comes back as the Razor Sword, and it is too late for the second this cycle.',
    },
    {
        when: UNREAD,
        text: 'Zubora has your sword, ready the morning after',
        summary:
            'If it was your first, bring Gold Dust and hand both over by the end of Night 2. If he has the dust too, collect it before you go back to the First Day.',
    },
    {
        when: all(has('razor_sword'), ON_DAY_3),
        text: 'The Razor Sword and Gold Dust, handed over by the end of Night 2',
        summary: `${NO_MORE_WORK} The Song of Time takes the Razor Sword back too, so begin again with 100 Rupees on Day 1.`,
    },
    {
        when: all(has('razor_sword'), DUST),
        text: 'The Razor Sword and the Gold Dust, which you have: hand them over by the end of Night 2',
        summary: 'Zubora keeps the sword overnight. Collect it before you go back to the First Day.',
    },
    {
        when: has('razor_sword'),
        text: 'Gold Dust from the Goron Races, by the end of Night 2',
        summary: 'Hand the dust over with the Razor Sword. Zubora keeps the sword overnight. Collect it before you go back to the First Day.',
    },
    {
        when: all(has('kokiri_sword'), not(ON_DAY_1)),
        text: 'Your sword and 100 Rupees, handed over on Day 1',
        summary:
            'It is too late this cycle: Zubora keeps your sword overnight twice, once for the Razor Sword and once more with Gold Dust, and takes no more on the last day. Hand it over on Day 1 of the next.',
    },
    {
        when: all(has('kokiri_sword'), { counter: 'rupees', lte: 99 }),
        text: '100 Rupees by the end of Night 1 for the Razor Sword: you have fewer. Then Gold Dust from the Goron Races',
    },
];
