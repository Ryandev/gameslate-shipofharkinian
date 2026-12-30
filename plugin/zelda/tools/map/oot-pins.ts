import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { escapeDoor, type EscapeDoor } from '../../../ship-of-harkinian/escape.js';
import { TIME_SKIPPED } from '../../../ship-of-harkinian/catalogue/reveals.js';
import { ootCollectedBy } from '../../live.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { Collision } from './collision.js';
import { exitPins, type ExitName, type WayOutRooms, type WayTo } from './exit-pins.js';
import { onePinEach, SAVED_COLLECT_FLAGS } from './oot-spawn-pins.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * Ocarina of Time pins read from the scene itself: its exits, and the Pieces of Heart lying in the
 * open (those in chests are pinned as chests).
 */

/*
 * The place each entrance number leads to, for the entrances the scenes' exits name (the first of
 * each group of four: the game adds the age and the time of day itself). Numbers only, which place
 * each means (ids commit: the core's data-licensing.md, 2026-12-06), read from Ship of Harkinian
 * 9.1.2's soh/include/tables/entrance_table.h; entrances.test.ts compares every row with it.
 */
export const ENTRANCES: Readonly<Record<string, readonly number[]>> = {
    deku_tree: [0x000, 0x252],
    dodongos_cavern: [0x004, 0x0c5],
    jabu_jabu: [0x028, 0x407],
    forest_temple: [0x169, 0x24e],
    fire_temple: [0x165, 0x175],
    water_temple: [0x010, 0x423],
    spirit_temple: [0x082, 0x2f5, 0x3f0, 0x3f4],
    shadow_temple: [0x037, 0x2b6],
    bottom_of_the_well: [0x098],
    ice_cavern: [0x088],
    gerudo_training_ground: [0x008],
    thieves_hideout: [
        0x486, 0x48a, 0x48e, 0x492, 0x496, 0x49a, 0x49e, 0x4a2, 0x4a6, 0x4aa, 0x4ae, 0x4b2, 0x570,
    ],
    inside_ganons_castle: [0x467, 0x534],
    ganons_tower: [0x41b],
    kokiri_forest: [0x209, 0x20d, 0x211, 0x266, 0x26a, 0x286, 0x33c, 0x443, 0x447],
    links_house: [0x272],
    kokiri_shop: [0x0c1],
    lost_woods: [0x11e, 0x1a9, 0x4d6, 0x4da, 0x4de, 0x5e0],
    sacred_forest_meadow: [0x0fc, 0x215],
    hyrule_field: [
        0x17d, 0x181, 0x185, 0x189, 0x18d, 0x1f9, 0x1fd, 0x28a, 0x28e, 0x292, 0x311,
    ],
    lon_lon_ranch: [0x157, 0x378, 0x42f, 0x5d4],
    market_entrance: [0x033, 0x26e, 0x276],
    market: [0x0b1, 0x1d1, 0x1d5, 0x25a, 0x25e, 0x262, 0x29e, 0x2a2, 0x3bc],
    back_alley: [0x067, 0x0ad, 0x29a, 0x38c, 0x3c0],
    back_alley_house: [0x43b],
    dog_lady_house: [0x398],
    bazaar: [0x0b7, 0x52c],
    potion_shop: [0x384, 0x3ec],
    market_potion_shop: [0x388],
    bombchu_shop: [0x528],
    bombchu_bowling: [0x507],
    happy_mask_shop: [0x530],
    treasure_box_shop: [0x063],
    shooting_gallery: [0x03b, 0x16d],
    temple_of_time_exterior: [0x171, 0x472],
    temple_of_time: [0x053],
    castle_courtyard: [0x07a, 0x296],
    castle_courtyard_zelda: [0x400],
    kakariko_village: [
        0x0db, 0x191, 0x195, 0x2a6, 0x345, 0x349, 0x34d, 0x351, 0x44b, 0x4ee, 0x4ff, 0x5dc,
    ],
    kakariko_houses: [0x2fd],
    impas_house: [0x39c, 0x5c8],
    house_of_skulltula: [0x550],
    grannys_potion_shop: [0x072],
    graveyard: [0x0e4, 0x205, 0x355, 0x359, 0x35d, 0x361, 0x50b],
    gravekeepers_hut: [0x30d],
    grave_fairys_fountain: [0x04b],
    redead_grave: [0x31c],
    royal_familys_tomb: [0x02d],
    death_mountain_trail: [0x13d, 0x1b9, 0x1bd, 0x242],
    death_mountain_crater: [0x147, 0x246, 0x24a],
    goron_city: [0x14d, 0x1c1, 0x3fc, 0x4e2],
    goron_shop: [0x37c],
    great_fairys_fountain: [0x315, 0x371, 0x4be, 0x4c2, 0x578, 0x588],
    zoras_river: [0x0ea, 0x19d, 0x1d9, 0x1dd],
    zoras_domain: [0x108, 0x1a1, 0x328, 0x3c4],
    zoras_fountain: [0x221, 0x225, 0x3d4],
    zora_shop: [0x380],
    lake_hylia: [0x102, 0x219, 0x21d, 0x309, 0x3cc, 0x560],
    lakeside_laboratory: [0x043],
    fishing_pond: [0x45f],
    gerudo_valley: [0x117, 0x22d, 0x3d0],
    carpenters_tent: [0x3a0],
    gerudos_fortress: [
        0x129, 0x231, 0x235, 0x239, 0x2aa, 0x2ba, 0x2be, 0x2c2, 0x2c6, 0x2d2, 0x2d6, 0x2da, 0x2de,
        0x3a4, 0x3a8, 0x3ac,
    ],
    haunted_wasteland: [0x130, 0x365],
    desert_colossus: [0x123, 0x1e1, 0x1e5, 0x1e9],
    kokiri_houses: [0x0c9],
    twins_house: [0x09c],
    midos_house: [0x433],
    sarias_house: [0x437],
    market_guard_house: [0x07e],
    lon_lon_stable: [0x2f9],
    /* the castle, or what stands there when Link is grown: the entrance is the same */
    hyrule_castle: [0x138, 0x23d],
    /* the climb down as the tower falls, and what waits below: `escapeDoor` says which way each goes */
    ganons_tower_exterior: [0x1c9, 0x32c, 0x330, 0x334, 0x4ba, 0x51c, 0x524],
    ganons_castle_collapse: [0x56c],
    ganons_tower_collapse: [0x134, 0x179, 0x1b5, 0x256, 0x3dc, 0x3e0, 0x3e4, 0x4b6],
    ganon_boss: [0x517],
};

