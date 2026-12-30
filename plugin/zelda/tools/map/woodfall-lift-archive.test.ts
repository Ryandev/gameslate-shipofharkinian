import { guardNotNull } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { walkthrough } from '../../../2ship2harkinian/walkthrough.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { readSceneData } from './scene-data.js';

/*
 * What Woodfall Temple's "Get the boss key" step says of the way up, read from the player's own
 * archive (gated on ZELDA_MM_O2R): true with the main hall's ladders and without.
 */

afterAll(closeArchives);

const HALL = 1;
const EAST_ROOM = 5;
const KEY_ROOM = 8;
const DOOR = 0x1e;
const PLAIN_DOOR = 0x7f; // no switch, no key
const OBJ_SWITCH = 0x93;
const OBJ_RAILLIFT = 0x13c;
const PATHS_START = 0x40; // past the resource's header
const EYE = 2;

/** The value itself, or a failed test. */
function present<T>(value: T | null | undefined, message: string): T {
    guardNotNull(value, message);
    return value;
}

/** The first path of a Pathway resource: how many points, two flags, then x, y, z each. */
function firstPathHeights(bytes: Uint8Array): number[] {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const points = view.getUint32(PATHS_START + 4, true);
    return Array.from({ length: points }, (_, i) => view.getInt16(PATHS_START + 11 + i * 6 + 2, true));
}

describe.skipIf(!ARCHIVES.mm)('MM-184: the way to Woodfall’s boss key needs no ladder', () => {
    const load = () => {
        const archive = openArchive(present(ARCHIVES.mm, 'no archive'));
        const scene = present(readSceneData(archive, 'mm', 'Z2_MITURIN'), 'no temple');
        return { archive, scene, east: scene.actors.get(EAST_ROOM) ?? [] };
    };

    it('the room before the key opens from the east room alone, which has a plain door on each level of the hall', () => {
        const doors = load().scene.transitionActors.filter(d => (d.id & 0xfff) === DOOR);
        const beside = (room: number) =>
            doors.filter(d => d.front !== d.back && [d.front, d.back].includes(room));
        expect(beside(KEY_ROOM).map(d => [d.front, d.back])).toEqual([[EAST_ROOM, KEY_ROOM]]);
        const toHall = beside(EAST_ROOM).filter(d => [d.front, d.back].includes(HALL));
        expect(toHall.map(d => d.params)).toEqual([PLAIN_DOOR, PLAIN_DOOR]);
        expect(new Set(toHall.map(d => d.y)).size).toBe(2);
    });

    it('its flower waits for the eye, then goes from the water up to the upper door', () => {
        const { archive, scene, east } = load();
        const lift = present(east.find(a => (a.id & 0xfff) === OBJ_RAILLIFT), 'no lift');
        const eye = present(east.find(a => (a.id & 0xfff) === OBJ_SWITCH), 'no eye');
        expect([(lift.params >> 13) & 1, lift.params & 0x7f, eye.params & 7]).toEqual([1, 0, EYE]);
        const list = [...archive.paths()].filter(p => p.includes('Z2_MITURIN/Z2_MITURINPathwayList_'));
        const heights = firstPathHeights(present(archive.read(list[0] ?? ''), 'no paths'));
        const levels = scene.transitionActors
            .filter(d => (d.id & 0xfff) === DOOR && [d.front, d.back].includes(HALL) && [d.front, d.back].includes(EAST_ROOM))
            .map(d => d.y);
        /* the lower end is below the lower door, at the water; the upper one level with the upper door */
        expect(heights[0]).toBeLessThan(Math.min(...levels));
        expect(heights.at(-1)).toBe(Math.max(...levels));
    });

    it('and the step sends the player there', () => {
        const step = walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === 'woodfall_boss_key');
        expect(step?.text).toMatch(/lower east door.*eye.*flower on the water.*north door/);
        expect(step?.text).not.toContain('hall’s north ledge');
    });
});
