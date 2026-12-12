import type { Condition } from '@gameslate/sdk';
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

/** A layer: its rooms, and each link as [from room, to room, kind, requires?, label?]. */
type Row = [number, number, string, Condition?, string?];

function graphsOf(game: ZeldaGame, locId: string): Record<string, { rooms: number[]; links: Row[] }> {
    const file = ARCHIVES[game];
    if (!file) throw new Error(`no archive for ${game}`);
    const spec = (game === 'mm' ? MM_SCENES : OOT_SCENES).find(s => s.id === locId);
    if (!spec) throw new Error(`no location ${locId}`);
    const data = readSceneData(openArchive(file), game, spec.scene);
    const map = data && buildLocationMap(game, spec, data);
    if (!map) throw new Error(`no map for ${locId}`);
    return Object.fromEntries(
        map.layers.map(l => {
            const room = (area: number) => l.nav.rooms[area] ?? -1;
            const links = l.nav.graph.links.map((k): Row => {
                const row: Row = [room(k.from), room(k.to), k.kind];
                if (k.requires) row.push(k.requires, k.requiresLabel);
                return row;
            });
            return [l.layer.id, { rooms: l.nav.rooms, links }];
        }),
    );
}

describe.skipIf(!ARCHIVES.mm)("Majora's Mask's walk graphs from the mm.o2r in ZELDA_MM_O2R", () => {
    /* zeldaret/mm scene_table.h: SCENE_MITURIN */
    const WOODFALL_TEMPLE = 0x1b;
    const sw = (flag: number): [Condition, string] => [mmSwitchSetBy(WOODFALL_TEMPLE, flag), LABELS.switch];
    const cleared = (room: number): [Condition, string] => [mmRoomClearedBy(WOODFALL_TEMPLE, room), LABELS.clear];

    it("MM-05, MM-06: Woodfall Temple: each floor's rooms and doors, barred, cleared and the boss door", () => {
        expect(graphsOf('mm', 'woodfall_temple')).toEqual({
            'woodfall_temple-l3': {
                rooms: [9, 10, 11],
                links: [
                    [9, 10, 'door', ...sw(0x0b)],
                    [10, 9, 'door'],
                ],
            },
            'woodfall_temple-l2': {
                rooms: [0, 1, 2, 5, 7, 8, 12],
                links: [
                    [1, 0, 'door', ...sw(0x12)],
                    [0, 1, 'door'],
                    [2, 1, 'door'],
                    [1, 2, 'door'],
                    /* two shutters, one above the other */
                    [1, 5, 'door'],
                    [5, 1, 'door'],
                    [1, 5, 'door'],
                    [5, 1, 'door'],
                    [8, 5, 'door', ...cleared(8)],
                    [5, 8, 'door'],
                    [7, 5, 'door', ...cleared(7)],
                    [5, 7, 'door'],
                    /* into the boss's antechamber only, once unlocked or with the boss key */
                    [
                        0,
                        12,
                        'door',
                        { any: [mmSwitchSetBy(WOODFALL_TEMPLE, 0x3e), { flag: 'has_boss_key' }] },
                        LABELS.bossKey,
                    ],
                ],
            },
            /* the small-key door (1 to 3), 5 to 6 and the staircases join rooms on two floors:
             * no link, since the core routes within one floor's graph */
            'woodfall_temple-l1': {
                rooms: [3, 4, 6],
                links: [
                    [3, 4, 'door', ...sw(0x13)],
                    [4, 3, 'door', ...cleared(4)],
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

    it("OOT-10: Inside the Deku Tree: each floor's rooms and doors", () => {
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
                ],
            },
            'deku_tree-l1': {
                rooms: [4, 5, 6, 7, 8, 9, 11],
                links: [
                    [6, 5, 'door', ...sw(0x03)],
                    [5, 6, 'door'],
                    [7, 8, 'door'],
                    [8, 7, 'door'],
                    [9, 11, 'door', ...cleared(9)],
                    [11, 9, 'door'],
                    [6, 7, 'door', ...sw(0x03)],
                    [7, 6, 'door'],
                    [4, 5, 'door', ...sw(0x04)],
                    [5, 4, 'door'],
                ],
            },
        });
    });
});
