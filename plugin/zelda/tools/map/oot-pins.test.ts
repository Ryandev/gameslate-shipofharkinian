import { evaluate, namesMatcher, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import type { Collision } from './collision.js';
import { mmExitPins } from './mm-pins.js';
import { NAMED_ENTRANCES, ootExitName, ootExitPins, ootWayTo, ootHeartPieces } from './oot-pins.js';
import type { ActorSpawn } from './scene-commands.js';

const NO_ROOMS = { vertices: new Map(), doors: [] };

const state = (over: Partial<GameState>): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'kokiri_forest',
    position: null,
    inventory: [],
    objectives: {},
    flags: {},
    ...over,
});

describe('OOT-26: what an exit is called', () => {
    it.each([
        [0x000, 'Exit to the Deku Tree'],
        [0x209, 'Exit to Kokiri Forest'],
        [0x437, "Exit to Saria's House"],
        [0x453, 'Exit to the Windmill'],
        /* a boss's door never names the boss */
        [0x40f, 'Exit to the boss'],
        [0x40b, 'Exit to the boss'],
        [0x301, 'Exit to the boss'],
        [0x00c, 'Exit to the boss'],
        [0x305, 'Exit to the boss'],
        [0x417, 'Exit to the boss'],
        [0x08d, 'Exit to the boss'],
        [0x413, 'Exit to the boss'],
        [0x41f, 'Exit to the boss'],
        [0x138, 'Exit to Hyrule Castle'],
        [0x23d, 'Exit to Hyrule Castle'],
        [0x07e, 'Exit to Guard House'],
        [0x7fff, 'Exit (back the way you came)'],
    ])('%i: %s, from the start', (entrance, label) => {
        expect(ootExitName(entrance)).toEqual({ label });
    });

    it.each([
        [0x169, 'Exit to Forest Temple'],
        [0x165, 'Exit to Fire Temple'],
        [0x010, 'Exit to Water Temple'],
        [0x082, 'Exit to Spirit Temple'],
        [0x037, 'Exit to Shadow Temple'],
        [0x41b, "Exit to Ganon's Tower"],
        [0x088, 'Exit to Ice Cavern'],
        [0x467, "Exit to Ganon's Castle"],
    ])('holds an adult place back until the skip: %s', (entrance, label) => {
        const name = ootExitName(entrance);
        expect(name.label).toBe(label);
        if (!name.revealWhen) throw new Error('named from the start');
        expect(evaluate(name.revealWhen, state({}))).toBe('unmet');
        expect(evaluate(name.revealWhen, state({ inventory: ['master_sword'] }))).toBe('met');
    });

    it('OOT-202: names the castle as what it has become on the way out of Ganon’s', () => {
        const name = ootExitName(0x23d, 'inside_ganons_castle');
        expect(name.label).toBe("Exit to Outside Ganon's Castle");
        expect(ootWayTo(0x23d, 'inside_ganons_castle')).toEqual({ opensPlace: 'outside_ganons_castle' });
        if (!name.revealWhen) throw new Error('named from the start');
        expect(evaluate(name.revealWhen, state({}))).toBe('unmet');
    });

    it('refuses an entrance to nowhere', () => {
        expect(() => ootExitName(0x6ff)).toThrow(/leads to no place/);
        expect(() => ootExitName(0x7ff8)).toThrow(/leads to no place/);
    });
});

it('OOT-26: pins an exit where its polygons are, spoiler-free only when its name is', () => {
    const col: Collision = {
        vertices: [
            { x: 0, y: 0, z: 0 },
            { x: 30, y: 3, z: 0 },
            { x: 0, y: 0, z: 60 },
        ],
        polys: [
            { type: 1, vertices: [0, 1, 2], normalY: 1 },
            { type: 2, vertices: [0, 1, 2], normalY: 1 },
        ],
        surfaces: [0, 1 << 8, 2 << 8],
        waterBoxes: [],
    };
    const pins = ootExitPins(col, [0x209, 0x169], { placeId: 'lost_woods', rooms: NO_ROOMS });
    expect(pins[0]).toEqual({
        id: 'ex_1',
        label: 'Exit to Kokiri Forest',
        opensPlace: 'kokiri_forest',
        world: [10, 1, 20],
        kind: 'exit',
        spoilerFree: true,
    });
    expect(pins[1]).toMatchObject({ id: 'ex_2', kind: 'exit', revealWhen: { has: 'master_sword' } });
    expect(pins[1]).not.toHaveProperty('spoilerFree');
});

