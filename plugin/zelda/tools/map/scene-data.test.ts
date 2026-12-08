import type { InputFile } from '@gameslate/sdk';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import type { ZeldaGame } from '../icons.js';
import { O2rArchive } from '../o2r.js';
import { collisionFile, roomFile, sceneFile, squareFloor } from './fixture-scene.js';
import { readSceneData } from './scene-data.js';

const DIR = 'scenes/shared/test_scene/';

/* a made-up one-room scene whose room has an alternate header for each of setups 1 to 4 */
function oneRoomScene(game: ZeldaGame): O2rArchive {
    const at = (x: number) => [{ id: 0x0095, pos: [x, 0, 0] as [number, number, number], params: 0 }];
    const files: Record<string, Uint8Array> = {
        [`${DIR}test_scene`]: sceneFile(game, { collision: `${DIR}col`, rooms: [`${DIR}room_0`] }),
        [`${DIR}col`]: collisionFile({ ...squareFloor(0, 0, 1000, 0, 0), surfaces: [0] }),
        [`${DIR}room_0`]: roomFile(game, at(0), [`${DIR}set1`, '', `${DIR}set3`, `${DIR}set4`]),
        [`${DIR}set1`]: roomFile(game, at(1)),
        [`${DIR}set3`]: roomFile(game, at(3)),
        [`${DIR}set4`]: roomFile(game, at(4)),
    };
    const bytes = zipSync(files);
    const file: InputFile = { name: 'x.o2r', size: bytes.length, read: (o, n) => bytes.slice(o, o + n) };
    return O2rArchive.open(file);
}

describe('readSceneData', () => {
    it("reads an OoT room's night and adult setups (1 to 3) apart from its main one, not its cutscenes", () => {
        const data = readSceneData(oneRoomScene('oot'), 'oot', 'test_scene');
        expect(data?.actors.get(0)?.map(a => a.x)).toEqual([0]);
        expect(data?.otherSetupActors.get(0)?.map(a => a.x)).toEqual([1, 3]);
    });

    it("keeps an MM room to its main setup", () => {
        const data = readSceneData(oneRoomScene('mm'), 'mm', 'test_scene');
        expect(data?.otherSetupActors.get(0)).toEqual([]);
    });
});
