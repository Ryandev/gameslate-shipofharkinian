import { guardNotNull, type Condition } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { FIRE_LOCKS, FIRE_TEMPLE_STEPS } from '../../../ship-of-harkinian/catalogue/dungeon-steps/fire-temple.js';
import {
    DEKU_TREE_LOWER_STEPS,
    DODONGO_LEDGE_SWITCH,
    DODONGO_SKULL_OPEN,
    JABU_LAST_TENTACLE,
    JABU_RUTO_SWITCH,
} from '../../../ship-of-harkinian/catalogue/dungeon-steps/child-dungeons.js';
import { FOREST_FLAMES, FOREST_LAST_BARS, FOREST_LOCKS, FOREST_TEMPLE_STEPS } from '../../../ship-of-harkinian/catalogue/dungeon-steps/forest-temple.js';
import { ICE_BLADE_RUPEES, ICE_CAVERN_STEPS, ICE_SWITCHES } from '../../../ship-of-harkinian/catalogue/dungeon-steps/ice-cavern.js';
import { SHADOW_LOCKS, SHADOW_TEMPLE_STEPS } from '../../../ship-of-harkinian/catalogue/dungeon-steps/shadow-temple.js';
import {
    SPIRIT_ADULT_STEPS,
    SPIRIT_CHILD_STEPS,
    SPIRIT_FACE_BROKEN,
    SPIRIT_LOCKS,
} from '../../../ship-of-harkinian/catalogue/dungeon-steps/spirit-temple.js';
import { walkthrough } from '../../../ship-of-harkinian/catalogue/walkthrough.js';
import { PIT_BLOCK_MOVED, WATER_LOCKS, WATER_TEMPLE_STEPS } from '../../../ship-of-harkinian/catalogue/dungeon-steps/water-temple.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { readSceneData } from './scene-data.js';

/*
 * The chests and the locks a dungeon's steps are ticked by are the dungeon's own, read from the player's archive
 * (gated on ZELDA_OOT_O2R): each chest holds the key its step is for, and each lock is a locked door's.
 */

afterAll(closeArchives);

const [EN_BOX, EN_DOOR, DOOR_SHUTTER, HROCK, PUSHED_ALONG] = [0x0a, 0x09, 0x2e, 0x41, 0x17d];
const [SWITCH, SISTERS_TORCH, STONE_FACE, SKULL_JAW, LIVING_SWITCH, TENTACLE] = [0x12a, 0x105, 0x156, 0x3f, 0xe6, 0xde];
const [TORCH, BEAMOS, KEESE, FREEZARD, LIKE_LIKE] = [0x5e, 0x8a, 0x13, 0x121, 0xdd];
const [KEY_LOCKED_DOOR, KEY_LOCKED_SHUTTER] = [1, 11];
/* a door that opens, from its back room or its front room, once that room's enemies are beaten (z_door_shutter.c) */
const [CLEAR_TO_GO_ON, CLEAR_TO_GO_BACK] = [1, 7];
const [GI_SMALL_KEY, GI_BOSS_KEY, GI_ICE_TRAP] = [0x42, 0x3f, 0x7c];

/** The flags of a set the condition reads, a word a scene. */
const flagsOf = (c: Condition | undefined, set: string): number[] => {
    if (!c) return [];
    if ('any' in c) return c.any.flatMap(x => flagsOf(x, set));
    if ('all' in c) return c.all.flatMap(x => flagsOf(x, set));
    return 'bit' in c && c.bit.set === set ? [c.bit.index * 8 + Math.log2(c.bit.mask)] : [];
};