describe('OOT-127, MM-128: two exits to one place that are one opening', () => {
    /* a path (exit 1), the river beside it (exit 2), and a way on the far side (exit 3) */
    const col: Collision = {
        vertices: [
            { x: 0, y: 0, z: 0 },
            { x: 30, y: 0, z: 0 },
            { x: 0, y: 0, z: 60 },
            { x: 30, y: -90, z: 60 },
            { x: 900, y: 0, z: 0 },
            { x: 930, y: 0, z: 0 },
            { x: 900, y: 0, z: 60 },
        ],
        polys: [
            { type: 1, vertices: [0, 1, 2], normalY: 1 },
            { type: 2, vertices: [1, 3, 2], normalY: 1 },
            { type: 3, vertices: [4, 5, 6], normalY: 1 },
        ],
        surfaces: [0, 1 << 8, 2 << 8, 3 << 8],
        waterBoxes: [],
    };
    const [RIVER_BY_LAND, RIVER_BY_WATER, WOODS] = [0xea, 0x1d9, 0x5e0];
    const pinned = (exits: number[]) => ootExitPins(col, exits, { placeId: 'hyrule_field', rooms: NO_ROOMS }).map(p => [p.id, p.label]);

    it('has one pin, on the first; one further off keeps its own', () => {
        const name = "Exit to Zora's River";
        expect(pinned([RIVER_BY_LAND, RIVER_BY_WATER, RIVER_BY_LAND])).toEqual([['ex_1', name], ['ex_3', name]]);
    });

    it('two side by side to different places keep both', () => {
        expect(pinned([RIVER_BY_LAND, WOODS, RIVER_BY_LAND]).map(([id]) => id)).toEqual(['ex_1', 'ex_2', 'ex_3']);
    });

    it('and so do the two mouths of a tunnel, which lead apart', () => {
        const ways = mmExitPins(col, [1, 2, 3], { rooms: NO_ROOMS, ownLabel: () => 'Way through' });
        expect(ways.map(p => p.id)).toEqual(['ex_1', 'ex_2', 'ex_3']);
    });
});

it("OOT-26: takes the child's shop doors off the Market once it lies in ruins", () => {
    const tri = (type: number) => ({ type, vertices: [0, 1, 2] as [number, number, number], normalY: 1 });
    const col: Collision = {
        vertices: [
            { x: 0, y: 0, z: 0 },
            { x: 3, y: 0, z: 0 },
            { x: 0, y: 0, z: 3 },
        ],
        polys: [1, 2, 3, 4].map(tri),
        surfaces: [0, 1 << 8, 2 << 8, 3 << 8, 4 << 8],
        waterBoxes: [],
    };
    const exits = [0x033, 0x138, 0x171, 0x530];
    const shown = (placeId: string, isAdult: boolean) =>
        ootExitPins(col, exits, { placeId, rooms: NO_ROOMS })
            .filter(p => !p.hiddenWhen || evaluate(p.hiddenWhen, state({ flags: { is_adult: isAdult } })) !== 'met')
            .map(p => p.label);
    const left = (castle: string) => ['Exit to Market Entrance', castle, 'Exit to Temple of Time Courtyard'];
    expect(shown('market', false)).toEqual([...left('Exit to Hyrule Castle'), 'Exit to Happy Mask Shop']);
    expect(shown('market', true)).toEqual(left("Exit to Outside Ganon's Castle"));
    expect(shown('back_alley', true)).toHaveLength(4);
});

describe('OOT-27: a Piece of Heart lying in the open', () => {
    const item = (params: number, x = 0, id = 0x15): ActorSpawn => ({ id, x, y: 1, z: 2, rotX: 0, rotZ: 0, params });
    const SCENE = 0x60;
    const inRoom = (...spawns: ActorSpawn[]) => new Map([[0, spawns]]);

    it("goes once its flag is set, in that scene's word", () => {
        const [pin, ...rest] = ootHeartPieces(SCENE, [inRoom(item(0x1e06, 7), item(0x1e03), item(0x1e06, 0, 0x16))]);
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id: 'heart_c30', label: 'Piece of Heart', world: [7, 1, 2], kind: 'poi' });
        if (!pin?.collectedBy) throw new Error('untracked');
        const collect = new Array<number>(0x65 * 4).fill(0);
        expect(evaluate(pin.collectedBy, state({ flagSets: { collect } }))).toBe('unmet');
        collect[SCENE * 4 + 3] = 0x40;
        expect(evaluate(pin.collectedBy, state({ flagSets: { collect } }))).toBe('met');
    });

    it('is one pin when both ages see it, and pins one only an adult finds', () => {
        const pins = ootHeartPieces(SCENE, [inRoom(item(0x0106)), inRoom(item(0x0106, 3), item(0x1406))]);
        expect(pins.map(p => p.id)).toEqual(['heart_c1', 'heart_c20']);
        /* where the child sees it */
        expect(pins[0]?.world).toEqual([0, 1, 2]);
    });

    it('is untracked with a flag the save never keeps', () => {
        const pins = ootHeartPieces(SCENE, [inRoom(item(0x0006), item(0x0006, 9), item(0x2006, 5)), inRoom(item(0x0006))]);
        expect(pins.map(p => [p.world[0], p.collectedBy])).toEqual([
            [0, undefined],
            [9, undefined],
            [5, undefined],
        ]);
    });

    it("is no pin where Link never meets it: Gerudo's Fortress as a child", () => {
        const GERUDOS_FORTRESS = 0x5d;
        const rooms = [inRoom(item(0x0106), item(0x0206))];
        expect(ootHeartPieces(GERUDOS_FORTRESS, rooms).map(p => p.id)).toEqual(['heart_c2']);
    });
});

