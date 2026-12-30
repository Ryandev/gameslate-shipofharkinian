import type { Condition } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { mmRoomClearedBy, mmSwitchSetBy, ootRoomClearedBy, ootSwitchSetBy } from '../../live.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { LABELS } from './door-rules.js';
import { buildLocationMap } from './location.js';
import { readSceneData } from './scene-data.js';

/*
 * The walk graphs built from the player's own archives (gated on ZELDA_MM_O2R / ZELDA_OOT_O2R):
 * each layer's rooms, and every way through a door between two of them with what it needs. Room
 * numbers and flag numbers are ids (they commit); the outlines and positions stay on the PC.
 */

afterAll(closeArchives);

/** A link as [from room, to room, kind, requires?, label?]; a room on another floor is written
 * "<room> on <floor>", the floor's id without the location's. */
type Row = [number, number | string, string, Condition?, string?];

function graphsOf(game: ZeldaGame, locId: string): Record<string, { rooms: number[]; links: Row[] }> {
    const file = ARCHIVES[game];
    if (!file) throw new Error(`no archive for ${game}`);
    const spec = (game === 'mm' ? MM_SCENES : OOT_SCENES).find(s => s.id === locId);
    if (!spec) throw new Error(`no location ${locId}`);
    const data = readSceneData(openArchive(file), game, spec.scene);
    const map = data && buildLocationMap(game, spec, data);
    if (!map) throw new Error(`no map for ${locId}`);
    const roomsOf = new Map(map.layers.map(l => [l.layer.id, l.nav.rooms]));
    const short = (id: string) => id.slice(locId.length + 1);
    return Object.fromEntries(
        map.layers.map(l => {
            const room = (layer: string, area: number) => roomsOf.get(layer)?.[area] ?? -1;
            const links = l.nav.graph.links.map((k): Row => {
                /* a staircase says where it puts the player; the place stays on the PC */
                expect(k.dest !== undefined, `${l.layer.id} link from ${k.from}`).toBe(k.kind === 'teleport');
                const to = k.toLayer ? `${room(k.toLayer, k.to)} on ${short(k.toLayer)}` : room(l.layer.id, k.to);
                const row: Row = [room(l.layer.id, k.from), to, k.kind];
                if (k.requires) row.push(k.requires, k.requiresLabel);
                return row;
            });
            return [l.layer.id, { rooms: l.nav.rooms, links }];
        }),
    );
}

/** Only the links between floors, as "<floor>: <row>". */
const crossFloor = (game: ZeldaGame, locId: string): Array<[string, ...Row]> =>
    Object.entries(graphsOf(game, locId)).flatMap(([layer, g]) =>
        g.links
            .filter(r => typeof r[1] === 'string')
            .map((r): [string, ...Row] => [layer.slice(locId.length + 1), ...r]),
    );

describe.skipIf(!ARCHIVES.mm)("Majora's Mask's walk graphs from the mm.o2r in ZELDA_MM_O2R", () => {
    /* zeldaret/mm scene_table.h: SCENE_MITURIN */
    const WOODFALL_TEMPLE = 0x1b;
    const sw = (flag: number): [Condition, string] => [mmSwitchSetBy(WOODFALL_TEMPLE, flag), LABELS.switch];
    const cleared = (room: number): [Condition, string] => [mmRoomClearedBy(WOODFALL_TEMPLE, room), LABELS.clear];

    it("MM-05, MM-06, MM-07: Woodfall Temple: each floor's rooms and doors, and the ways between floors", () => {
        const key: [Condition, string] = [
            { any: [mmSwitchSetBy(WOODFALL_TEMPLE, 0x3d), { counter: 'smallKeys', gte: 1 }] },
            LABELS.smallKey,
        ];
        expect(graphsOf('mm', 'woodfall_temple')).toEqual({
            'woodfall_temple-l3': {
                rooms: [9, 10, 11],
                links: [
                    [9, 10, 'door', ...sw(0x0b)],
                    [10, 9, 'door'],
                    /* five holes in the main room's ceiling: dropped through, never climbed */
                    ...Array.from({ length: 5 }, (): Row => [10, '1 on l2', 'drop']),
                    /* the staircases down */
                    [9, '3 on l1', 'teleport'],
                    [10, '1 on l2', 'teleport'],
                ],
            },
            'woodfall_temple-l2': {
                rooms: [0, 1, 2, 5, 7, 8, 12],
                links: [
                    [1, 0, 'door', ...sw(0x12)],
                    [0, 1, 'door'],
                    [2, 1, 'door'],
                    [1, 2, 'door'],
                    /* the small-key door, down a floor */
                    [1, '3 on l1', 'door', ...key],
                    /* two shutters, one above the other */
                    [1, 5, 'door'],
                    [5, 1, 'door'],
                    [1, 5, 'door'],
                    [5, 1, 'door'],
                    [8, 5, 'door', ...cleared(8)],
                    [5, 8, 'door'],
                    [7, 5, 'door', ...cleared(7)],
                    [5, 7, 'door'],
                    [5, '6 on l1', 'door'],
                    /* into the boss's antechamber only, once unlocked or with the boss key */
                    [
                        0,
                        12,
                        'door',
                        { any: [mmSwitchSetBy(WOODFALL_TEMPLE, 0x3e), { flag: 'has_boss_key' }] },
                        LABELS.bossKey,
                    ],
                    /* the staircase up */
                    [1, '10 on l3', 'teleport'],
                ],
            },
            'woodfall_temple-l1': {
                rooms: [3, 4, 6],
                links: [
                    [3, 4, 'door', ...sw(0x13)],
                    [4, 3, 'door', ...cleared(4)],
                    [3, '1 on l2', 'door', ...key],
                    [6, '5 on l2', 'door', ...cleared(6)],
                    [3, '9 on l3', 'teleport'],
                ],
            },
        });
    });

    it('Clock Town: South Clock Town is one area, its doors all lead out of the scene', () => {
        expect(graphsOf('mm', 'south_clock_town')).toEqual({
            'south_clock_town-main': { rooms: [0], links: [] },
        });
    });

    it("Clock Town's Stock Pot Inn: the lobby to each room, by doors that keep hours (not modelled)", () => {
        expect(graphsOf('mm', 'stock_pot_inn')).toEqual({
            'stock_pot_inn-main': {
                rooms: [0, 1, 2, 3, 4],
                links: [1, 2, 3, 4].flatMap((r): Row[] => [
                    [0, r, 'door'],
                    [r, 0, 'door'],
                ]),
            },
        });
    });
});

