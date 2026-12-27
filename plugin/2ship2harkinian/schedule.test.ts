import { describe, expect, it } from 'vitest';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { veil } from './notebook.js';
import pack from './pack.js';
import {
    evaluateMmBomberSchedule,
    formatTerminaClock,
    MM_MASK_GUIDE,
    MM_OCARINA_SONGS,
    MM_PAUSE_MASK_GRID_24,
    MM_BOMBER_SCHEDULE,
    MM_QUICK_REFERENCE_CARDS,
    type MmTimingStatus,
    whenOf,
} from './schedule.js';

describe("Majora's Mask 3-Day Clock & Bomber's Schedule", () => {
    it('evaluates exact time windows and obtained masks', () => {
        expect(formatTerminaClock(360)).toBe('6:00 AM');
        expect(formatTerminaClock(0)).toBe('12:00 AM');
        expect(formatTerminaClock(930)).toBe('3:30 PM');

        /* 0xa667 in Zelda u16 time = 15:36 (936 minutes) on Day 2: Kafei's Hideout
         * (3:10 PM - 10:00 PM) is active now */
        const state = decodeTwoShipSnapshot({
            ...mmSnapshot(),
            frame: 500,
            isFirstCycle: 0,
            day: 2,
            isNight: 0,
            timeU16: 0xa667,
            playerForm: 4,
            sceneId: 0x70, // laundry_pool
            rupees: 95,
            equippedBtn0: 0x00,
            invItems: [0x00, 0x32, 0x37, 0x47, ...Array<number>(44).fill(0xff)], // ocarina, deku_mask, kafeis_mask, blast_mask
            strayFairies: 0,
            doubleDefense: 0,
            pos: { x: 0, y: 0, z: 0 },
            yawU16: 0,
        });

        expect(state.counters?.['clockMinutes']).toBe(936);
        const sched = evaluateMmBomberSchedule(state);
        expect(sched.currentPhase).toBe('day_2');
        expect(sched.currentDayNum).toBe(2);
        expect(sched.clockText).toBe('3:36 PM');
        expect(sched.hoursUntilMoonfall).toBeCloseTo(38.4, 1); // Day 2 3:36 PM -> 38.4h until Dawn of Day 4
        expect(sched.owned).toEqual({ regularMasks: 2, transformationMasks: 1, bossRemains: 0 }); // kafeis_mask + blast_mask; deku_mask
        expect(MM_PAUSE_MASK_GRID_24).toHaveLength(24);
        for (const mId of MM_PAUSE_MASK_GRID_24) {
            expect(MM_MASK_GUIDE[mId], `Missing mask guide for ${mId}`).toBeDefined();
        }
        expect(
            MM_OCARINA_SONGS.some(
                s => s.id === 'song_inverted_time' && s.unlockedBy === 'song_time',
            ),
        ).toBe(true);

        const entry = (id: string) => {
            const found = sched.entries.find(e => e.id === id);
            if (!found) throw new Error(`no schedule entry ${id}`);
            return found;
        };
        const kafeiHideout = entry('kafei_pendant_day2');
        /* the letter wasn't posted this cycle, so there is no one to meet there (MM-51) */
        expect(kafeiHideout.timingStatus).toBe('missed');
        expect(kafeiHideout.isHere).toBe(true);
        expect(kafeiHideout.reward).toBe('missing');
        expect(entry('sakon_robbery').reward).toBe('obtained');
        expect(entry('cremia_milk_escort').timingStatus).toBe('missed');
    });
});

describe('the Bombers\' schedule without an inventory read', () => {
    /* On the title and file select the inventory is left out: unknown, so no reward reads as missing. */
    it('marks every reward untracked and counts nothing', () => {
        const { inventory: _unread, ...state } = decodeTwoShipSnapshot(mmSnapshot());
        const sched = evaluateMmBomberSchedule(state);
        expect(sched.owned).toBeNull();
        expect(new Set(sched.entries.map(e => e.reward))).toEqual(new Set(['untracked']));
    });
});