describe('OOT-162: where a way out leads', () => {
    it.each([0x7ff9, 0x7fff])('OOT-204: %i goes back to the map the player tapped in from, for the game keeps no place', entrance =>
        expect(ootWayTo(entrance, 'bazaar')).toEqual({ backTo: 'came-from' }));

    it.each([
        [0x0db, 'kakariko_village'],
        [0x169, 'forest_temple'],
        [0x40f, 'deku_tree_boss'],
        [0x07e, 'market_guard_house'],
        /* back wherever Link came from */
        /* OOT-187: each Kokiri's house, and the stable, is a place of its own */
        [0x09c, 'twins_house'],
        [0x0c9, 'kokiri_houses'],
        [0x433, 'midos_house'],
        [0x437, 'sarias_house'],
        [0x2f9, 'lon_lon_stable'],
        /* OOT-188: so is each potion shop */
        [0x388, 'market_potion_shop'],
        [0x384, 'potion_shop'],
        [0x3ec, 'potion_shop'],
        [0x2a2, 'market'],
        /* the ranch's house and tower, or the grave's floor of the windmill's place: the map wouldn't
         * say which the door leads to */
        [0x04f, undefined],
        [0x44f, undefined],
    ])('%i: %s', (entrance, opensPlace) =>
        expect(ootWayTo(entrance, 'hyrule_field')).toEqual(opensPlace === undefined ? {} : { opensPlace }));

    it.each([
        [0x453, 'kakariko_village', 'windmill_dampes_grave'],
        [0x315, 'zoras_fountain', 'great_fairys_fountain'],
        [0x486, 'gerudos_fortress', 'thieves_hideout'],
        /* the temple's hands, from the sand and from inside */
        [0x3f0, 'desert_colossus', 'spirit_temple'],
        [0x1e1, 'spirit_temple', 'desert_colossus'],
        [0x1e9, 'spirit_temple', 'desert_colossus'],
    ])('%i from %s: %s, in parts that a door may not reach, so only its area', (entrance, from, area) =>
        expect(ootWayTo(entrance, from)).toEqual({ area }));

    it("is the castle, or what stands there once Link has come out of Ganon's", () => {
        expect(ootWayTo(0x138, 'castle_courtyard')).toEqual({ opensPlace: 'hyrule_castle' });
        expect(ootWayTo(0x23d, 'inside_ganons_castle')).toEqual({ opensPlace: 'outside_ganons_castle' });
    });

    it('is the way in at the temple’s feet, both ways', () => {
        expect(ootWayTo(0x082, 'desert_colossus')).toEqual({ opensPlace: 'spirit_temple' });
        expect(ootWayTo(0x123, 'spirit_temple')).toEqual({ opensPlace: 'desert_colossus' });
    });

    it('OOT-188: is a potion shop whose name no other, not yet visited, keeps back', () => {
        const shops = [0x384, 0x388, 0x072].map(e => ootExitName(e).label);
        expect(new Set(shops).size).toBe(3);
        for (const shop of shops) {
            const others = shops.filter(s => s !== shop).map(s => s.replace('Exit to ', ''));
            expect(namesMatcher(others)(shop)).toBe(false);
        }
    });

    it('is nothing for a way back into the place itself', () => expect(ootWayTo(0x0db, 'kakariko_village')).toEqual({}));

    it("is two pins at the market's way to the castle, one for each of Link's ages", () => {
        const col: Collision = {
            vertices: [
                { x: 0, y: 0, z: 0 },
                { x: 3, y: 0, z: 0 },
                { x: 0, y: 0, z: 3 },
            ],
            polys: [{ type: 1, vertices: [0, 1, 2], normalY: 1 }],
            surfaces: [0, 1 << 8],
            waterBoxes: [],
        };
        const seen = (isAdult: boolean) =>
            ootExitPins(col, [0x138], { placeId: 'market', rooms: NO_ROOMS })
                .filter(p => p.hiddenWhen && evaluate(p.hiddenWhen, state({ flags: { is_adult: isAdult } })) === 'unmet')
                .map(p => [p.id, p.label, p.opensPlace]);
        expect(seen(false)).toEqual([['ex_1', 'Exit to Hyrule Castle', 'hyrule_castle']]);
        expect(seen(true)).toEqual([['ex_1_grown', "Exit to Outside Ganon's Castle", 'outside_ganons_castle']]);
    });

    it('is known for every entrance with words of its own but those', () => {
        const silent = [...NAMED_ENTRANCES.keys()].filter(e => Object.keys(ootWayTo(e, 'market')).length === 0);
        expect(silent.sort((a, b) => a - b)).toEqual([
            0x04f, 0x44f, 0x5d0,
        ]);
    });
});