describe.skipIf(!ARCHIVES.oot)("Ocarina of Time's walk graphs from the oot.o2r in ZELDA_OOT_O2R", () => {
    /* zeldaret/oot scene_table.h: SCENE_DEKU_TREE */
    const DEKU_TREE = 0x00;
    const sw = (flag: number): [Condition, string] => [ootSwitchSetBy(DEKU_TREE, flag), LABELS.switch];
    const cleared = (room: number): [Condition, string] => [ootRoomClearedBy(DEKU_TREE, room), LABELS.clear];

    const web = (flag: number): [Condition, string] => [ootSwitchSetBy(DEKU_TREE, flag), LABELS.web];

    /* OOT-11: the way between the floors is the hole from the lobby into room 3, the basement, and
     * from there into room 9. Room 3's drawn extent holds its neighbours', so until floors were filed
     * by what each room draws it had none to walk, and none of these */
    it("OOT-10, OOT-11: Inside the Deku Tree: each floor's rooms and doors", () => {
        expect(graphsOf('oot', 'deku_tree')).toEqual({
            'deku_tree-l2': {
                rooms: [0, 1, 2, 10],
                links: [
                    [1, 0, 'door', ...cleared(1)],
                    [0, 1, 'door'],
                    [1, 2, 'door', ...cleared(1)],
                    [2, 1, 'door'],
                    [10, 0, 'door'],
                    [0, 10, 'door'],
                    [0, '3 on l1', 'drop', ...web(0x05)],
                ],
            },
            'deku_tree-l1': {
                rooms: [3, 4, 5, 6, 7, 8, 9, 11],
                links: [
                    [6, 5, 'door', ...sw(0x03)],
                    [5, 6, 'door'],
                    [4, 3, 'door'],
                    [3, 4, 'door'],
                    [7, 8, 'door'],
                    [8, 7, 'door'],
                    [9, 11, 'door', ...cleared(9)],
                    [11, 9, 'door'],
                    [6, 7, 'door', ...sw(0x03)],
                    [7, 6, 'door'],
                    [4, 5, 'door', ...sw(0x04)],
                    [5, 4, 'door'],
                    /* vines climb back up both holes */
                    [3, '0 on l2', 'walk', ...web(0x05)],
                    [3, 9, 'drop', ...web(0x06)],
                    [9, 3, 'walk', ...web(0x06)],
                    [3, 7, 'walk'],
                    [7, 3, 'walk'],
                ],
            },
        });
    });

    it("OOT-28: the Spirit Temple's walkway over the statue hall is on the floor its doors are", () => {
        const { 'spirit_temple-l2': hall, 'spirit_temple-l3': top } = graphsOf('oot', 'spirit_temple');
        expect([hall?.rooms.includes(5), hall?.rooms.includes(25)]).toEqual([true, false]);
        expect(top?.rooms).toEqual(expect.arrayContaining([24, 25, 26]));
    });

    it("OOT-11: Dodongo's Cavern: the halls and doors between its two floors", () => {
        /* zeldaret/oot scene_table.h: SCENE_DODONGOS_CAVERN */
        const DODONGOS_CAVERN = 0x01;
        const dsw = (flag: number): [Condition, string] => [ootSwitchSetBy(DODONGOS_CAVERN, flag), LABELS.switch];
        expect(crossFloor('oot', 'dodongos_cavern')).toEqual([
            /* two halls from the entrance up to room 9 */
            ['l2', 9, '0 on l1', 'walk'],
            ['l2', 9, '0 on l1', 'walk'],
            ['l2', 10, '3 on l1', 'door'],
            ['l2', 12, '3 on l1', 'door'],
            ['l2', 2, '15 on l1', 'door'],
            ['l2', 5, '0 on l1', 'door'],
            ['l2', 2, '0 on l1', 'door'],
            ['l1', 0, '9 on l2', 'walk'],
            ['l1', 0, '9 on l2', 'walk'],
            ['l1', 3, '10 on l2', 'door', ...dsw(0x06)],
            ['l1', 3, '12 on l2', 'door', ...dsw(0x06)],
            ['l1', 15, '2 on l2', 'door', ootRoomClearedBy(DODONGOS_CAVERN, 15), LABELS.clear],
            /* its switch flag (0x22) isn't kept in the save: no condition */
            ['l1', 0, '5 on l2', 'door'],
            ['l1', 0, '2 on l2', 'door', ...dsw(0x19)],
        ]);
    });
});
