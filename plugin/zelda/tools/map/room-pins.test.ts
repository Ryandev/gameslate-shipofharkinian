import { isPinCollected, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { DUNGEON_ITEMS_SET } from '../../live.js';
import { classifyActor, roomPins } from './room-pins.js';
import type { ActorSpawn } from './scene-commands.js';

const actor = (id: number, params = 0, x = 0, z = 0): ActorSpawn => ({ id, x, y: 5, z, rotX: 0, rotZ: 0, params });
const label = (game: 'oot' | 'mm', a: ActorSpawn, scene = 'S') => classifyActor(game, scene, a);

describe('classifyActor', () => {
    it("labels OoT chests by their item and keeps the chest's flag", () => {
        /* En_Box params: item << 5 | flag */
        expect(label('oot', actor(0x000a, (0x3f << 5) | 7))).toEqual({
            label: 'Boss Key Chest',
            kind: 'objective',
            spoilerFree: false,
            chestFlag: 7,
        });
    });

    it.each([
        ['oot', 0x000a, 0x48],
        ['mm', 0x0006, 0x01],
    ] as const)('pins a %s chest whose item the table does not name as a Chest, with its flag', (game, id, gi) => {
        /* a Recovery Heart chest (OoT GI 0x48) or a Green Rupee one (MM GI 0x01): checks too */
        expect(label(game, actor(id, (gi << 5) | 4))).toEqual({
            label: 'Chest',
            kind: 'poi',
            spoilerFree: false,
            chestFlag: 4,
        });
    });

    it("gives an OoT Gold Skulltula its token's flag, and a plain one none", () => {
        expect(label('oot', actor(0x0095, 0xad02))?.gsFlag).toEqual({ index: 0x0c, mask: 0x02 });
        expect(label('oot', actor(0x0095, 0xad00))).toEqual({
            label: 'Gold Skulltula',
            kind: 'poi',
            spoilerFree: false,
        });
        expect(label('oot', actor(0x0095, 0x0002))?.label).toBe('Skullwalltula');
    });

    it('tells OoT variants apart by their params', () => {
        /* En_Firefly types 0 and 1 burn, 2 and 3 are plain, 4 is ice */
        expect(label('oot', actor(0x0013, 0))?.label).toBe('Fire Keese');
        expect(label('oot', actor(0x0013, 1))?.label).toBe('Fire Keese');
        expect(label('oot', actor(0x0013, 2))?.label).toBe('Keese');
        expect(label('oot', actor(0x0013, 0x8003))?.label).toBe('Keese');
        expect(label('oot', actor(0x0013, 4))?.label).toBe('Ice Keese');
        expect(label('oot', actor(0x0188, 0))).toEqual({
            label: 'Cursed Rich Man',
            kind: 'npc',
            spoilerFree: true,
        });
        expect(label('oot', actor(0x0188, 5))?.label).toBe('Cursed Son');
        /* En_Go2 GoronType is params & 0x1F; type 2 is Biggoron */
        expect(label('oot', actor(0x01ae, (5 << 10) | 2))?.label).toBe('Biggoron');
        expect(label('oot', actor(0x01ae, 7))?.label).toBe('Goron');
        expect(label('oot', actor(0x0025, 0xfe))?.label).toBe('Dinolfos');
        expect(label('oot', actor(0x0090, 0xff))?.label).toBe('Gibdo');
        expect(label('oot', actor(0x01af, 1))?.label).toBe('White Wolfos');
        expect(label('oot', actor(0x0054, 0))).toBeUndefined();
        expect(label('oot', actor(0x0054, 1))?.label).toBe('Armos');
    });

    it("reads an MM actor's id under its rotation flags", () => {
        expect(label('mm', actor(0x0223 | 0x4000))).toEqual({
            label: 'Owl Statue',
            kind: 'entry',
            spoilerFree: true,
        });
        expect(label('mm', actor(0x01b0 | 0x2000))?.label).toBe('Stray Fairy');
        expect(label('mm', actor(0x000c, 0))?.label).toBe('Fire Keese');
        expect(label('mm', actor(0x000c, 1))?.label).toBe('Keese');
        expect(label('mm', actor(0x000c, 2))?.label).toBe('Keese');
        expect(label('mm', actor(0x000c, 4))?.label).toBe('Ice Keese');
    });

    it("names South Clock Town's two rupee chests", () => {
        const red = actor(0x0006, 0x04 << 5);
        expect(label('mm', red, 'Z2_CLOCKTOWER')?.label).toBe('Red Rupee Chest (Straw Roof)');
        expect(label('mm', red, 'Z2_TOWN')?.label).toBe('Red Rupee Chest (20)');
    });
});

describe('roomPins', () => {
    const actors = new Map([
        [0, [actor(0x0013, 2, 0, 0), actor(0x0013, 2, 10, 10), actor(0x0013, 2, 100, 0)]],
        [1, [actor(0x0002, 0, 5000, 0), actor(0x0002, 0, 50, 0), actor(0x7fff)]],
    ]);
    const pins = roomPins({
        hidesRooms: false,
        game: 'oot',
        sceneKey: 'S',
        sceneNum: 0x05,
        actors,
        otherSetupActors: new Map(),
        rooms: [0, 1, 2],
        inBounds: x => x < 1000,
    });

    it("pins each room's actors by room and list index, leaving out those off the map", () => {
        expect(pins.map(p => [p.id, p.label, p.world])).toEqual([
            ['act_r0_0', 'Keese', [0, 5, 0]],
            ['act_r0_2', 'Keese', [100, 5, 0]],
            ['act_r1_1', 'Stalfos', [50, 5, 0]],
        ]);
    });

    it("pins two OoT chests side by side, since each has a flag of its own", () => {
        const chests = [actor(0x000a, (0x3f << 5) | 1), actor(0x000a, (0x3f << 5) | 2, 4)];
        const pins = roomPins({
            hidesRooms: false,
            game: 'oot',
            sceneKey: 'S',
            sceneNum: 5,
            actors: new Map([[0, chests]]),
            otherSetupActors: new Map(),
            rooms: [0],
            inBounds: () => true,
        });
        expect(pins.map(p => p.id)).toEqual(['chest_1', 'chest_2']);
    });

    /* the game keeps a collectible flag for a chest that gives a thing once ever: its x rotation as
     * a plain number, >> 7 of the raw word (EnBox_Init). A chest of rupees has none, and a heart's
     * whose rotation is a real angle has none to read */
    it.each([
        ['a Piece of Heart', 0x4006, 0x0c, 10 << 7, 10],
        ['a bottle', 0x4006, 0x5a, 31 << 7, 31],
        ['rupees', 0x4006, 0x04, 10 << 7, undefined],
        ['a Piece of Heart, turned', 0x0006, 0x0c, 10 << 7, undefined],
        ['a Piece of Heart, with no flag', 0x4006, 0x0c, 0, undefined],
        ['a Piece of Heart, past the saved word', 0x4006, 0x0c, 0x20 << 7, undefined],
    ])("MM-26: a chest of %s: its lasting flag", (_what, id, item, rotX, lasting) => {
        const [pin] = roomPins({
            hidesRooms: false,
            game: 'mm',
            sceneKey: 'S',
            sceneNum: 5,
            actors: new Map([[0, [{ ...actor(id, (item << 5) | 3), rotX }]]]),
            otherSetupActors: new Map(),
            rooms: [0],
            inBounds: () => true,
        });
        const opened = { bit: { set: 'chests', index: 5 * 4, mask: 0x08 } };
        const kept = (flag: number) => ({
            bit: { set: 'collect', index: 5 * 4 + (flag >> 3), mask: 1 << (flag & 7) },
        });
        expect(pin?.id).toBe('chest_3');
        expect(pin?.collectedBy).toEqual(
            lasting === undefined ? opened : { any: [opened, kept(lasting)] },
        );
    });

    /* contract 4: chests and tokens are collected by a flag-set condition, and named by their
     * flag so the check notes can find them */
    it.each([
        [
            'an OoT chest',
            'oot',
            actor(0x000a, (0x3f << 5) | 9),
            'chest_9',
            { bit: { set: 'chests', index: 5 * 4 + 1, mask: 0x02 } },
        ],
        [
            'an MM chest',
            'mm',
            actor(0x0006, (0x04 << 5) | 3),
            'chest_3',
            { bit: { set: 'chests', index: 5 * 4 + 0, mask: 0x08 } },
        ],
        [
            'an OoT Gold Skulltula',
            'oot',
            actor(0x0095, 0xad02),
            'gs_12_2',
            { bit: { set: 'gs', index: 12, mask: 0x02 } },
        ],
    ] as const)('pins %s by its flag', (_what, game, a, id, collectedBy) => {
        const one = (spawns: ActorSpawn[]) =>
            roomPins({
                hidesRooms: false,
                game,
                sceneKey: 'S',
                sceneNum: 5,
                actors: new Map([[0, spawns]]),
                otherSetupActors: new Map(),
                rooms: [0],
                inBounds: () => true,
            });
        expect(one([a])).toMatchObject([{ id, collectedBy }]);
        expect(one([a])[0]).not.toHaveProperty('chestFlag');
        /* the same flag again beside it is the one pin; far off, its own id */
        expect(one([a, { ...a, x: a.x + 5 }]).map(p => p.id)).toEqual([id]);
        expect(one([a, { ...a, x: 500 }]).map(p => p.id)).toEqual([id, `${id}_act_r0_1`]);
    });

    it('OOT-121: a chest that holds a Piece of Heart in another setup is named by it', () => {
        const holding = (item: number) => actor(0x000a, (item << 5) | 3);
        const named = (main: number, other: number) =>
            roomPins({
                game: 'oot',
                sceneKey: 'S',
                sceneNum: 5,
                actors: new Map([[0, [holding(main)]]]),
                otherSetupActors: new Map([[0, [holding(other)]]]),
                rooms: [0],
                inBounds: () => true,
                hidesRooms: false,
            }).map(p => [p.id, p.label, p.kind]);
        const heart = ['chest_3', 'Piece of Heart Chest', 'objective'];
        expect(named(0x1f, 0x3e)).toEqual([heart]);
        expect(named(0x3e, 0x1f)).toEqual([heart]);
    });

    it("pins the chests and tokens of a room's other setups once, and none of their creatures", () => {
        const chest = (flag: number, x: number) => actor(0x000a, (0x48 << 5) | flag, x);
        const nightToken = actor(0x0095, 0xb104, 300);
        const pins = roomPins({
            hidesRooms: false,
            game: 'oot',
            sceneKey: 'S',
            sceneNum: 0x52,
            actors: new Map([[0, [chest(1, 0)]]]),
            /* the main setup's chest again (moved), a night token placed in two setups, a
             * Stalfos, one off the map */
            otherSetupActors: new Map([
                [
                    0,
                    [
                        chest(1, 40),
                        nightToken,
                        { ...nightToken, x: 320 },
                        actor(0x0002, 0, 500),
                        chest(2, 5000),
                    ],
                ],
            ]),
            rooms: [0],
            inBounds: x => x < 1000,
        });
        expect(pins.map(p => [p.id, p.label, p.world[0]])).toEqual([
            ['chest_1', 'Chest', 0],
            ['gs_16_4', 'Gold Skulltula', 300],
        ]);
        expect(pins[1]?.collectedBy).toEqual({ bit: { set: 'gs', index: 16, mask: 4 } });
    });
});

/* the Song of Time shuts these chests again and leaves what was in them, as the lists say (MM-84) */
describe('MM-71: a temple’s Dungeon Map and Compass chests are ticked by its own being held', () => {
    const [SNOWHEAD, SNOWHEAD_ITEMS, WOODFALL_ITEMS] = [0x21, 1, 0];
    const pinOf = (gi: number) => {
        const [found] = roomPins({
            game: 'mm',
            sceneKey: 'S',
            sceneNum: SNOWHEAD,
            actors: new Map([[0, [actor(0x0006, (gi << 5) | 9)]]]),
            otherSetupActors: new Map(),
            rooms: [0],
            hidesRooms: true,
            inBounds: () => true,
        });
        if (!found) throw new Error('no pin');
        return found;
    };
    const holding = (temple: number, bits: number, variant = 'vanilla'): GameState => {
        const items = [0, 0, 0, 0];
        items[temple] = bits;
        return {
            phase: 'in_stage',
            provenance: { source: 'ram', asOf: 0 },
            locationId: 'woodfall_temple',
            position: null,
            objectives: {},
            inventory: [],
            flags: {},
            variant,
            flagSets: { [DUNGEON_ITEMS_SET]: items },
        };
    };

    it.each([
        ['Dungeon Map Chest', 0x3e, 0x04],
        ['Compass Chest', 0x3f, 0x02],
    ])('%s', (name, gi, bit) => {
        const pin = pinOf(gi);
        expect([pin.id, pin.label]).toEqual(['chest_9', name]);
        const ticked = (state: GameState) => isPinCollected(pin, [], state);
        expect(ticked(holding(SNOWHEAD_ITEMS, bit))).toBe(true);
        expect(ticked(holding(SNOWHEAD_ITEMS, 0x07 & ~bit))).toBe(false);
        expect(ticked(holding(WOODFALL_ITEMS, 0x07))).toBe(false);
        /* a randomizer's may be anywhere (MM-50) */
        expect(ticked(holding(SNOWHEAD_ITEMS, bit, 'unsupported'))).toBe(false);
    });
});