describe('Quick Reference (Ocarina melodies + cycle cheat sheets)', () => {
    /* OoT songs live in the OoT pack catalogue; see ../ship-of-harkinian/pack.test.ts */
    it("validates all 12 Majora's Mask songs and Termina cheat cards", () => {
        expect(MM_OCARINA_SONGS).toHaveLength(12);
        expect(MM_QUICK_REFERENCE_CARDS.map(c => c.id)).toEqual(['cycle_persistence', 'bank_and_smithy']);
        const validNotes = new Set(['A', 'up', 'down', 'left', 'right']);
        for (const song of MM_OCARINA_SONGS) {
            expect(song.notes.length).toBeGreaterThanOrEqual(5);
            for (const n of song.notes) expect(validNotes.has(n)).toBe(true);
            expect(['utility', 'story']).toContain(song.category);
        }
    });
});

type Clock = readonly [day: 1 | 2 | 3 | 4, hour: number, minute: number];
/** Minutes since the Dawn of the First Day; hours past midnight belong to the day before them. */
const at = ([day, h, m]: Clock): number => (day - 1) * 1440 + (h < 6 ? h + 18 : h - 6) * 60 + m;

/*
 * When each can be done, [opens, closes], from the decomp and not from the pack's table. "Notebook"
 * is the game's own page of hours (sBombersNotebookEntries, z_play_hireso.c). Where a person or a
 * door keeps other hours than that page draws, the actor's schedule wins and is named. The days of
 * those with no schedule (Kamaro, Guru-Guru, Toto, the Gormans) are also their half-day bits in the
 * rooms' actor lists. Hours past midnight are the night of the same day.
 */
const OPEN: Record<string, Array<readonly [Clock, Clock]>> = {
    /* Notebook 8:00-20:00, but the residence's door opens at 10:00 (z_en_door.c) */
    kafeis_mask_aroma: [[[1, 10, 0], [1, 20, 0]], [[2, 10, 0], [2, 20, 0]]],
    /* z_en_an.c: at the desk from 13:50, and off to the Goron at 16:10 (Notebook 13:45-16:00) */
    anju_inn_key: [[[1, 13, 50], [1, 16, 10]]],
    /* z_en_an.c: she asks only from 14:18, the Postman gone; the end is the Notebook's */
    anju_kafei_talk: [[[1, 14, 18], [1, 20, 0]]],
    /* Notebook */
    romani_practice: [[[1, 6, 0], [1, 18, 0]]],
    /* Notebook; z_en_an.c has her walk down from 23:15 */
    anju_midnight_letter: [[[1, 23, 30], [2, 6, 0]]],
    /* z_en_baba.c and z_en_suttari.c: both are there only for one who comes in from 0:00 until before 0:20.
     * The Notebook's 0:30-1:00 is the bag won back */
    sakon_robbery: [[[1, 0, 0], [1, 0, 20]]],
    /* Notebook */
    romani_aliens: [[[1, 2, 30], [1, 5, 15]]],
    /* Notebook, all three nights; z_en_yb.c looks at the hour alone */
    kamaro_dance: [[[1, 0, 0], [2, 6, 0]], [[2, 0, 0], [3, 6, 0]], [[3, 0, 0], [4, 6, 0]]],
    /* Notebook */
    guru_guru_laundry: [[[1, 18, 0], [2, 6, 0]], [[2, 18, 0], [3, 6, 0]]],
    /* Notebook; the Shack's door is shut from 20:00 (z_en_door.c) */
    cucco_shack_grog: [[[1, 6, 0], [1, 20, 0]], [[2, 6, 0], [2, 20, 0]], [[3, 6, 0], [3, 20, 0]]],
    /* Notebook */
    gorman_horse_race: [[[1, 6, 0], [1, 18, 0]], [[2, 6, 0], [2, 18, 0]], [[3, 6, 0], [3, 18, 0]]],
    /* z_en_kgy.c: no sword is taken on Day 3 (Link holds one here; what is ready then is below) */
    mountain_smithy_gilded: [[[1, 6, 0], [3, 6, 0]]],
    /* z_en_door.c: the back room is open 15:10-22:00 once the letter is on its way (Notebook 16:30) */
    kafei_pendant_day2: [[[2, 15, 10], [2, 22, 0]]],
    /* z_obj_um.c: the cart leaves without Link at 19:00 (Notebook 18:00-21:00, the ride with it) */
    cremia_milk_escort: [[[2, 18, 0], [2, 19, 0]]],
    /* Notebook */
    milk_bar_gorman_troupe: [[[1, 22, 0], [1, 5, 0]], [[2, 22, 0], [2, 5, 0]]],
    /* z_en_door.c: the back room from 13:00; z_en_test3.c: Kafei at the inn until 6:00 */
    day3_curiosity_and_sakon: [[[3, 13, 0], [4, 6, 0]]],
};
const HALF_HOURS = Array.from({ length: 3 * 48 }, (_, i) => i * 30);