/* The doors not named as the map they open (OOT-202): each says which part of it, or keeps a boss or the end back. */
export const NAMED_ENTRANCES: ReadonlyMap<number, string> = new Map([
    [0x44f, 'the grave under the Graveyard'],
    [0x453, 'the Windmill'],
    [0x04f, "Talon's House"],
    [0x5d0, 'the ranch tower'],
    ...[0x40f, 0x40b, 0x301, 0x00c, 0x305, 0x417, 0x08d, 0x413, 0x41f].map(
        (e): [number, string] => [e, 'the boss'],
    ),
]);

/* the place each of those leads to, as ENTRANCES files the rest */
export const NAMED_ENTRANCE_PLACES: Readonly<Record<string, readonly number[]>> = {
    windmill_dampes_grave: [0x44f, 0x453],
    lon_lon_buildings: [0x04f, 0x5d0],
    deku_tree_boss: [0x40f],
    dodongos_cavern_boss: [0x40b],
    jabu_jabu_boss: [0x301],
    forest_temple_boss: [0x00c],
    fire_temple_boss: [0x305],
    water_temple_boss: [0x417],
    spirit_temple_boss: [0x08d],
    shadow_temple_boss: [0x413],
    ganondorf_boss: [0x41f],
};

/* named only once Link has grown up, as their chapters are (OOT-20, OOT-25) */
const ADULT_PLACES: ReadonlySet<string> = new Set([
    'forest_temple',
    'fire_temple',
    'water_temple',
    'shadow_temple',
    'spirit_temple',
    'ice_cavern',
    'inside_ganons_castle',
    'ganons_tower',
]);

