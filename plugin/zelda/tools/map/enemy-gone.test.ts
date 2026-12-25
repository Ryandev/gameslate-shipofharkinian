import { describe, expect, it } from 'vitest';
import { mmEnemyGoneWhen, ootEnemyGoneWhen } from './enemy-gone.js';
import { roomPins } from './room-pins.js';
import type { ActorSpawn } from './scene-commands.js';

const actor = (id: number, params = 0, x = 0, z = 0): ActorSpawn => ({ id, x, y: 5, z, rotX: 0, rotZ: 0, params });

describe('ootEnemyGoneWhen: when an enemy pin is gone, by the game’s spawn rules', () => {
    const clear = (room: number) => ({ bit: { set: 'clears', index: 5 * 4 + (room >> 3), mask: 1 << (room & 7) } });
    const sw = (flag: number) => ({ bit: { set: 'switches', index: 5 * 4 + (flag >> 3), mask: 1 << (flag & 7) } });

    it.each([
        ['a Stalfos (an enemy-category actor): its room cleared', actor(0x0002), clear(3)],
        ['an Iron Knuckle with switch flag 0x1A: that flag', actor(0x0113, (0x1a << 8) | 0x02), sw(0x1a)],
        ['an Iron Knuckle with no switch flag: its room cleared', actor(0x0113, (0xff << 8) | 0x02), clear(3)],
        ['Nabooru (Iron Knuckle params 0, no flag): never', actor(0x0113, 0xff00), undefined],
        ['an Iron Knuckle with a temporary flag (0x25): never, it isn’t saved', actor(0x0113, (0x25 << 8) | 0x02), undefined],
        ['a Blade Trap (not an enemy-category actor): never', actor(0x0080), undefined],
        ['a Leever (ACTORCAT_MISC): never', actor(0x001c), undefined],
        ['Dark Link: never', actor(0x0033), undefined],
        ['a Flying Pot: never', actor(0x011d), undefined],
        ['a Skullwalltula: never', actor(0x0095), undefined],
    ])('%s', (_, a, want) => {
        expect(ootEnemyGoneWhen(5, 3, a)).toEqual(want);
    });

    it('OOT-05: puts the condition on the OoT enemy pin, and none on an NPC', () => {
        const pins = roomPins({
            hidesRooms: false,
            game: 'oot',
            sceneKey: 'S',
            sceneNum: 5,
            actors: new Map([[3, [actor(0x0002), actor(0x0113, (0x1a << 8) | 0x02, 300)]]]),
            otherSetupActors: new Map(),
            rooms: [3],
            inBounds: () => true,
        });
        expect(pins.map(p => [p.label, p.hiddenWhen])).toEqual([
            ['Stalfos', clear(3)],
            ['Iron Knuckle', sw(0x1a)],
        ]);
    });
});

/* MM-29 */
describe('mmEnemyGoneWhen: when an enemy pin is gone, by the game’s spawn rules', () => {
    const at = (set: string, start: number, flag: number) => ({
        bit: { set, index: start + (flag >> 3), mask: 1 << (flag & 7) },
    });
    const clear = (room: number, scene = 0x21) => at('clears', scene * 4, room);
    const sw = (flag: number) => at('switches', 0x21 * 8, flag);
    const woodfallCleared = { bit: { set: 'weekEvents', index: 20, mask: 0x02 } };

    it.each([
        ['a Deku Baba (an enemy-category actor): its room cleared', actor(0x0033), clear(10)],
        ['the same with the id’s rotation flags set', actor(0x8033), clear(10)],
        ['a Gekko (ACTORCAT_BOSS, its Init asks)', actor(0x0007), clear(10)],
        ['a Mad Jelly & Gekko (likewise)', actor(0x0065), clear(10)],
        ['a Wolfos (ACTORCAT_PROP, its Init asks)', actor(0x00ec), clear(10)],
        ['a Blade Trap (ACTORCAT_PROP): never', actor(0x0103), undefined],
        ['a Skullwalltula (ACTORCAT_NPC): never', actor(0x0050), undefined],
        ['an enemy its room keeps (actor 0x009f): never', actor(0x009f), undefined],
        ['the Pirate Leader: never', actor(0x00fa), undefined],
        ['a Gerudo Pirate: never', actor(0x021e), undefined],
        ['another it keeps (actor 0x017a): never', actor(0x017a), undefined],
        ['a Flying Pot: never', actor(0x008d), undefined],
        ['a Big Octo with the last flag the save keeps', actor(0x01a8, 0x3f), { any: [woodfallCleared, sw(0x3f)] }],
        ['a Big Octo with the first it drops', actor(0x01a8, 0x40), woodfallCleared],
        ['Igos du Ikana (ACTORCAT_BOSS): never', actor(0x0115), undefined],
        ['a Big Octo with a switch flag: that flag, or Woodfall cleared', actor(0x01a8, 0x2a), {
            any: [woodfallCleared, sw(0x2a)],
        }],
        ['a Big Octo with none: Woodfall cleared', actor(0x01a8, 0xff), woodfallCleared],
        ['a Big Octo with a flag the save drops: Woodfall cleared', actor(0x01a8, 0x45), woodfallCleared],
        ['an Eyegore with a switch flag of its own: that, or its room', actor(0x0184, 0x1c << 6), {
            any: [clear(10), sw(0x1c)],
        }],
        ['a Fighter Pirate likewise', actor(0x021d, (0x0b << 6) | 0x3f), { any: [clear(10), sw(0x0b)] }],
        ['a Skulltula likewise', actor(0x0024, 0x04), { any: [clear(10), sw(0x04)] }],
        ['a Big Poe likewise', actor(0x0208, 0x0103), { any: [clear(10), sw(0x01)] }],
        ['an Eyegore with none: its room', actor(0x0184, 0x7f << 6), clear(10)],
        ['a Skulltula with none: its room', actor(0x0024, 0x3f), clear(10)],
        ['an Eyegore with a flag the save drops: its room', actor(0x0184, 0x45 << 6), clear(10)],
        ['Captain Keeta: beaten', actor(0x028f), { bit: { set: 'weekEvents', index: 23, mask: 0x04 } }],
    ])('MM-29: %s', (_, a, want) => {
        expect(mmEnemyGoneWhen(0x21, 10, a)).toEqual(want);
    });

    it('MM-29: the inverted temple keeps its own cleared rooms, and spring shares the winter’s', () => {
        expect(mmEnemyGoneWhen(0x18, 3, actor(0x0033))).toEqual(clear(3, 0x18));
        expect(mmEnemyGoneWhen(0x5a, 3, actor(0x0033))).toEqual(clear(3, 0x50));
    });

    it('MM-29: puts the condition on the enemy pin, and none on a chest or a person', () => {
        const pins = roomPins({
            hidesRooms: false,
            game: 'mm',
            sceneKey: 'S',
            sceneNum: 0x21,
            actors: new Map([[10, [actor(0x0033), actor(0x0006, 5, 300), actor(0x0103, 0, 600)]]]),
            otherSetupActors: new Map(),
            rooms: [10],
            inBounds: () => true,
        });
        expect(pins.map(p => [p.label, p.hiddenWhen])).toEqual([
            ['Deku Baba', clear(10)],
            ['Chest', undefined],
            ['Blade Trap', undefined],
        ]);
    });
});
