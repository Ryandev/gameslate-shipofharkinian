import { describe, expect, it } from 'vitest';
import { roomFile, sceneFile } from './fixture-scene.js';
import { readSceneCommands } from './scene-commands.js';

describe('readSceneCommands', () => {
    it("reads a scene's collision, rooms and exits past the commands it skips", () => {
        for (const game of ['oot', 'mm'] as const) {
            const cmds = readSceneCommands(
                sceneFile({ collision: 'col', rooms: ['r0', 'r1'], exits: [0x1234, 7] }),
                game,
            );
            expect(cmds).toEqual({
                collision: 'col',
                rooms: ['r0', 'r1'],
                exits: [0x1234, 7],
                actors: [],
                transitionActors: [],
                starts: [{ id: 0, x: 0, y: 0, z: 0, rotX: 0, rotY: 0, rotZ: 0, params: 0 }],
                spawns: [],
                mapRooms: [],
                pictures: [],
                /* MM-181: the resource its people's walks are in */
                walkLists: ['path'],
                alternateHeaders: [],
            });
        }
    });

    it("reads a scene's transition actors, a side with no room as null", () => {
        const door = { id: 0x1e, pos: [1100, -5, 400] as [number, number, number], rotY: -30849, params: 0x23d };
        const cmds = readSceneCommands(
            sceneFile({
                collision: 'col',
                rooms: ['r0', 'r1'],
                doors: [
                    { ...door, front: 1, back: 0 },
                    { ...door, front: 0, back: 0xff },
                ],
            }),
            'mm',
        );
        expect(cmds.transitionActors).toEqual([
            { front: 1, back: 0, id: 0x1e, x: 1100, y: -5, z: 400, rotY: -30849, params: 0x23d },
            { front: 0, back: null, id: 0x1e, x: 1100, y: -5, z: 400, rotY: -30849, params: 0x23d },
        ]);
    });

    it("reads a room's actors (the start positions are not actors)", () => {
        const room = roomFile('mm', [{ id: 0x2223, pos: [-5, 10, 300], rotX: 0x4001, rotZ: 0x017f, params: 0xfe01 }]);
        expect(readSceneCommands(room, 'mm').actors).toEqual([
            { id: 0x2223, x: -5, y: 10, z: 300, rotX: 0x4001, rotY: 0, rotZ: 0x017f, params: 0xfe01 },
        ]);
    });

    it("reads a room's alternate headers, by setup, an empty one kept in its place", () => {
        const room = roomFile('oot', [], ['night', '', 'adultNight']);
        expect(readSceneCommands(room, 'oot').alternateHeaders).toEqual(['night', '', 'adultNight']);
    });

    it('OOT-43: reads the pictures a room is painted as, and where the player enters its scene', () => {
        const room = roomFile('oot', [], [], { pictures: ['day', 'night'] });
        expect(readSceneCommands(room, 'oot').pictures).toEqual(['day', 'night']);
        const scene = readSceneCommands(sceneFile({ collision: 'col', rooms: ['r0'], start: [5, -6, 7] }), 'oot');
        expect(scene.starts).toEqual([{ id: 0, x: 5, y: -6, z: 7, rotX: 0, rotY: 0, rotZ: 0, params: 0 }]);
    });

    it("MM-69, MM-70: reads which start and room each spawn is, and each room as the game's map has it", () => {
        const scene = sceneFile({
            collision: 'col',
            rooms: ['r0', 'r1', 'r2'],
            spawns: [
                [0, 2],
                [3, 1],
            ],
            mapRooms: [
                { picture: 0x10, y: -1505, flags: 0 },
                /* two more floors up, beside the flag bits around them */
                { picture: 0x11, y: 40, flags: 0xffe3 | (2 << 2) },
                { picture: 0xffff, y: 9, flags: 0 },
            ],
        });
        expect(readSceneCommands(scene, 'mm')).toMatchObject({
            spawns: [
                { start: 0, room: 2 },
                { start: 3, room: 1 },
            ],
            mapRooms: [{ y: -1505, extraFloors: 0 }, { y: 40, extraFloors: 2 }, null],
        });
    });

    it('reads each game its own way where their commands differ', () => {
        /* command 0x08 is 5 bytes in OoT and 6 in MM: read as the other game, it doesn't line up */
        expect(() => readSceneCommands(roomFile('oot', []), 'mm')).toThrow();
        expect(() => readSceneCommands(roomFile('mm', []), 'oot')).toThrow();
    });

    it('refuses an unknown command and bytes left over', () => {
        const room = roomFile('oot', []);
        const unknown = room.slice();
        unknown.set([0x09, 0, 0, 0], 68);
        expect(() => readSceneCommands(unknown, 'oot')).toThrow(/unknown scene command 0x9/);
        const longer = new Uint8Array(room.length + 1);
        longer.set(room);
        expect(() => readSceneCommands(longer, 'oot')).toThrow(/end at/);
    });
});
