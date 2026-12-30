import { evaluate, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { decodeSohSnapshot } from './decode.js';
import { escapeDoor } from './escape.js';
import { sohSnapshot } from './fixtures/snapshots.js';
import { OOT_SCENE_IDS } from './ids.js';

const sceneOf = (id: string) => Number(Object.entries(OOT_SCENE_IDS).find(([, place]) => place === id)?.[0]);
const at = (place: string, entranceIndex?: number): GameState =>
    decodeSohSnapshot({ ...sohSnapshot(), linkAge: 0, sceneNum: sceneOf(place), ...(entranceIndex === undefined ? {} : { entranceIndex }) });
const legs = (state: GameState) => Object.keys(state.flags).filter(f => f.startsWith('escape_leg_'));

describe('OOT-203: the run down the falling tower', () => {
    it.each([
        ['ganons_tower_exterior', 0x43f, 1],
        ['ganons_tower_exterior', 0x4ba, 1],
        ['ganons_tower_collapse', 0x179, 2],
        ['ganons_tower_exterior', 0x32c, 3],
        ['ganons_tower_collapse', 0x256, 4],
        ['ganons_tower_collapse', 0x3e4, 8],
        ['ganons_castle_collapse', 0x56c, 9],
    ])('%s come into by %i is leg %i', (place, entrance, leg) => {
        expect(legs(at(place, entrance))).toEqual([`escape_leg_${leg}`]);
    });

    it('is no leg anywhere else, nor where the way in isn’t sent', () => {
        expect(legs(at('kokiri_forest', 0x43f))).toEqual([]);
        expect(legs(at('ganons_tower_collapse'))).toEqual([]);
        expect(legs(at('ganons_tower_collapse', 0x209))).toEqual([]);
    });

    it('shows the next leg’s doors on the map its way on opens', () => {
        const stairs = escapeDoor(0x1b5);
        if (!stairs) throw new Error('no door');
        expect(evaluate(stairs.hiddenWhen, at('ganons_tower_collapse', 0x179))).not.toBe('met');
        expect(evaluate(stairs.hiddenWhen, at('ganons_tower_exterior', 0x43f))).toBe('met');
    });

    it('hides a door while Link is on another leg, and none where the leg isn’t known', () => {
        const stairs = escapeDoor(0x32c);
        if (!stairs) throw new Error('no door');
        expect(stairs.way).toBe('down');
        expect(evaluate(stairs.hiddenWhen, at('ganons_tower_collapse', 0x179))).not.toBe('met');
        expect(evaluate(stairs.hiddenWhen, at('ganons_tower_collapse', 0x1b5))).toBe('met');
        expect(evaluate(stairs.hiddenWhen, at('ganons_tower_collapse'))).not.toBe('met');
    });

    it('knows no other door', () => expect(escapeDoor(0x209)).toBeUndefined());
});
