import { collectReferences, evaluate, findCounterChecklist, type Condition, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { mmHeartPieces } from '../zelda/tools/map/mm-pins.js';
import { roomPins } from '../zelda/tools/map/room-pins.js';
import type { ActorSpawn } from '../zelda/tools/map/scene-commands.js';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot } from './decode.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { PIECES_OF_HEART } from './hearts.js';

/* MM-27: the game's 52 Pieces of Heart, each ticked by a flag the Song of Time leaves alone. */

/** the flag kept: a scene's collectible or switch flag, or a week event's index and mask */
type Kept = readonly ['collect' | 'switch' | 'event', number, number];

/*
 * Transcribed apart from hearts.ts, from 2 Ship 2 Harkinian 4.0.2: its check list, and what the
 * Song of Time keeps (the scene table's PERSISTENT_CYCLE_FLAGS_SET, z_sram_NES.c's
 * sPersistentCycleWeekEventRegs). A wrong place, scene, index or bit in a row fails here.
 */
const KEPT: Record<string, readonly [string, Kept]> = {
    clock_tower: ['south_clock_town', ['collect', 0x6f, 10]],
    postbox: ['south_clock_town', ['event', 81, 0x08]],
    north_tree: ['north_clock_town', ['collect', 0x6e, 10]],
    keaton: ['north_clock_town', ['event', 79, 0x80]],
    bank: ['west_clock_town', ['event', 59, 0x08]],
    rosa_sisters: ['west_clock_town', ['event', 75, 0x80]],
    postman: ['post_office', ['event', 77, 0x01]],
    swordsman: ['swordsmans_school', ['event', 63, 0x20]],
    honey_and_darling: ['honey_and_darlings', ['event', 22, 0x80]],
    town_shooting_gallery: ['town_shooting_gallery', ['event', 32, 0x04]],
    treasure_chest_shop: ['treasure_chest_shop', ['switch', 0x17, 1]],
    mayor: ['mayors_residence', ['event', 60, 0x10]],
    grandma_short: ['stock_pot_inn', ['event', 50, 0x02]],
    grandma_long: ['stock_pot_inn', ['event', 50, 0x04]],
    toilet_hand: ['stock_pot_inn', ['event', 73, 0x08]],
    deku_playground: ['deku_scrub_playground', ['event', 14, 0x80]],
    peahat_grotto: ['grottos', ['collect', 0x07, 11]],
    dodongo_grotto: ['grottos', ['collect', 0x07, 10]],
    bio_baba_grotto: ['grottos', ['collect', 0x07, 2]],
    scrub_grotto: ['grottos', ['event', 53, 0x02]],
    gossip_stones: ['grottos', ['event', 90, 0x10]],
    swamp_road_tree: ['road_to_southern_swamp', ['collect', 0x40, 1]],
    swamp_shooting_gallery: ['swamp_shooting_gallery', ['event', 32, 0x02]],
    tourist_roof: ['southern_swamp', ['collect', 0x45, 30]],
    pictograph_contest: ['tourist_information', ['event', 87, 0x04]],
    boat_archery: ['tourist_information', ['event', 26, 0x40]],
    deku_palace: ['deku_palace', ['collect', 0x2b, 30]],
    woodfall: ['woodfall', ['collect', 0x46, 10]],
    frog_choir: ['mountain_village', ['event', 35, 0x80]],
    twin_islands: ['path_to_goron_village', ['collect', 0x5d, 7]],
    goron_village: ['goron_village', ['collect', 0x4d, 30]],
    path_to_snowhead: ['path_to_snowhead', ['collect', 0x5b, 8]],
    coast_ledge: ['great_bay_coast', ['collect', 0x37, 5]],
    fisherman: ['great_bay_coast', ['event', 82, 0x10]],
    marine_lab: ['marine_research_lab', ['event', 56, 0x02]],
    seahorses: ['pinnacle_rock', ['event', 32, 0x01]],
    fortress_sewer: ['pirates_fortress_interior', ['collect', 0x23, 12]],
    zora_cape: ['zora_cape', ['collect', 0x38, 7]],
    beavers: ['waterfall_rapids', ['event', 25, 0x01]],
    evan: ['zora_hall_rooms', ['event', 39, 0x20]],
    lulus_ledge: ['zora_hall_rooms', ['collect', 0x4c, 30]],
    oceanside_spider_house: ['oceanside_spider_house', ['collect', 0x28, 31]],
    dog_races: ['doggy_racetrack', ['event', 8, 0x20]],
    ikana_ledge: ['ikana_canyon', ['collect', 0x13, 30]],
    ghost_hut: ['ghost_hut', ['event', 54, 0x40]],
    graveyard: ['beneath_the_graveyard', ['collect', 0x0c, 31]],
    secret_shrine: ['secret_shrine', ['collect', 0x60, 10]],
    ikana_castle: ['ancient_castle_of_ikana', ['collect', 0x1d, 10]],
    moon_deku: ['moon_deku_trial', ['collect', 0x2a, 1]],
    moon_goron: ['moon_goron_trial', ['collect', 0x3f, 1]],
    moon_zora: ['moon_zora_trial', ['collect', 0x47, 1]],
    moon_link: ['moon_link_trial', ['collect', 0x66, 1]],
};

const SCENES = 120;
const none = () => ({
    chests: new Array<number>(SCENES).fill(0),
    collect: new Array<number>(SCENES).fill(0),
    switches: new Array<number>(SCENES * 2).fill(0),
    clears: new Array<number>(SCENES).fill(0),
});