/* what every event takes, and nothing it earns: no mask that would tick one off */
const bits = (...set: Array<readonly [number, number]>): number[] => {
    const reg = Array<number>(100).fill(0);
    for (const [i, m] of set) reg[i] = (reg[i] ?? 0) | m;
    return reg;
};
const ALL_MET = [[66, 0xff], [67, 0xff], [68, 0x0f], [0, 0x20]] as const;
function moment(sinceDawn: number, inventory: string[], weekEventReg: number[] = bits(...ALL_MET), more: object = {}) {
    const day = Math.floor(sinceDawn / 1440) + 1;
    const intoDay = sinceDawn % 1440;
    const state = decodeTwoShipSnapshot({ ...mmSnapshot(), isFirstCycle: 0, day, isNight: intoDay < 720 ? 0 : 1, weekEventReg, ...more });
    return { ...state, inventory, counters: { ...state.counters, rupees: 200, clockMinutes: (intoDay + 360) % 1440 } };
}

describe("MM-51: the Bombers' Notebook's times, every half-hour of the three days", () => {
    const TOOLS = [
        ...['song_healing', 'song_time', 'song_epona', 'kafeis_mask', 'powder_keg', 'heros_bow'],
        ...['razor_sword', 'gold_dust', 'bremen_mask', 'romanis_mask', 'deku_mask', 'goron_mask', 'zora_mask'],
    ];
    const timeAt = (id: string, sinceDawn: number): MmTimingStatus | undefined => {
        const entry = MM_BOMBER_SCHEDULE.find(e => e.id === id);
        /* promised, defended, met, posted: all this cycle's steps, so that only the hour decides */
        const week = bits(...ALL_MET, [21, 0x20], [22, 0x01], [27, 0x02], [91, 0x04], [50, 0x88], [51, 0x21]);
        return entry && evaluateMmBomberSchedule(moment(sinceDawn, TOOLS, week)).entries.find(e => e.id === id)?.timingStatus;
    };

    it('covers every event', () => expect(Object.keys(OPEN).sort()).toEqual(MM_BOMBER_SCHEDULE.map(e => e.id).sort()));

    it.each(Object.entries(OPEN))('%s', (id, open) => {
        const expected = HALF_HOURS.map(t => {
            if (open.some(([from, to]) => at(from) <= t && t < at(to))) return 'now';
            const next = open.find(([from]) => at(from) > t);
            if (!next) return 'missed';
            return Math.floor(at(next[0]) / 1440) === Math.floor(t / 1440) ? 'soon' : 'later';
        });
        expect(HALF_HOURS.map(t => timeAt(id, t))).toEqual(expected);
    });

    it.each(Object.entries(OPEN))('%s, to the minute', (id, open) => {
        for (const [from, to] of open) {
            const [opens, closes] = [at(from), at(to)];
            expect([opens, closes - 1].map(t => timeAt(id, t))).toEqual(['now', 'now']);
            const outside = [opens - 1, closes].filter(t => t >= 0 && t < 3 * 1440);
            expect(outside.map(t => timeAt(id, t))).not.toContain('now');
        }
    });

    /* these two span more than one stretch, and say so in words */
    const IN_WORDS = ['mountain_smithy_gilded', 'day3_curiosity_and_sakon'];
    it('writes the hours it goes by, here and on the mask', () => {
        for (const entry of MM_BOMBER_SCHEDULE.filter(e => !IN_WORDS.includes(e.id))) {
            const [from, to] = OPEN[entry.id]?.[0] ?? [];
            if (!from || !to) throw new Error(`no hours for ${entry.id}`);
            const clock = ([, h, m]: Clock) => formatTerminaClock(h * 60 + m);
            const hours = `${clock(from)} – ${clock(to)}`;
            expect(whenOf(entry)).toMatch(/^(Day|Night) \d( or (Day|Night) \d)?, |^Any (day|night), /);
            expect(whenOf(entry).endsWith(`, ${hours}`)).toBe(true);
            /* one label for every window: they keep the same hours */
            for (const [opens, closes] of OPEN[entry.id] ?? [])
                expect(`${clock(opens)} – ${clock(closes)}`, entry.id).toBe(hours);
            const mask = MM_MASK_GUIDE[entry.completedByItems[0] ?? ''];
            if (mask?.timing.includes(' – ')) expect(mask.timing, entry.id).toContain(hours);
        }
        expect(MM_MASK_GUIDE['kamaros_mask']?.timing).toMatch(/^Night 1–3 /);
    });

    it.each([
        ['anju_inn_key', 'Day 1, 1:50 PM – 4:10 PM'],
        ['sakon_robbery', 'Night 1, 12:00 AM – 12:20 AM'],
        ['kafeis_mask_aroma', 'Day 1 or Day 2, 10:00 AM – 8:00 PM'],
        ['kamaro_dance', 'Any night, 12:00 AM – 6:00 AM'],
        ['cucco_shack_grog', 'Any day, 6:00 AM – 8:00 PM'],
        ['kafei_pendant_day2', 'Day 2, 3:10 PM – 10:00 PM'],
    ])('MM-96: %s gives its day with its hours', (id, when) => {
        const entry = MM_BOMBER_SCHEDULE.find(e => e.id === id);
        expect(entry && whenOf(entry)).toBe(when);
    });

    it('says over, never later, for a first-day event on the third', () =>
        expect(timeAt('anju_inn_key', at([3, 12, 0]))).toBe('missed'));

    it('goes by the half-day when the clock is not read', () => {
        const { counters: _clock, ...state } = moment(at([1, 12, 0]), TOOLS);
        const status = (id: string) => evaluateMmBomberSchedule(state).entries.find(e => e.id === id)?.timingStatus;
        expect(status('anju_inn_key')).toBe('soon');
        expect(status('anju_kafei_talk')).toBe('soon');
        expect(status('kamaro_dance')).toBe('soon');
        const { counters: _late, ...night } = moment(at([3, 0, 0]), TOOLS);
        expect(evaluateMmBomberSchedule(night).entries.find(e => e.id === 'guru_guru_laundry')?.timingStatus).toBe('missed');
    });
});