const sceneOf = (name: string) => {
    guardNotNull(ARCHIVES.oot, 'no archive');
    const data = readSceneData(openArchive(ARCHIVES.oot), 'oot', name);
    guardNotNull(data, `no ${name}`);
    const actors = [...data.actors.values()].flat().map(a => ({ id: a.id & 0xfff, params: a.params & 0xffff }));
    const chests = new Map(actors.filter(a => a.id === EN_BOX).map(a => [a.params & 0x1f, (a.params >> 5) & 0x7f]));
    const locks = data.transitionActors.flatMap(({ id, params }) => {
        const locked = id === EN_DOOR ? ((params >> 7) & 7) === KEY_LOCKED_DOOR : id === DOOR_SHUTTER && ((params >> 6) & 0xf) === KEY_LOCKED_SHUTTER;
        return locked ? [params & 0x3f] : [];
    });
    const rooms = new Map([...data.actors].map(([room, list]) => [room, list.map(a => ({ id: a.id & 0xfff, params: a.params & 0xffff }))]));
    const clearedRooms = data.transitionActors.flatMap(({ id, params, front, back }) => {
        if (id !== DOOR_SHUTTER) return [];
        const type = (params >> 6) & 0xf;
        return type === CLEAR_TO_GO_ON ? [back] : type === CLEAR_TO_GO_BACK ? [front] : [];
    });
    return { actors, chests, locks, rooms, clearedRooms };
};
const numeric = (ns: Iterable<number>) => [...ns].sort((a, b) => a - b);