/* the game's "wherever Link came from" entrances: a grotto, a fountain, a shop two towns share */
const DYNAMIC_ENTRANCE_FIRST = 0x7ff9;
const DYNAMIC_ENTRANCE_LAST = 0x7fff;

const goesBack = (entrance: number): boolean => entrance >= DYNAMIC_ENTRANCE_FIRST && entrance <= DYNAMIC_ENTRANCE_LAST;

const PLACE_NAMES = new Map(OOT_SCENES.map(s => [s.id, s.name]));
const PLACE_OF = new Map(
    Object.entries(ENTRANCES).flatMap(([id, entrances]) => entrances.map(e => [e, id] as const)),
);

/* Ids that each hold several of the game's places, or one in parts that don't join (archive.test.ts finds the parts no
 * door joins): a door to one may not reach what is in it. These still open, for the map is what the door's own
 * words name, or lights the one way back. */
export const OOT_PARTED_PLACES: ReadonlySet<string> = new Set(['great_fairys_fountain', 'thieves_hideout']);
/* and these don't: nothing on the map would say which part the door leads to */
export const OOT_UNTOLD_PLACES: ReadonlySet<string> = new Set([
    'lon_lon_buildings',
    'windmill_dampes_grave',
]);
/* the village has one way into that place, the windmill, and it lights; the grave's is on the floor below */
const WINDMILL = 0x453;

/* The temple's hands, both ways: they stand on ledges Link can't climb to from the sand, and the way in at their feet
 * is no way to them. A step that needs one of these ways names it (`OOT_ALSO_MEANT`). */
export const TEMPLE_HANDS: ReadonlySet<number> = new Set([0x3f0, 0x3f4, 0x1e1, 0x1e5, 0x1e9]);

/* the castle, to a child; to Link grown up the same entrance is what stands there instead */
const CASTLE = 'hyrule_castle';
const CASTLE_IN_RUINS = 'outside_ganons_castle';
const ONLY_GROWN: ReadonlySet<string> = new Set(['inside_ganons_castle', 'ganons_tower']);

/* what the castle has become is named only once Link has grown up */
const wayToRuins: ExitName = { label: "Exit to Outside Ganon's Castle", revealWhen: TIME_SKIPPED };

const LEADS_TO = new Map(
    [ENTRANCES, NAMED_ENTRANCE_PLACES].flatMap(table =>
        Object.entries(table).flatMap(([id, entrances]) => entrances.map(e => [e, id] as const)),
    ),
);

/** The place a tap on an exit of `from` opens, by the game's entrance table (OOT-162). */
export function ootWayTo(entrance: number, from: string): WayTo {
    if (goesBack(entrance)) return { backTo: 'came-from' };
    const place = LEADS_TO.get(entrance);
    if (place === undefined || place === from) return {};
    if (OOT_PARTED_PLACES.has(place) || TEMPLE_HANDS.has(entrance) || entrance === WINDMILL) return { area: place };
    if (OOT_UNTOLD_PLACES.has(place)) return {};
    return { opensPlace: place === CASTLE && ONLY_GROWN.has(from) ? CASTLE_IN_RUINS : place };
}

const ESCAPE_LABELS: Readonly<Record<EscapeDoor['way'], string>> = { down: 'Way down', 'back up': 'Way back up', out: 'Way out' };
/* the step's own pin is the first leg's way down */
const ESCAPE_STEP = { locationId: 'ganons_tower_exterior', pinId: 'ex_1', always: true } as const;

/** A door of the falling tower says which way it goes, and is there only on its own leg (OOT-203). */
const escapeName = ({ way, leg, hiddenWhen }: EscapeDoor): ExitName => ({
    label: ESCAPE_LABELS[way],
    hiddenWhen,
    ...(way === 'back up' || leg === 0 ? {} : { goal: ESCAPE_STEP }),
});

