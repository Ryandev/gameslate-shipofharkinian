import { describe, expect, it } from 'vitest';
import { BARN_DEFENDED, LETTER_TO_POST, PENDANT_TO_GIVE } from '../../../2ship2harkinian/side-pins.js';
import { mmEventPins } from './mm-event-pins.js';
import type { ActorSpawn } from './scene-commands.js';
import { readWalks, type Walk } from './walks.js';

const [ANJU, WAGON, POSTBOX] = [0x202, 0x215, 0x1f2];
const spawn = (id: number, params: number): ActorSpawn => ({ id, x: 1, y: 2, z: 3, rotX: 0, rotZ: 0, params });
/* walk 1 leads on through 2, 3 … each ending where its number says; walk 0 is nobody's here */
const walks: Walk[] = Array.from({ length: 30 }, (_, n) => ({
    next: n + 1,
    points: [
        [-n, 1, 0],
        [n, 0, 0],
    ],
}));
const from = (place: string, ...actors: ActorSpawn[]) => mmEventPins(place, { actors: new Map([[4, actors]]), walks: () => walks });

describe('MM-181: where some of the Notebook’s events are', () => {
    it('is in the inn’s kitchen where the walk Anju takes at midnight ends, not where she is listed', () => {
        const [kitchen] = from('stock_pot_inn', spawn(ANJU | 0x4000, 1));
        expect(kitchen).toEqual({ id: 'kitchen', label: 'Inn Kitchen', kind: 'poi', world: [16, 0, 0], spoilerFree: true });
    });

    it('is upstairs where the walk she sweeps by starts, not where it ends', () =>
        expect(from('stock_pot_inn', spawn(ANJU, 1))[1]).toMatchObject({ id: 'upstairs', world: [-23, 1, 0], hiddenWhen: { not: PENDANT_TO_GIVE } }));

    it('marks the postbox that is emptied last, and only while there is a letter to put in it', () => {
        const boxes = from('south_clock_town', { ...spawn(POSTBOX, 0), x: 9 }, spawn(POSTBOX, 4));
        expect(boxes).toMatchObject([{ id: 'postbox', world: [1, 2, 3], cell: 'room-4', hiddenWhen: { not: LETTER_TO_POST } }]);
        expect(from('east_clock_town', spawn(POSTBOX, 4))).toEqual([]);
    });

    it('takes the Anju who walks, never the one of a scripted scene', () => {
        expect(from('stock_pot_inn', spawn(ANJU, 0x8000), spawn(ANJU, 2))[0]?.world).toEqual([17, 0, 0]);
        expect(from('stock_pot_inn', spawn(ANJU, 0x8000))).toEqual([]);
    });

    it('fails when her walks are not the game’s', () =>
        expect(() => mmEventPins('stock_pot_inn', { actors: new Map([[0, [spawn(ANJU, 1)]]]), walks: () => walks.slice(0, 9) })).toThrow(
            'walk 1 has no 15 more after it',
        ));

    it('marks the milk wagon as it waits at the ranch, and none on the road', () => {
        expect(from('romani_ranch', spawn(WAGON, 0x0100))).toMatchObject([{ id: 'milk_wagon', world: [1, 2, 3], cell: 'room-4', hiddenWhen: { not: BARN_DEFENDED } }]);
        expect(from('romani_ranch', spawn(WAGON, 0x0200))).toEqual([]);
        expect(from('milk_road', spawn(WAGON, 0x0100))).toEqual([]);
    });
});

/* the ports' SOH_Path resource: a 64-byte header, the count, then each walk's length, next, custom value and points */
function walkFile(list: ReadonlyArray<{ next: number; points: number[][] }>): Uint8Array {
    const bytes = Array<number>(64).fill(0);
    const u32 = (n: number) => bytes.push(n & 0xff, (n >> 8) & 0xff, 0, 0);
    const s16 = (n: number) => bytes.push(n & 0xff, (n >> 8) & 0xff);
    u32(list.length);
    for (const { next, points } of list) {
        u32(points.length);
        bytes.push(next);
        s16(-1);
        points.flat().forEach(s16);
    }
    return Uint8Array.from(bytes);
}

describe('MM-181: a scene’s walks', () => {
    it('reads each with the one after it, and 255 for none', () =>
        expect(readWalks(walkFile([{ next: 1, points: [[1, -2, 3]] }, { next: 255, points: [[4, 5, -600]] }]))).toEqual([
            { next: 1, points: [[1, -2, 3]] },
            { next: undefined, points: [[4, 5, -600]] },
        ]));

    it('fails on a file with more in it than its walks', () =>
        expect(() => readWalks(Uint8Array.from([...walkFile([{ next: 255, points: [] }]), 0]))).toThrow('walks end at'));
});