/** A save with one kept flag set and nothing else. */
function withOnly([kind, at, bits]: Kept): GameState {
    const sceneFlags = none();
    const weekEventReg = new Array<number>(100).fill(0);
    if (kind === 'collect') sceneFlags.collect[at] = (1 << bits) >>> 0;
    else if (kind === 'switch') sceneFlags.switches[at * 2] = (1 << bits) >>> 0;
    else weekEventReg[at] = bits;
    return decodeTwoShipSnapshot({ ...mmSnapshot(), sceneFlags, weekEventReg });
}

const conditionOf = (c: Condition | undefined): Condition => {
    if (!c) throw new Error('an entry with no condition');
    return c;
};
const ticked = (state: GameState) =>
    PIECES_OF_HEART.filter(e => evaluate(conditionOf(e.collectedBy), state) === 'met').map(e => e.id);

describe('MM-27: the Pieces of Heart checklist', () => {
    it('lists the 52, each once, and opens from the count on Items', () => {
        expect(PIECES_OF_HEART).toHaveLength(52);
        expect(PIECES_OF_HEART.map(e => e.id).sort()).toEqual(
            Object.keys(KEPT)
                .map(id => `heart_${id}`)
                .sort(),
        );
        expect(findCounterChecklist(catalogue, 'heartPieces')?.entries).toBe(PIECES_OF_HEART);
    });

    /* the core heads a list with the total of the counter it names: "2/4 collected", over 52 */
    it('is headed by its own rows, not by the four pieces toward the next heart', () => {
        const set = findCounterChecklist(catalogue, 'heartPieces');
        expect(set?.title).toBe('Pieces of Heart found');
        expect(set?.counter).toBeUndefined();
    });

    it.each(Object.entries(KEPT))('%s: its place, and the one kept flag that ticks it', (id, [place, kept]) => {
        expect(PIECES_OF_HEART.find(e => e.id === `heart_${id}`)?.locationId).toBe(place);
        expect(ticked(withOnly(kept))).toEqual([`heart_${id}`]);
    });

    it("the contest's other conversation ticks it too", () => {
        expect(ticked(withOnly(['event', 87, 0x08]))).toEqual(['heart_pictograph_contest']);
    });

    it('ticks none on a new file', () => {
        const state = decodeTwoShipSnapshot({ ...mmSnapshot(), sceneFlags: none() });
        const states = PIECES_OF_HEART.map(e => evaluate(conditionOf(e.collectedBy), state));
        expect(new Set(states)).toEqual(new Set(['unmet']));
    });

    it("ticks one opened in this cycle's chest", () => {
        const sceneFlags = none();
        sceneFlags.chests[0x46] = 1 << 1;
        expect(ticked(decodeTwoShipSnapshot({ ...mmSnapshot(), sceneFlags }))).toEqual(['heart_woodfall']);
    });

    it('reads only sets the pack declares', () => {
        const sets = PIECES_OF_HEART.flatMap(e => collectReferences(conditionOf(e.collectedBy)).flagSets);
        expect(sets.filter(s => !catalogue.flagSets?.includes(s))).toEqual([]);
    });

    it("names the moon's four, and only those, once all four Boss Remains are held", () => {
        const remains = ['remains_odolwa', 'remains_goht', 'remains_gyorg', 'remains_twinmold'];
        const holding = (inventory: string[]): GameState => ({ ...decodeTwoShipSnapshot(mmSnapshot()), inventory });
        const gated = PIECES_OF_HEART.filter(e => e.revealWhen);
        expect(gated.map(e => e.id)).toEqual([
            'heart_moon_deku',
            'heart_moon_goron',
            'heart_moon_zora',
            'heart_moon_link',
        ]);
        for (const e of gated) {
            expect(evaluate(conditionOf(e.revealWhen), holding(remains.slice(1)))).toBe('unmet');
            expect(evaluate(conditionOf(e.revealWhen), holding(remains))).toBe('met');
        }
    });
});

/* the row and the pin are made apart, and the row's pinId opens the Map on the pin (the whole set,
 * on the player's own maps: archive.test.ts) */
describe("MM-27: a row's pin is the one the map builds", () => {
    const spawn = (id: number, params: number, rotX = 0): ActorSpawn => ({
        id,
        x: 0,
        y: 0,
        z: 0,
        rotX,
        rotZ: 0,
        params,
    });
    const pinsIn = (sceneNum: number, a: ActorSpawn) =>
        roomPins({
            hidesRooms: false,
            game: 'mm',
            sceneKey: 'S',
            sceneNum,
            actors: new Map([[0, [a]]]),
            otherSetupActors: new Map(),
            rooms: [0],
            inBounds: () => true,
        });
    it.each([
        ['north_tree', () => mmHeartPieces(0x6e, new Map([[0, [spawn(0x000e, (10 << 8) | 6)]]]))],
        ['bio_baba_grotto', () => pinsIn(0x07, spawn(0x00e4, (2 << 8) | 0x0c))],
        ['woodfall', () => pinsIn(0x46, spawn(0x4006, (0x0c << 5) | 1, 10 << 7))],
    ])('%s', (id, build) => {
        const entry = PIECES_OF_HEART.find(e => e.id === `heart_${id}`);
        const pin = build()[0];
        expect(pin?.id).toBe(entry?.pinId);
        expect(pin?.collectedBy).toEqual(entry?.collectedBy);
    });
});