describe.skipIf(!ARCHIVES.oot)('OOT-196: what a dungeon’s steps are ticked by is the dungeon’s own', () => {
    it.each([
        ['HIDAN_scene', 4, FIRE_TEMPLE_STEPS],
        ['MIZUsin_scene', 5, WATER_TEMPLE_STEPS],
        ['Bmori1_scene', 3, FOREST_TEMPLE_STEPS],
        ['jyasinzou_scene', 6, [...SPIRIT_CHILD_STEPS, ...SPIRIT_ADULT_STEPS]],
    ])('%s: every chest with a Small Key is some step’s, and no other chest', (name, scene, steps) => {
        const { chests, locks } = sceneOf(name);
        const keys = numeric([...chests].filter(([, gi]) => gi === GI_SMALL_KEY).map(([flag]) => flag));
        const ticking = steps.flatMap(s => flagsOf(s.done, 'chests')).map(f => f - scene * 32);
        expect(numeric(new Set(ticking))).toEqual(keys);
        expect(locks).toHaveLength(keys.length);
    });

    it.each([
        ['HIDAN_scene', FIRE_TEMPLE_STEPS, 'fire_boss_key'],
        ['MIZUsin_scene', WATER_TEMPLE_STEPS, 'water_boss_key'],
        /* the Forest Temple's is put there by its corridor's own code (BgMoriHineri_SpawnBossKeyChest, 0x27EE: chest 14) */
        ['HAKAdan_scene', SHADOW_TEMPLE_STEPS, 'shadow_boss_key'],
        ['jyasinzou_scene', SPIRIT_ADULT_STEPS, 'spirit_boss_key'],
    ])('%s: the Boss Key’s step points at its chest', (name, steps, id) => {
        const flag = [...sceneOf(name).chests].find(([, gi]) => gi === GI_BOSS_KEY)?.[0];
        expect(steps.find(s => s.id === id)?.pinId).toBe(`chest_${flag}`);
    });

    it('the Fire Temple’s locks are its eight locked doors, and its pillar’s switch is the pillar’s', () => {
        const { actors, locks } = sceneOf('HIDAN_scene');
        expect(numeric(Object.values(FIRE_LOCKS))).toEqual(numeric(locks));
        const pillar = actors.filter(a => a.id === HROCK && a.params >> 8 === 0).map(a => a.params & 0x3f);
        const own: number[] = Object.values(FIRE_LOCKS);
        const switches = FIRE_TEMPLE_STEPS.flatMap(s => flagsOf(s.done, 'switches')).map(f => f - 4 * 32);
        expect(switches.filter(f => !own.includes(f)).every(f => pillar.includes(f))).toBe(true);
        expect(switches.filter(f => !own.includes(f))).toHaveLength(1);
    });

    it('the Water Temple’s block is the one pushed along a track, by its two switches', () => {
        const track = sceneOf('MIZUsin_scene').actors.filter(a => a.id === PUSHED_ALONG).map(a => [a.params & 0x3f, (a.params >> 8) & 0x3f]);
        expect(track).toEqual([[...PIT_BLOCK_MOVED]]);
    });

    it('the Shadow Temple’s keys are its four chests and the one in the pot, for its five locks', () => {
        const { chests, locks } = sceneOf('HAKAdan_scene');
        const keys = [...chests].filter(([, gi]) => gi === GI_SMALL_KEY).map(([flag]) => flag);
        const ticking = SHADOW_TEMPLE_STEPS.flatMap(s => flagsOf(s.done, 'chests')).map(f => f - 7 * 32);
        expect(numeric(ticking)).toEqual(numeric(keys));
        expect(numeric(Object.values(SHADOW_LOCKS))).toEqual(numeric(locks));
        expect(locks).toHaveLength(keys.length + 1);
    });

    it('the Forest, Water and Spirit Temples’ locks are their locked doors', () => {
        expect(numeric(Object.values(WATER_LOCKS))).toEqual(numeric(sceneOf('MIZUsin_scene').locks));
        expect(numeric(Object.values(FOREST_LOCKS))).toEqual(numeric(sceneOf('Bmori1_scene').locks));
        expect(numeric(Object.values(SPIRIT_LOCKS))).toEqual(numeric(sceneOf('jyasinzou_scene').locks));
    });

    it('the sisters’ flames, the last bars’ switch and the statue’s face are those the temples have', () => {
        const forest = sceneOf('Bmori1_scene').actors;
        const flames = forest.filter(a => a.id === SISTERS_TORCH).map(a => a.params & 0xff);
        expect(numeric(new Set(flames))).toEqual(numeric(Object.values(FOREST_FLAMES)));
        expect(forest.filter(a => a.id === SWITCH).map(a => (a.params >> 8) & 0x3f)).toContain(FOREST_LAST_BARS);
        const faces = sceneOf('jyasinzou_scene').actors.filter(a => a.id === STONE_FACE).map(a => a.params & 0x3f);
        expect(faces).toEqual([SPIRIT_FACE_BROKEN]);
    });

    it('the children’s dungeons: the ledge’s switch, the skull’s jaw, the switch that takes two and the third tentacle', () => {
        const cavern = sceneOf('ddan_scene').actors;
        expect(cavern.filter(a => a.id === SWITCH).map(a => (a.params >> 8) & 0x3f)).toContain(DODONGO_LEDGE_SWITCH);
        expect(cavern.filter(a => a.id === SKULL_JAW).map(a => a.params & 0x3f)).toEqual([DODONGO_SKULL_OPEN]);
        const belly = sceneOf('bdan_scene').actors;
        expect(belly.filter(a => a.id === LIVING_SWITCH && (a.params & 0xff) === 1).map(a => (a.params >> 8) & 0x3f)).toEqual([JABU_RUTO_SWITCH]);
        const [green] = belly.filter(a => a.id === TENTACLE && (a.params & 0xff) === 1);
        expect(green && green.params >> 8).toBe(JABU_LAST_TENTACLE);
    });

    it('the Deku Tree’s low torch is out until the floor switch beside it is stepped on, as the step says', () => {
        const { actors } = sceneOf('ydan_scene');
        const FLOOR_SWITCH = 0;
        const byASwitch = actors.filter(a => a.id === TORCH && a.params >> 12 === 0).map(a => a.params & 0x3f);
        expect(byASwitch).toHaveLength(1);
        expect(actors.filter(a => a.id === SWITCH && (a.params & 7) === FLOOR_SWITCH).map(a => (a.params >> 8) & 0x3f)).toEqual(expect.arrayContaining(byASwitch));
        expect(DEKU_TREE_LOWER_STEPS.find(s => s.id === 'basement')?.text).toMatch(/floor switch, and step on it: the torch beside it lights/);
    });

    it.each([
        ['HAKAdan_scene', KEESE, 'shadow_pot_key', /beat the bats/],
        ['jyasinzou_scene', BEAMOS, 'mirror_shield', /Bomb the Beamos/],
        ['ganontika_scene', FREEZARD, 'water_trial', /beat both Freezards/],
    ])('%s: a door stays barred until its room is cleared, and the step says what to beat (enemy %i)', (name, enemy, id, says) => {
        const { rooms, clearedRooms } = sceneOf(name);
        expect(clearedRooms.filter(room => room !== null && rooms.get(room)?.some(a => a.id === enemy))).not.toEqual([]);
        expect(walkthrough.chapters.flatMap(c => c.steps).find(s => s.id === id)?.text).toMatch(says);
    });

    it('the Ice Cavern: its red ice, silver rupees and bars are the ones its steps go by', () => {
        const [RED_ICE, SILVER_RUPEE, BARS, FREEZARD_HERE, WOLFOS, BLUE_FLAMES] = [0xef, 0x117, 0x1c8, FREEZARD, 0x1af, 0xf0];
        const { rooms, chests, clearedRooms } = sceneOf('ice_doukutu_scene');
        const inRoom = (room: number, id: number) => (rooms.get(room) ?? []).filter(a => a.id === id).map(a => a.params);
        /* a wall of it is type 3; its switch is the low six bits (z_bg_ice_shelter.c) */
        const walls = inRoom(3, RED_ICE).filter(p => ((p >> 8) & 7) === 3).map(p => p & 0x3f);
        expect(walls).toContain(ICE_SWITCHES.westWall);
        expect(walls).toHaveLength(2);
        /* five of type 1 to take, and the switch they set between them (z_en_g_switch.c) */
        const taken = (room: number) => inRoom(room, SILVER_RUPEE).filter(p => p >> 12 === 1).map(p => p & 0x3f);
        expect([taken(3), taken(5)]).toEqual([Array(5).fill(ICE_BLADE_RUPEES), Array(5).fill(ICE_SWITCHES.blockRupees)]);
        /* bars of type 1 go by a switch, the others by their room's enemies (z_bg_ice_shutter.c) */
        expect([1, 3, 5].map(room => inRoom(room, BARS))).toEqual([[0x100], [(ICE_BLADE_RUPEES << 8) | 1], [(ICE_SWITCHES.blockRupees << 8) | 1]]);
        expect(inRoom(1, FREEZARD_HERE).length).toBeGreaterThan(2);
        expect([5, 9, 11].map(room => inRoom(room, BLUE_FLAMES).length)).toEqual([1, 1, 1]);
        /* the last room: one White Wolfos, the way back barred until it is beaten, and the boots' chest (GetItemID 0x2e) */
        expect(inRoom(7, WOLFOS).map(p => p & 0xff)).toEqual([1]);
        expect(clearedRooms).toEqual([7]);
        expect(chests.get(2)).toBe(0x2e);
        expect(ICE_CAVERN_STEPS.at(-1)?.pinId).toBe('chest_2');
    });

    it('no Like Like waits by the Spirit Temple’s chest that the new shield opens the way to', () => {
        const [flag] = flagsOf(SPIRIT_ADULT_STEPS.find(s => s.id === 'spirit_light_key')?.done, 'chests').map(f => f - 6 * 32);
        const room = [...sceneOf('jyasinzou_scene').rooms.values()].find(list => list.some(a => a.id === EN_BOX && (a.params & 0x1f) === flag));
        expect(room).toBeDefined();
        expect(room?.filter(a => a.id === LIKE_LIKE)).toEqual([]);
    });

    it('half of the Light trial’s chests round its key are ice traps', () => {
        const { rooms } = sceneOf('ganontika_scene');
        const chests = [...rooms.values()].map(list => list.filter(a => a.id === EN_BOX).map(a => (a.params >> 5) & 0x7f));
        const trial = chests.find(items => items.filter(gi => gi === GI_SMALL_KEY).length === 2);
        /* two keys: the one in the middle, and the one the song brings */
        expect(trial?.filter(gi => gi === GI_ICE_TRAP)).toHaveLength(((trial?.length ?? 0) - 2) / 2);
    });
});
