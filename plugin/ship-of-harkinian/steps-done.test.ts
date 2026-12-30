import { createEvaluationContext, findNextStep, getStepStatus, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { walkthrough } from './catalogue/walkthrough.js';
import { decodeSohSnapshot, type SohRawSnapshot } from './decode.js';
import { sohSnapshot } from './fixtures/snapshots.js';
import { saveBefore } from './fixtures/story.js';
import { catalogue } from './pack.js';

/*
 * When each step is ticked, on saves the pack's own decoder reads: not before the thing is done, and from then on
 * for good (OOT-177). The flags are written here by scene and number, as the game's source gives them.
 */

const steps = walkthrough.chapters.flatMap(c => c.steps);
const ctxOf = (state: GameState) => createEvaluationContext(catalogue, state);
const statusOf = (id: string, state: GameState) => {
    const step = steps.find(s => s.id === id);
    if (!step) throw new Error(`no step ${id}`);
    return getStepStatus(step, state, ctxOf(state));
};
const nextOf = (state: GameState) => findNextStep(walkthrough, state, ctxOf(state))?.step.id;

const SCENES = 101;
const perScene = (flags: ReadonlyArray<readonly [number, number]> = []) =>
    Array.from({ length: SCENES }, (_, scene) => flags.reduce((w, [s, f]) => (s === scene ? (w | (1 << f)) >>> 0 : w), 0));
const u16s = (words: number, flags: readonly number[] = []) =>
    Array.from({ length: words }, (_, w) => flags.reduce((n, f) => (f >> 4 === w ? n | (1 << (f & 15)) : n), 0));

interface Kept {
    events?: readonly number[];
    infos?: readonly number[];
    switches?: ReadonlyArray<readonly [number, number]>;
    chests?: ReadonlyArray<readonly [number, number]>;
    rooms?: ReadonlyArray<readonly [number, number]>;
    /** the dungeon whose Boss Key is held */
    bossKey?: number;
    scene?: number;
    finished?: boolean;
    more?: Partial<SohRawSnapshot>;
}
/* a plain child's file with only these set; everything else read, and clear */
const file = ({ events, infos, switches, chests, rooms, bossKey, scene = 0x55, finished, more }: Kept): GameState =>
    decodeSohSnapshot({
        ...sohSnapshot(),
        eventChkInf: u16s(14, events),
        infTable: u16s(30, infos),
        sceneSwitch: perScene(switches),
        sceneClear: perScene(),
        sceneChest: perScene(chests),
        dungeonItems: Array.from({ length: 20 }, (_, s) => (s === bossKey ? 1 : 0)),
        roomsEntered: perScene(rooms),
        sceneNum: scene,
        ganonsTowerItems: 0,
        finished,
        ...more,
    });

describe('OOT-177: every step is ticked by something', () => {
    /* a step nothing ticks stays open for ever: fold what it says into the next one that is read */
    it('has a condition', () => expect(steps.filter(s => !s.done).map(s => s.id)).toEqual([]));

    it('Next takes them in order, each once, and stops at the end', () => {
        expect(steps.map(s => nextOf(saveBefore(s.id)))).toEqual(steps.map(s => s.id));
    });

    it('a step done is done on every save after it', () => {
        const unticked = steps.flatMap((step, i) =>
            steps.slice(i + 1).flatMap(later => (statusOf(step.id, saveBefore(later.id)) === 'done' ? [] : [`${step.id} at ${later.id}`])),
        );
        expect(unticked).toEqual([]);
    });
});

const [DEKU_TREE, DODONGOS_CAVERN, JABU_JABU, FOREST_TEMPLE] = [0x00, 0x01, 0x02, 0x03];
const [FIRE_TEMPLE, WATER_TEMPLE, SPIRIT_TEMPLE, SHADOW_TEMPLE] = [0x04, 0x05, 0x06, 0x07];
describe('OOT-177, OOT-205: the step ticks as it is done, and not on what comes just before', () => {
    it.each<[string, Kept, Kept, string]>([
        /* the ground floor's web is 5; those of the basement are 6 to 9 */
        ['web_drop', { switches: [[DEKU_TREE, 6], [DODONGOS_CAVERN, 5]] }, { switches: [[DEKU_TREE, 5]] }, 'the big web'],
        ['basement', { switches: [[DEKU_TREE, 5], [DEKU_TREE, 6]] }, { events: [0x70] }, 'Gohma met'],
        ['into_grounds', { events: [0x13] }, { events: [0x14] }, 'Talon awake, then gone'],
        ['mountain_gate', { events: [0x40, 0x76], infos: [0x75, 0x77] }, { infos: [0x76] }, 'the letter won, then shown'],
        ['skull_eyes', { switches: [[DODONGOS_CAVERN, 0x19], [DEKU_TREE, 0x1a]] }, { switches: [[DODONGOS_CAVERN, 0x1a]] }, 'both eyes'],
        ['zora_waterfall', { events: [0x38, 0xa5] }, { events: [0x39] }, 'the waterfall'],
        ['feed_jabu', { events: [0x39, 0x33] }, { events: [0x3a] }, 'the fish'],
        /* OOT-205: the song is learnt as the ocarina is caught, before it is played */
        ['door_of_time', { events: [0x4a], more: { questItems: 1 << 16 } }, { events: [0x4b] }, 'the door, not the song'],
        ['rainbow_bridge', { events: [0x4e] }, { events: [0x4d] }, 'the bridge'],
        /* OOT-196: a dungeon's step rests on every chest it sends the player to, or on what can only come after them */
        ['fire_ground_keys', { chests: [[FIRE_TEMPLE, 1], [FIRE_TEMPLE, 4], [WATER_TEMPLE, 2]] }, { chests: [[FIRE_TEMPLE, 1], [FIRE_TEMPLE, 4], [FIRE_TEMPLE, 2]] }, 'three keys'],
        ['fire_ground_keys', { switches: [[FIRE_TEMPLE, 30]] }, { switches: [[FIRE_TEMPLE, 24]] }, 'the lock at the top of the ride, not the one before it'],
        ['fire_boulder_keys', { chests: [[FIRE_TEMPLE, 8]] }, { chests: [[FIRE_TEMPLE, 8], [FIRE_TEMPLE, 3]] }, 'two keys'],
        ['fire_boulder_keys', { switches: [[FIRE_TEMPLE, 27]] }, { switches: [[FIRE_TEMPLE, 26]] }, 'the second lock they open'],
        ['fire_high_keys', { chests: [[FIRE_TEMPLE, 11]] }, { chests: [[FIRE_TEMPLE, 11], [FIRE_TEMPLE, 6]] }, 'two keys'],
        ['fire_maze', { switches: [[FIRE_TEMPLE, 31]] }, { switches: [[FIRE_TEMPLE, 25]] }, 'the block in the middle'],
        ['fire_last_goron', { chests: [[FIRE_TEMPLE, 11]] }, { chests: [[FIRE_TEMPLE, 9]] }, 'the key'],
        ['fire_pillar', { switches: [[FIRE_TEMPLE, 16]] }, { switches: [[FIRE_TEMPLE, 14]] }, 'the pillar down, not the block above it'],
        ['fire_pillar', { bossKey: WATER_TEMPLE }, { bossKey: FIRE_TEMPLE }, 'the Boss Key'],
        ['fire_boss_key', { bossKey: WATER_TEMPLE }, { bossKey: FIRE_TEMPLE }, 'this temple’s own'],
        ['water_low_key', { chests: [[FIRE_TEMPLE, 1]] }, { chests: [[WATER_TEMPLE, 1]] }, 'the key'],
        ['water_dragon_key', { chests: [[WATER_TEMPLE, 1]] }, { chests: [[WATER_TEMPLE, 10]] }, 'the key'],
        ['water_middle_keys', { chests: [[WATER_TEMPLE, 6]] }, { chests: [[WATER_TEMPLE, 6], [WATER_TEMPLE, 0]] }, 'two keys'],
        ['water_high', { switches: [[WATER_TEMPLE, 21]] }, { switches: [[WATER_TEMPLE, 11]] }, 'the block pulled, not the lock'],
        ['water_river_key', { chests: [[WATER_TEMPLE, 10]] }, { chests: [[WATER_TEMPLE, 3]] }, 'the key'],
        ['water_gate_key', { chests: [[WATER_TEMPLE, 3]] }, { chests: [[WATER_TEMPLE, 8]] }, 'the key'],
        ['water_boss_key', { bossKey: FIRE_TEMPLE }, { bossKey: WATER_TEMPLE }, 'this temple’s own'],
        ['basement', { rooms: [[DEKU_TREE, 6]] }, { rooms: [[DEKU_TREE, 7]] }, 'the room of eggs'],
        ['basement_web', { rooms: [[DEKU_TREE, 7]] }, { events: [0x70] }, 'the boss, not the room before'],
        ['dodongo_east', { switches: [[DODONGOS_CAVERN, 26]] }, { switches: [[DODONGOS_CAVERN, 25]] }, 'the switch on the ledge'],
        ['dodongo_stairs', { rooms: [[DODONGOS_CAVERN, 5]] }, { rooms: [[DODONGOS_CAVERN, 9]] }, 'over the bridge'],
        ['dodongo_mouth', { switches: [[DODONGOS_CAVERN, 0x1a]] }, { events: [0x71] }, 'the boss, not the open mouth'],
        ['jabu_ruto', { rooms: [[JABU_JABU, 3]] }, { switches: [[JABU_JABU, 28]] }, 'the switch that takes two'],
        ['jabu_tentacles', { switches: [[JABU_JABU, 11], [JABU_JABU, 12]] }, { switches: [[JABU_JABU, 10]] }, 'the third, not the first two'],
        ['jabu_octorok', { rooms: [[JABU_JABU, 6]] }, { rooms: [[JABU_JABU, 4]] }, 'the room above'],
        ['jabu_last_switch', { rooms: [[JABU_JABU, 5]] }, { events: [0x76] }, 'the boss'],
        ['forest_first_keys', { chests: [[FOREST_TEMPLE, 3], [FOREST_TEMPLE, 0]] }, { chests: [[FOREST_TEMPLE, 3], [FOREST_TEMPLE, 0], [FOREST_TEMPLE, 9]] }, 'three keys'],
        ['forest_blocks', { switches: [[FOREST_TEMPLE, 1]] }, { switches: [[FOREST_TEMPLE, 2]] }, 'the lock at the top, not the first'],
        ['forest_sisters', { chests: [[FOREST_TEMPLE, 13]], switches: [[FOREST_TEMPLE, 0x1d]] }, { chests: [[FOREST_TEMPLE, 13]], switches: [[FOREST_TEMPLE, 0x1e]] }, 'both sisters'],
        ['forest_boss_key', { bossKey: FOREST_TEMPLE }, { bossKey: FOREST_TEMPLE, chests: [[FOREST_TEMPLE, 2]] }, 'both keys'],
        ['forest_twist', { switches: [[FOREST_TEMPLE, 0]] }, { switches: [[FOREST_TEMPLE, 4]] }, 'the second lock'],
        ['forest_amy', { switches: [[FOREST_TEMPLE, 0x1e]] }, { switches: [[FOREST_TEMPLE, 0x1f]] }, 'the third flame'],
        ['forest_basement', { switches: [[FOREST_TEMPLE, 18], [FOREST_TEMPLE, 16]] }, { switches: [[FOREST_TEMPLE, 17]] }, 'the last of three switches'],
        ['shadow_scythe_key', { chests: [[SHADOW_TEMPLE, 3]] }, { chests: [[SHADOW_TEMPLE, 2]] }, 'the key, not the Compass'],
        ['shadow_spikes_key', { chests: [[SHADOW_TEMPLE, 5]] }, { chests: [[SHADOW_TEMPLE, 4]] }, 'the key'],
        ['shadow_pot_key', { switches: [[SHADOW_TEMPLE, 23]] }, { switches: [[SHADOW_TEMPLE, 24]] }, 'the lock its key is for'],
        ['shadow_bones_key', { chests: [[SHADOW_TEMPLE, 8]] }, { chests: [[SHADOW_TEMPLE, 20]] }, 'the key'],
        ['shadow_ship_key', { switches: [[SHADOW_TEMPLE, 21]] }, { chests: [[SHADOW_TEMPLE, 13]] }, 'the key'],
        ['shadow_boss_key', { bossKey: SPIRIT_TEMPLE }, { bossKey: SHADOW_TEMPLE }, 'this temple’s own'],
        ['shadow_statue', { switches: [[SHADOW_TEMPLE, 16]] }, { switches: [[SHADOW_TEMPLE, 25]] }, 'the lock beyond, not the statue'],
        ['spirit_bridge_key', { chests: [[SPIRIT_TEMPLE, 8]] }, { chests: [[SPIRIT_TEMPLE, 0]] }, 'the key'],
        ['spirit_sun_key', { switches: [[SPIRIT_TEMPLE, 30]] }, { chests: [[SPIRIT_TEMPLE, 1]] }, 'the key'],
        ['spirit_boulder_key', { chests: [[SPIRIT_TEMPLE, 4]] }, { chests: [[SPIRIT_TEMPLE, 7]] }, 'the key, not the Compass'],
        ['spirit_hand_key', { switches: [[SPIRIT_TEMPLE, 13]] }, { chests: [[SPIRIT_TEMPLE, 2]] }, 'the key'],
        ['spirit_light_key', { switches: [[SPIRIT_TEMPLE, 27]] }, { chests: [[SPIRIT_TEMPLE, 5]] }, 'the key'],
        ['spirit_boss_key', { bossKey: SHADOW_TEMPLE }, { bossKey: SPIRIT_TEMPLE }, 'this temple’s own'],
        ['spirit_face', { bossKey: SPIRIT_TEMPLE }, { switches: [[SPIRIT_TEMPLE, 4]] }, 'the face broken'],
        ['ganondorf', { scene: 0x19, events: [0x78] }, { scene: 0x1a }, 'his room, then the tower outside'],
        ['escape', { scene: 0x0f }, { scene: 0x4f }, 'the castle, then the ruins beyond'],
        ['ganon', { scene: 0x4f }, { finished: true, more: { ganonsTowerItems: 1 } }, 'the last fight'],
    ])('%s', (id, before, after) => {
        expect([statusOf(id, file(before)), statusOf(id, file(after))]).toEqual(['not_done', 'done']);
    });

    it.each([
        ['his door', 0x0e],
        ['the castle', 0x0f],
        ['the tower outside', 0x1a],
        ['the ruins', 0x4f],
    ])('Ganondorf stays beaten all the way down: %s', (_, scene) => expect(statusOf('ganondorf', file({ scene }))).toBe('done'));
});

/*
 * The end of the game: what Link carries is the last of each kind. The egg, the Cucco, the letter, both of Ruto's
 * bottle and the first scale, glove and hook are gone from the save, and a like-like has had the Deku Shield.
 */
const EMPTY = 0xff;
const [OCARINA_OF_TIME, LONGSHOT, MASK_OF_TRUTH, CLAIM_CHECK, BOTTLE] = [0x08, 0x0b, 0x2b, 0x37, 0x14];
const lastFile = (scene: number, more: Partial<SohRawSnapshot> = {}): GameState =>
    file({
        scene,
        events: Array.from({ length: 14 * 16 }, (_, f) => f),
        infos: [0x76],
        switches: [[DEKU_TREE, 5], [DODONGOS_CAVERN, 0x1a]],
        more: {
            linkAge: 0,
            roomsEntered: Array<number>(SCENES).fill(1),
            invItems: [
                0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, OCARINA_OF_TIME, 0x09, LONGSHOT, 0x0c, 0x0d, 0x0e, 0x0f, 0x10,
                0x11, 0x12, 0x13, BOTTLE, EMPTY, EMPTY, EMPTY, CLAIM_CHECK, MASK_OF_TRUTH,
            ],
            /* the swords, the last two shields, the tunics and the boots; no Deku Shield */
            invEquipment: 0x7767,
            invUpgrades: (3 << 6) | (2 << 9),
            questItems: 0x7fffff,
            ganonsTowerItems: 1,
            ...more,
        },
    });

describe('OOT-177: the end of the game', () => {
    const openIn = (state: GameState) => steps.filter(s => statusOf(s.id, state) !== 'done').map(s => s.id);

    it('at the foot of the tower everything is done but the last three', () => {
        expect(openIn(lastFile(0x0a))).toEqual(['ganondorf', 'escape', 'ganon']);
        expect(nextOf(lastFile(0x0a))).toBe('ganondorf');
    });

    it('Next goes on through the collapse, and a game over there keeps it', () => {
        expect([0x19, 0x1a, 0x0e, 0x0f, 0x1a, 0x4f].map(scene => nextOf(lastFile(scene)))).toEqual([
            'ganondorf', 'escape', 'escape', 'escape', 'escape', 'ganon',
        ]);
    });

    it('Ganon beaten, wherever Link is, nothing is left', () => {
        for (const scene of [0x4f, 0x43, 0x0a]) {
            const won = lastFile(scene, { finished: true });
            expect([openIn(won), nextOf(won)]).toEqual([[], undefined]);
        }
    });

    it('a timed run’s own end, before the tower is climbed, is not Ganon beaten', () =>
        expect(statusOf('ganon', file({ finished: true }))).toBe('not_done'));

    it('the cartridge, which keeps no note of it, leaves the fight to win', () =>
        expect(nextOf(lastFile(0x0a, { finished: undefined }))).toBe('ganondorf'));
});