/** What an exit leading to this entrance is called. */
export function ootExitName(entrance: number, from = ''): ExitName {
    if (goesBack(entrance)) return { label: 'Exit (back the way you came)' };
    const falling = escapeDoor(entrance);
    if (falling) return escapeName(falling);
    const named = NAMED_ENTRANCES.get(entrance);
    if (named !== undefined) return { label: `Exit to ${named}` };
    const filed = PLACE_OF.get(entrance);
    return filed === CASTLE && ONLY_GROWN.has(from) ? wayToRuins : exitTo(filed, entrance);
}

function exitTo(place: string | undefined, entrance: number): ExitName {
    const name = place === undefined ? undefined : PLACE_NAMES.get(place);
    if (place === undefined || name === undefined)
        throw new Error(`entrance 0x${entrance.toString(16)} leads to no place`);
    /* "Exit to the Deku Tree", the map being "Inside the Deku Tree" as its title card has it */
    const to = name.replace(/^Inside /, '');
    return {
        label: `Exit to ${to}`,
        ...(ADULT_PLACES.has(place) ? { revealWhen: TIME_SKIPPED } : {}),
    };
}

/*
 * The Market is drawn as the child's day has it. Once Link is grown it lies in ruins, with only the
 * ways to these left.
 */
const MARKET = 'market';
const RUINED_MARKET_EXITS: ReadonlySet<string> = new Set([
    'Exit to Market Entrance',
    'Exit to Temple of Time Courtyard',
    'Exit to Hyrule Castle',
]);

export function ootExitPins(
    col: Collision,
    exits: readonly number[],
    { placeId, rooms }: { placeId: string; rooms: WayOutRooms },
): MapLandmark[] {
    const nameOf = (entrance: number): ExitName => {
        const name = { ...ootExitName(entrance, placeId), ...ootWayTo(entrance, placeId) };
        return placeId === MARKET && !RUINED_MARKET_EXITS.has(name.label)
            ? { ...name, hiddenWhen: { flag: 'is_adult' } }
            : name;
    };
    const pins = exitPins(col, exits, { nameOf, rooms });
    return placeId === MARKET ? pins.flatMap(castleOfEachAge) : pins;
}

/* the market's way to the castle leads to what stands there in Link's own time, so it is a pin for each */
function castleOfEachAge(pin: MapLandmark): MapLandmark[] {
    if (pin.opensPlace !== CASTLE) return [pin];
    const { spoilerFree: _, ...rest } = pin;
    return [
        { ...pin, hiddenWhen: { flag: 'is_adult' } },
        { ...rest, ...wayToRuins, id: `${pin.id}_grown`, opensPlace: CASTLE_IN_RUINS, hiddenWhen: { not: { flag: 'is_adult' } } },
    ];
}

const OOT_EN_ITEM00 = 0x0015;
const ITEM00_HEART_PIECE = 6;
/*
 * Gerudo's Fortress lists one (flag 1) in the child's day alone, where Link never goes as a child;
 * grown, he finds a chest there instead. Pinned, it would never go.
 */
const SCENE_GERUDOS_FORTRESS = 0x5d;
const neverMet = (scene: number, flag: number): boolean => scene === SCENE_GERUDOS_FORTRESS && flag === 1;

/**
 * The Pieces of Heart lying in the open, in the child's day or any other setup Link plays in, one
 * pin a flag, or a place where no flag is saved: the same piece is in each setup's list.
 */
export function ootHeartPieces(
    scene: number,
    setups: readonly ReadonlyMap<number, readonly ActorSpawn[]>[],
): MapLandmark[] {
    return onePinEach(setups, a => {
        if (a.id !== OOT_EN_ITEM00 || (a.params & 0xff) !== ITEM00_HEART_PIECE) return undefined;
        const flag = (a.params >> 8) & 0x3f;
        if (neverMet(scene, flag)) return undefined;
        const collectedBy: Condition | undefined =
            flag > 0 && flag < SAVED_COLLECT_FLAGS ? ootCollectedBy(scene, flag) : undefined;
        return {
            id: collectedBy ? `heart_c${flag}` : `heart_at_${a.x}_${a.y}_${a.z}`,
            label: 'Piece of Heart',
            world: [a.x, a.y, a.z],
            kind: 'poi',
            ...(collectedBy ? { collectedBy } : {}),
        };
    });
}
