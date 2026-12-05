import { describe, expect, it } from 'vitest';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import {
    evaluateMmBomberSchedule,
    formatTerminaClock,
    MM_MASK_GUIDE,
    MM_OCARINA_SONGS,
    MM_PAUSE_MASK_GRID_24,
    MM_QUICK_REFERENCE_CARDS,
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
            pos: { x: 0, y: 0, z: 0 },
            yawU16: 0,
        });

        expect(state.stats?.['clockMinutes']).toBe(936);
        const sched = evaluateMmBomberSchedule(state);
        expect(sched.currentPhase).toBe('day_2');
        expect(sched.currentDayNum).toBe(2);
        expect(sched.clockText).toBe('3:36 PM');
        expect(sched.hoursUntilMoonfall).toBeCloseTo(38.4, 1); // Day 2 3:36 PM -> 38.4h until Dawn of Day 4
        expect(sched.regularMasksOwned).toBe(2); // kafeis_mask + blast_mask
        expect(sched.transformationMasksOwned).toBe(1); // deku_mask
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
        expect(kafeiHideout.timingStatus).toBe('active_now');
        expect(kafeiHideout.isHere).toBe(true);
        expect(kafeiHideout.obtained).toBe(false);
        expect(entry('sakon_robbery').obtained).toBe(true);
        expect(entry('cremia_milk_escort').timingStatus).toBe('tonight');
    });
});

describe('Quick Reference (Ocarina melodies + cycle cheat sheets)', () => {
    /* OoT songs live in the OoT pack catalogue; see ../ship-of-harkinian/pack.test.ts */
    it("validates all 12 Majora's Mask songs and Termina cheat cards", () => {
        expect(MM_OCARINA_SONGS).toHaveLength(12);
        expect(MM_QUICK_REFERENCE_CARDS.length).toBeGreaterThanOrEqual(3);
        const validNotes = new Set(['A', 'up', 'down', 'left', 'right']);
        for (const song of MM_OCARINA_SONGS) {
            expect(song.notes.length).toBeGreaterThanOrEqual(5);
            for (const n of song.notes) expect(validNotes.has(n)).toBe(true);
            expect(['utility', 'story']).toContain(song.category);
        }
    });
});
