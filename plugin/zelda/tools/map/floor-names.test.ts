import { describe, expect, it } from 'vitest';
import { floorLabel, floorNumber, nameFloors, roomFloors } from './floor-names.js';
import type { RoomFloors } from './floor-names.js';
import type { LayerPlan } from './layers.js';

/* Hand-made floors (no game data): how ours are named by the game's. */

const layer = (id: string, rooms: number[]): LayerPlan => ({ id, name: 'by height', rooms, yRange: [0, 0] });
const on = (drawnAt: number, lowest = drawnAt): RoomFloors => ({ drawnAt, lowest });
const names = (layers: number[][], floors: Array<[number, RoomFloors]>) =>
    nameFloors(layers.map((rooms, i) => layer(`l${i}`, rooms)), new Map(floors)).map(l => l.name);

describe("OOT-58, MM-69: our floors named by the game's", () => {
    it('numbers floors as the games do, with no floor between B1 and 1F', () => {
        expect([-2, -1, 0, 1].map(floorLabel)).toEqual(['B2', 'B1', '1F', '2F']);
        expect(['B2', 'B1', '1F', '2F'].map(floorNumber)).toEqual([-2, -1, 0, 1]);
    });

    it.each([
        ['one each', [[2], [1], [0]], [on(-1), on(0), on(1)], ['2F', '1F', 'B1']],
        ['two on one floor: the lower says so', [[2], [1], [0]], [on(0), on(0), on(1)], ['2F', '1F', 'Lower 1F']],
        ['two that follow on', [[2], [0, 1]], [on(-1), on(0), on(1)], ['2F', 'B1/1F']],
        ['three that follow on', [[3], [0, 1, 2]], [on(-1), on(0), on(1), on(2)], ['3F', 'B1-2F']],
        ['some that leave one out', [[1], [0, 2, 3]], [on(0), on(2), on(1), on(3)], ['3F', '1F/2F/4F']],
        ['two with the same two', [[2, 3], [0, 1]], [on(-1), on(0), on(-1), on(0)], ['B1/1F', 'Lower B1/1F']],
        [
            'a floor only the bottoms of tall rooms are on: the lowest of ours with one',
            [[1, 3], [0, 2]],
            [on(0, -1), on(1, -1), on(0), on(1)],
            ['2F', 'B1/1F'],
        ],
    ])('%s', (_, layers, floors, expected) => {
        expect(names(layers, floors.map((f, r) => [r, f]))).toEqual(expected);
    });

    it('leaves out a room the game does not map, keeps the split, and refuses a floor of only those', () => {
        const plans = [layer('top', [1, 9]), layer('low', [0])];
        const floors = new Map([[0, on(0)], [1, on(1)]]);
        expect(nameFloors(plans, floors).map(l => [l.id, l.rooms, l.name])).toEqual([
            ['top', [1, 9], '2F'],
            ['low', [0], '1F'],
        ]);
        expect(() => nameFloors([layer('top', [9])], floors)).toThrow(/none of a floor's rooms/);
        expect(() => names([[2], [1], [0]], [[0, on(0)], [1, on(0)], [2, on(0)]])).toThrow(/three floors are all 1F/);
    });

    it("counts MM's floors up from the temple's lowest, a tall room on the one it is drawn at", () => {
        const flat = (y: number) => ({ y, extraFloors: 0 });
        const rooms = [flat(-600), flat(-597), flat(0), { y: -600, extraFloors: 2 }, null, flat(500), flat(0)];
        const drawn = [-500, -590, 40, 30, 0, 480, undefined];
        const snowhead = { game: 'mm', locId: 'snowhead_temple', sceneKey: 'Z2_HAKUGIN' } as const;
        expect(roomFloors(snowhead, rooms, r => drawn[r])).toEqual(
            /* the last two: one the map leaves out, and one with no floor of its own */
            new Map([[0, on(-1)], [1, on(-1)], [2, on(0)], [3, on(0, -1)], [5, on(1)]]),
        );
        const woodfall = { ...snowhead, sceneKey: 'Z2_MITURIN' };
        expect(roomFloors(woodfall, rooms, r => drawn[r])?.get(5)).toEqual(on(2));
    });

    it("numbers none of a place the game's map doesn't", () => {
        const none = () => 0;
        expect(roomFloors({ game: 'mm', locId: 'ancient_castle_of_ikana', sceneKey: 'Z2_CASTLE' }, [], none)).toBeUndefined();
        expect(roomFloors({ game: 'oot', locId: 'ganons_tower', sceneKey: 'ganon_scene' }, [], none)).toBeUndefined();
        expect(roomFloors({ game: 'oot', locId: 'deku_tree', sceneKey: 'ydan_scene' }, [], none)?.get(9)).toEqual(on(-2));
    });
});