describe("MM-54, MM-55: what the Notebook tells, and when it says now", () => {
    const notebook = (state: ReturnType<typeof moment>) => {
        const [view] = pack.ui?.timelines?.(state) ?? [];
        if (!view) throw new Error('no notebook');
        return view;
    };
    const NOON = at([1, 14, 30]);
    const status = (state: ReturnType<typeof moment>, id: string) => notebook(state).entries.find(e => e.id === id)?.status;

    it('MM-54: names no one Link has not met, and says how many more there are', () => {
        const fresh = notebook(moment(0, [], bits()));
        expect(fresh.entries).toEqual([]);
        expect(fresh.subtitle).toContain(`${MM_BOMBER_SCHEDULE.length} more as you meet people`);
    });

    it("MM-54: opens a person's entries once the game writes them in its notebook", () => {
        const anju = notebook(moment(NOON, [], bits([66, 0x01])));
        expect(anju.entries.map(e => e.id).sort()).toEqual(['anju_inn_key', 'anju_kafei_talk', 'anju_midnight_letter']);
    });

    it('MM-54: keeps what is already won, met or not', () =>
        expect(status(moment(NOON, ['bremen_mask'], bits()), 'guru_guru_laundry')).toBe('done'));

    it('MM-54: names no mask, song or prize Link has not got, in any line', () => {
        const all = notebook(moment(NOON, []));
        expect(all.entries).toHaveLength(MM_BOMBER_SCHEDULE.length);
        const lines = all.entries.flatMap(e => [e.title, e.where, e.needsText, e.detail, e.ask, JSON.stringify(e.reward)]);
        const told = /(Kafei|Bremen|Kamaro|Romani|Keaton|Garo|Blast|Couple|Troupe Leader)('s)? Mask|Postman's Hat|Bunny Hood|Song of|Epona's Song|Gilded Sword|Pendant of/;
        expect(lines.filter(l => l && told.test(l))).toEqual([]);
    });

    it('MM-96: every line still reads with the names left out', () => {
        const lines = notebook(moment(NOON, [])).entries.flatMap(e => [e.needsText, e.detail, JSON.stringify(e.reward)]);
        expect(lines.filter(l => l?.includes('you haven’t'))).not.toEqual([]);
        /* a name's stand-in is a noun: nothing after it may point back into the name */
        expect(lines.filter(l => l && /haven’t \w+(, worn| from it|['’]s\b)/.test(l))).toEqual([]);
        /* and none is half a name, which the veil doesn't know */
        expect(lines.filter(l => l && /\bthe Pendant\b|\bKeaton\b/.test(l))).toEqual([]);
    });

    it('MM-96: an event missed this cycle says it comes round again', () => {
        const at3 = notebook(moment(at([3, 12, 0]), []));
        const missed = at3.entries.filter(e => e.status === 'missed');
        expect(missed.map(e => e.id)).toContain('anju_inn_key');
        for (const e of at3.entries) expect([e.id, e.when.endsWith(' · again next cycle')]).toEqual([e.id, e.status === 'missed']);
    });

    it('MM-96: the smith asks no rupees for a Razor Sword already held', () => {
        const needs = (held: string[]) => notebook(moment(NOON, held)).entries.find(e => e.id === 'mountain_smithy_gilded')?.needsText;
        expect(needs(['kokiri_sword'])).toMatch(/^100 Rupees .*Gold Dust/);
        expect(needs(['razor_sword'])).toBe('Gold Dust from the Goron Races, by the end of Night 2');
    });

    /* what the smith waits for, or that it is too late, and never a step already taken */
    it.each([
        ['no sword but the first, rupees short', at([1, 12, 0]), ['kokiri_sword'], 99, 'later', /you have fewer/, /Day 1/],
        ['the first sword, 100 Rupees', at([1, 12, 0]), ['kokiri_sword'], 100, 'now', /^100 Rupees for the Razor Sword/, /hand it over on Day 1/],
        ['the first sword, a day late', at([2, 12, 0]), ['kokiri_sword'], 100, 'missed', /handed over on Day 1/, /too late this cycle/],
        ['the Razor Sword, no dust', at([2, 12, 0]), ['razor_sword'], 0, 'later', /^Gold Dust .* by the end of Night 2$/, /^Hand the dust over/],
        ['the Razor Sword and the dust', at([2, 12, 0]), ['razor_sword', 'gold_dust'], 0, 'now', /which you have/, /overnight/],
        ['the Razor Sword on the last day', at([3, 12, 0]), ['razor_sword', 'gold_dust'], 0, 'missed', /by the end of Night 2/, /too late this cycle/],
    ] as const)('MM-187: with %s, the smith’s row says so', (_, t, held, rupees, status, needs, detail) => {
        const state = moment(t, ['song_healing', ...held]);
        const entry = notebook({ ...state, counters: { ...state.counters, rupees } }).entries.find(e => e.id === 'mountain_smithy_gilded');
        expect(entry?.status).toBe(status);
        expect(entry?.needsText).toMatch(needs);
        expect(entry?.detail).toMatch(detail);
    });

    /* the word his scene keeps (z_en_kgy.c): 1, he has a sword; 2, he got it on Day 1; 4, with Gold Dust */
    const FIRST_ON_DAY_1 = 1 | 2;
    const FIRST_ON_DAY_2 = 1;
    const RAZOR_WITH_DUST = 1 | 4;
    const DUST_FROM = /^Gold Dust from the Goron Races, by the end of Night 2$/;
    const TOO_LATE = /too late this cycle.*Razor Sword/;
    const EITHER = /first, bring Gold Dust and hand both over by the end of Night 2.*has the dust too, collect it/;
    it.each([
        ['the first sword, Day 1', at([1, 14, 0]), FIRST_ON_DAY_1, [], 'later', /then Gold Dust from the Goron Races$/, /ready on Day 2.*hand both over by the end of Night 2/],
        ['the first sword, Night 1, the dust in hand', at([1, 23, 0]), FIRST_ON_DAY_1, ['gold_dust'], 'later', /which you have$/, /ready on Day 2/],
        ['the first sword ready, Day 2', at([2, 8, 0]), FIRST_ON_DAY_1, [], 'later', DUST_FROM, /Razor Sword is ready.*hand both over by the end of Night 2/],
        ['the first sword ready, Night 2', at([2, 5, 0]), FIRST_ON_DAY_1, [], 'later', DUST_FROM, /hand both over/],
        ['the first sword ready, Day 2, the dust in hand', at([2, 8, 0]), FIRST_ON_DAY_1, ['gold_dust'], 'now', /which you have: hand both over by the end of Night 2/, /hand it back with the dust/],
        ['the first sword never collected, Day 3', at([3, 8, 0]), FIRST_ON_DAY_1, ['gold_dust'], 'missed', /handed over on Day 1/, TOO_LATE],
        ['the first sword handed over on Day 2, that day', at([2, 14, 0]), FIRST_ON_DAY_2, ['gold_dust'], 'missed', /handed over on Day 1/, TOO_LATE],
        ['the first sword handed over on Day 2, Day 3', at([3, 8, 0]), FIRST_ON_DAY_2, ['gold_dust'], 'missed', /handed over on Day 1/, TOO_LATE],
        ['the Razor Sword and the dust, Night 2', at([2, 23, 0]), RAZOR_WITH_DUST, [], 'later', /^Only a night’s wait.*the Gold Dust$/, /Collect it/],
        ['the Razor Sword and the dust, Day 3', at([3, 8, 0]), RAZOR_WITH_DUST, [], 'now', /^Only a visit: your sword is ready$/, /Collect it/],
        ['no sword, and Link none: stolen, or never had', at([3, 8, 0]), 0, [], 'missed', /^100 Rupees for the Razor Sword/, /hand it over on Day 1/],
        ['one of the two, a build that doesn’t say which, Day 2', at([2, 8, 0]), undefined, [], 'later', /ready the morning after$/, EITHER],
        ['one of the two, a build that doesn’t say which, Day 3', at([3, 8, 0]), undefined, [], 'now', /^A visit/, /Gold Dust with it, collect it.*first.*Razor Sword, and it is too late/],
    ] as const)('MM-187: with %s at the smithy, his row says so', (_, t, smithyWork, held, status, needs, detail) => {
        const state = moment(t, ['song_healing', ...held], undefined, smithyWork === undefined ? {} : { smithyWork });
        const entry = notebook(state).entries.find(e => e.id === 'mountain_smithy_gilded');
        expect(entry?.status).toBe(status);
        expect(entry?.needsText).toMatch(needs);
        expect(entry?.detail).toMatch(detail);
    });

    it('MM-187: the first sword handed over on Day 1, day by day: collect it, bring the dust, both by the end of Night 2', () => {
        const row = (t: number) => {
            const e = notebook(moment(t, ['song_healing'], undefined, { smithyWork: FIRST_ON_DAY_1 })).entries.find(x => x.id === 'mountain_smithy_gilded');
            return [e?.status, /Gold Dust/.test(e?.needsText ?? '')];
        };
        const [DAWN, DAY] = [at([1, 6, 0]), 1440];
        const hours = (day: number) => Array.from({ length: 24 }, (_, h) => row(DAWN + day * DAY + h * 60));
        expect(new Set(hours(0).map(String))).toEqual(new Set(['later,true']));
        expect(new Set(hours(1).map(String))).toEqual(new Set(['later,true']));
        expect(new Set(hours(2).map(String))).toEqual(new Set(['missed,false']));
    });

    it.each([
        [at([2, 6, 33]), 'Day 2, 6:33 AM'],
        [at([1, 23, 5]), 'Night 1, 11:05 PM'],
        [at([3, 6, 33]), 'Final Day, 6:33 AM'],
    ])('MM-185: the Notebook’s header says the day with the time', (t, when) => expect(notebook(moment(t, [])).subtitle).toContain(when));

    it.each([
        ["To be wearing Kafei's Mask", [], 'To be wearing a mask you haven’t found'],
        ["To be wearing Kafei's Mask", ['kafeis_mask'], "To be wearing Kafei's Mask"],
        ["Couple's Mask & Postman's Hat", [], 'Two masks you haven’t found'],
        ['The Inverted Song of Time, and the Bow', ['song_time'], 'The Inverted Song of Time, and the Bow'],
        ['The Inverted Song of Time, and the Bow', [], 'A song you haven’t learned, and the Bow'],
    ])('MM-54: veils %j, holding %j', (text, held, shown) => expect(veil(text, new Set(held))).toBe(shown));

    it.each([
        ['anju_kafei_talk', NOON, [], ['kafeis_mask']],
        ['kafeis_mask_aroma', NOON, [], ['song_healing']],
        ['cucco_shack_grog', NOON, [], ['bremen_mask']],
        ['gorman_horse_race', NOON, [], ['song_epona']],
        ['romani_aliens', at([1, 3, 0]), [], ['heros_bow']],
        ['sakon_robbery', at([1, 0, 0]), ['song_healing'], ['song_healing', 'kokiri_sword']],
        ['milk_bar_gorman_troupe', at([1, 23, 0]), ['romanis_mask'], ['romanis_mask', 'deku_mask', 'goron_mask', 'zora_mask']],
    ])('MM-55: %s is on now only with what it takes', (id, t, without, held) => {
        expect(status(moment(t, without), id)).toBe('later');
        expect(status(moment(t, held), id)).toBe('now');
    });

    it.each([
        ['kafei_pendant_day2', at([2, 8, 0]), [50, 0x20]],
        ['day3_curiosity_and_sakon', at([3, 11, 0]), [50, 0x80]],
        ['cremia_milk_escort', at([2, 8, 0]), [22, 0x01]],
    ] as const)('MM-51: %s is missed once the event it follows from is', (id, t, bit) => {
        expect(status(moment(t, []), id)).toBe('missed');
        expect(status(moment(t, [], bits(...ALL_MET, bit)), id)).not.toBe('missed');
    });

    it.each([
        ['anju_midnight_letter', at([1, 23, 30]), [[50, 0x08]]],
        ['kafei_pendant_day2', at([2, 16, 0]), [[27, 0x10], [91, 0x04]]],
        ['cremia_milk_escort', at([2, 18, 0]), [[22, 0x01]]],
        ['day3_curiosity_and_sakon', at([3, 14, 0]), [[50, 0x80], [51, 0x01]]],
    ] as const)('MM-55: %s is on now only once the step before it is done', (id, t, did) => {
        expect(['later', 'missed']).toContain(status(moment(t, ['heros_bow']), id));
        expect(status(moment(t, ['heros_bow'], bits(...ALL_MET, ...did)), id)).toBe('now');
    });

    /* each hour and bit from the decomp: z_en_kgy.c, z_kankyo.c and z_en_pst.c, z_en_test3.c */
    const HAD_LETTER = [50, 0x20] as const;
    const POSTED = [27, 0x02] as const;
    const PENDANT = [50, 0x80] as const;
    const GIVEN = [51, 0x01] as const;
    const SMITHY = 'mountain_smithy_gilded';
    const HIDEOUT = 'kafei_pendant_day2';
    const IKANA = 'day3_curiosity_and_sakon';
    it.each([
        ['a sword for each day', SMITHY, at([1, 12, 0]), ['kokiri_sword'], [], 'now'],
        ['the first sword a day late', SMITHY, at([2, 14, 0]), ['kokiri_sword'], [], 'missed'],
        ['the sword still at the smithy', SMITHY, at([2, 7, 0]), [], [], 'later'],
        ['the finished sword waiting on Day 3', SMITHY, at([3, 7, 0]), [], [], 'now'],
        ['the finished sword waiting on Night 3', SMITHY, at([3, 23, 0]), [], [], 'now'],
        ['the Razor Sword brought on Day 3', SMITHY, at([3, 7, 0]), ['razor_sword', 'gold_dust'], [], 'missed'],
        ['no Gold Dust', SMITHY, at([2, 14, 0]), ['razor_sword'], [], 'later'],
        ['Gold Dust', SMITHY, at([2, 14, 0]), ['razor_sword', 'gold_dust'], [], 'now'],
        ['a letter sent in time', HIDEOUT, at([2, 16, 0]), [], [POSTED, [91, 0x04]], 'now'],
        ['a letter handed to the Postman', HIDEOUT, at([2, 16, 0]), [], [POSTED, [28, 0x08]], 'now'],
        ['a letter sent late', HIDEOUT, at([2, 16, 0]), [], [POSTED, [91, 0x08]], 'missed'],
        ['a letter kept, boxes still full', HIDEOUT, at([2, 11, 0]), [], [HAD_LETTER], 'later'],
        ['a letter kept, boxes emptied', HIDEOUT, at([2, 12, 0]), [], [HAD_LETTER], 'missed'],
        ['Sakon at large', IKANA, at([3, 14, 0]), [], [PENDANT, GIVEN], 'now'],
        ['Sakon stopped', IKANA, at([3, 14, 0]), [], [PENDANT, GIVEN, [33, 0x08]], 'missed'],
        ['Sakon dead', IKANA, at([3, 14, 0]), [], [PENDANT, GIVEN, [79, 0x40]], 'missed'],
        ['the pendant kept past noon, the mail in hand', IKANA, at([3, 14, 0]), [], [PENDANT, [80, 0x10]], 'missed'],
        ['the pendant kept past noon, the mail to be had', IKANA, at([3, 14, 0]), [], [PENDANT], 'now'],
        ['the pendant still to hand on', IKANA, at([3, 11, 59]), [], [PENDANT], 'soon'],
        ['Kafei gone home alone', IKANA, at([3, 22, 30]), [], [PENDANT, GIVEN], 'missed'],
        ['out of the hideout', IKANA, at([3, 22, 30]), [], [PENDANT, GIVEN, [51, 0x20]], 'now'],
    ] as const)('MM-51, MM-55: with %s, %s', (_, id, t, held, did, expected) =>
        expect(status(moment(t, ['song_healing', ...held], bits(...ALL_MET, ...did)), id)).toBe(expected));

    it('MM-51: the hideout is not lost while Link is inside it past seven', () => {
        const state = moment(at([3, 19, 30]), [], bits(...ALL_MET, PENDANT, GIVEN));
        expect(status({ ...state, locationId: 'sakons_hideout' }, IKANA)).toBe('now');
    });

    it("MM-55: the Gormans' race takes its 10 Rupees", () => {
        const state = moment(NOON, ['song_epona']);
        expect(status({ ...state, counters: { ...state.counters, rupees: 9 } }, 'gorman_horse_race')).toBe('later');
        expect(status({ ...state, counters: { ...state.counters, rupees: 10 } }, 'gorman_horse_race')).toBe('now');
    });

    it.each([
        ['romani_aliens', [22, 0x01]],
        ['anju_kafei_talk', [50, 0x08]],
        ['anju_midnight_letter', [50, 0x20]],
        ['kafei_pendant_day2', [50, 0x80]],
        /* RECEIVED_ROOM_KEY: the key's slot holds another thing once the Letter to Mama is given */
        ['anju_inn_key', [75, 0x10]],
    ] as const)('MM-51: %s done this cycle is done, not missed, though nothing of it is kept', (id, bit) => {
        const late = at([3, 12, 0]);
        expect(status(moment(late, []), id)).toBe('missed');
        expect(status(moment(late, [], bits(...ALL_MET, bit)), id)).toBe('done');
    });
});
