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
            { id: 0x2223, x: -5, y: 10, z: 300, rotX: 0x4001, rotZ: 0x017f, params: 0xfe01 },
        ]);
    });

    it("reads a room's alternate headers, by setup, an empty one kept in its place", () => {
        const room = roomFile('oot', [], ['night', '', 'adultNight']);
        expect(readSceneCommands(room, 'oot').alternateHeaders).toEqual(['night', '', 'adultNight']);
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
