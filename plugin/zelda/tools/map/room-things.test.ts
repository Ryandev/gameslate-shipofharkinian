import { RoomThingSchema } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { mmRoomClearedBy, mmSwitchSetBy, ootSwitchSetBy } from '../../live.js';
import { MASTER_QUEST, MASTER_QUEST_DUNGEONS } from '../../../ship-of-harkinian/catalogue/master-quest.js';
import { MM_ROOM_THINGS, OOT_ROOM_THINGS } from '../../room-things.js';
import type { ZeldaGame } from '../icons.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import { DOOR_ACTORS } from './door-rules.js';
import { buildLocationMap } from './location.js';
import { roomThings } from './room-things.js';
import type { ActorSpawn, TransitionActor } from './scene-commands.js';
import { readSceneData } from './scene-data.js';

/* The switches of a room and what they raise or open (core CHAT-20), over made-up rooms, then over the
 * player's own archives (gated on ZELDA_MM_O2R / ZELDA_OOT_O2R). */

const SCENE = 0x21;
const ROOM = 4;
const [MM_SWITCH, OOT_SWITCH, GORON_SWITCH] = [0x93, 0x12a, 0x1e4];
const spawn = (id: number, params: number, x = 0): ActorSpawn => ({ id, x, y: 1, z: 2, rotX: 0, rotZ: 0, params });
const goron = (row: number, flag: number, x = 0, isPillarSized = true) =>
    spawn(GORON_SWITCH, row | (isPillarSized ? 0x10 : 0) | (flag << 8), x);
const things = (game: ZeldaGame, actors: ActorSpawn[], doors: TransitionActor[] = []) =>
    roomThings({ game, sceneNum: SCENE, sceneKey: 'made_up', doors }, new Map([[ROOM, actors]]), { rooms: [ROOM] });
const shutter = (type: number, flag: number, over: Partial<TransitionActor> = {}): TransitionActor => ({
    front: 1,
    back: ROOM,
    id: DOOR_ACTORS.mm.doorShutter,
    x: 1000,
    y: 0,
    z: 0,
    rotY: 0,
    params: (type << 7) | flag,
    ...over,
});

describe("MM-216: MM's Goron switches (Bg_Hakugin_Switch)", () => {
    it('a yellow switch raises its pillar and blocks, and the pillar sinks the blocks', () => {
        const [sw, pillar, block] = things('mm', [goron(1, 5, 0, false), goron(1, 5), goron(2, 5), goron(3, 6)]);
        const set = mmSwitchSetBy(SCENE, 5);
        expect(sw).toMatchObject({ kind: 'yellow_pillar_switch', usedWhen: set, changes: [pillar?.id, block?.id] });
        expect(pillar).toMatchObject({ kind: 'yellow_pillar', usedWhen: set, changes: [block?.id] });
        /* they rise and sink: each at its own place, and the pack says so, so no height is said of it */
        expect([pillar?.world[1], block?.world[1]]).toEqual([1, 1]);
        const moving = MM_ROOM_THINGS.filter(k => k.moves).map(k => k.id);
        expect(moving).toEqual(['yellow_pillar', 'yellow_block', 'yellow_door_block', 'green_block']);
        expect(block).toMatchObject({ kind: 'yellow_block', usedWhen: set });
        expect(block).not.toHaveProperty('changes');
    });

    it('a yellow switch with no pillar of its flag here is not said to raise one', () => {
        const [sw] = things('mm', [goron(1, 5, 0, false), goron(1, 6)]);
        expect(sw?.kind).toBe('yellow_goron_switch');
        expect(MM_ROOM_THINGS.find(k => k.id === sw?.kind)).not.toHaveProperty('does');
    });

    it('a green switch raises the green block of its own flag', () => {
        const [sw, block, other] = things('mm', [goron(4, 6), goron(3, 6), goron(3, 7)]);
        expect(sw).toMatchObject({ kind: 'green_goron_switch', changes: [block?.id] });
        expect([block?.kind, other?.kind]).toEqual(['green_block', 'green_block']);
    });

    it('a yellow block beside one of the room’s doors is told apart', () => {
        const doors = [shutter(0, 0, { x: 1040 })];
        const [near, far] = things('mm', [goron(2, 5, 1000), goron(2, 5, 500)], doors);
        expect([near?.kind, far?.kind]).toEqual(['yellow_door_block', 'yellow_block']);
    });

    it('the door a yellow block stands in names it, and the pillar that sinks it', () => {
        const doors = [shutter(0, 0, { x: 1040 }), shutter(0, 0, { x: 3000 })];
        const all = things('mm', [goron(1, 5), goron(2, 5, 1000), goron(2, 6, 500)], doors);
        const [pillar, block] = all;
        const barred = all.filter(t => t.barredBy);
        expect(barred).toEqual([
            { id: 'door_0_r4', kind: 'door', room: ROOM, world: [1040, 0, 0], barredBy: [{ thing: block?.id, until: [pillar?.id] }] },
        ]);
    });

    it('a door with a bar of its own keeps it, and one no pillar here clears says only what bars it', () => {
        const all = things('mm', [goron(2, 5, 1000)], [shutter(2, 9, { x: 1040 })]);
        expect(all.map(t => t.kind)).toEqual(['yellow_door_block', 'barred_door']);
        expect(all[1]).toMatchObject({ usedWhen: mmSwitchSetBy(SCENE, 9), barredBy: [{ thing: all[0]?.id }] });
    });

    it('a door on another floor, or what only changes rooms, is not the one it stands in', () => {
        const kindBeside = (over: Partial<TransitionActor>) =>
            things('mm', [goron(2, 5, 1000)], [shutter(0, 0, { x: 1040, ...over })]).map(t => t.kind);
        expect(kindBeside({ y: 170 })).toEqual(['yellow_door_block', 'door']);
        expect(kindBeside({ y: 600 })).toEqual(['yellow_block']);
        expect(kindBeside({ id: 0x100 })).toEqual(['yellow_block']);
    });

    it.each([
        ['a small key', shutter(4, 9)],
        ['the boss key', shutter(5, 9)],
        ['hearts', shutter(6, 9)],
        ['no way through from here', shutter(3, 9)],
        ['the clock', shutter(0, 0, { id: DOOR_ACTORS.mm.enDoor })],
    ])('a door with a lock of its own (%s) is not said to be free of what stands in it', (_name, door) => {
        const all = things('mm', [goron(2, 5, 1000)], [{ ...door, x: 1040 }]);
        expect(all.map(t => t.kind)).toEqual(['yellow_door_block']);
    });

    it('a door names four things that stand in it, each with four that move it, the most the sdk takes', () => {
        const pillars = Array.from({ length: 6 }, () => goron(1, 5));
        const blocks = Array.from({ length: 6 }, () => goron(2, 5, 1000));
        const bars = things('mm', [...pillars, ...blocks], [shutter(0, 0, { x: 1040 })]).find(t => t.barredBy);
        expect(bars?.barredBy?.map(b => b.until?.length)).toEqual([4, 4, 4, 4]);
        expect(RoomThingSchema.safeParse(bars).success).toBe(true);
    });

    it('one of a row the game has none of stops the build', () => {
        expect(() => things('mm', [goron(6, 1)])).toThrow('row 6');
    });
});

describe('MM-216, OOT-210: switches both games have (Obj_Switch)', () => {
    const objSwitch = (type: number, flag: number, subtype = 0) => type | (subtype << 4) | (flag << 8);
    it.each([
        ['mm', 0, 0, 'floor_switch'],
        ['mm', 0, 2, 'held_floor_switch'],
        ['mm', 2, 0, 'eye_switch'],
        ['mm', 2, 8, 'frozen_eye_switch'],
        ['mm', 4, 0, 'crystal_switch'],
        ['mm', 5, 0, 'big_floor_switch'],
        ['mm', 5, 2, 'held_big_floor_switch'],
        ['oot', 1, 0, 'rusty_floor_switch'],
        ['oot', 3, 4, 'crystal_switch'],
    ] as const)('%s type %i, subtype %i: %s', (game, type, subtype, kind) => {
        const [it_] = things(game, [spawn(game === 'mm' ? MM_SWITCH : OOT_SWITCH, objSwitch(type, 3, subtype))]);
        expect(it_).toMatchObject({
            kind,
            room: ROOM,
            usedWhen: game === 'mm' ? mmSwitchSetBy(SCENE, 3) : ootSwitchSetBy(SCENE, 3),
        });
    });

    it('one whose flag OoT doesn’t save has no state, so it reads "not read"', () => {
        const [sw] = things('oot', [spawn(OOT_SWITCH, objSwitch(0, 0x25))]);
        expect(sw?.kind).toBe('floor_switch');
        expect(sw).not.toHaveProperty('usedWhen');
    });

    it('a floor switch that hangs upside down is one on the ceiling, which nothing is said to work', () => {
        const hung = (type: number, over: Partial<ActorSpawn> = {}) =>
            things('mm', [{ ...spawn(MM_SWITCH, objSwitch(type, 3)), rotX: 180 << 7, ...over }]).map(t => t.kind);
        expect([hung(0), hung(5)]).toEqual([['ceiling_switch'], ['ceiling_switch']]);
        /* a crystal can be hit either way up; the id's bit says the word is no turn */
        expect(hung(3)).toEqual(['crystal_switch']);
        expect(hung(0, { id: MM_SWITCH | 0x4000 })).toEqual(['floor_switch']);
        expect(MM_ROOM_THINGS.find(k => k.id === 'ceiling_switch')).not.toHaveProperty('workedBy');
    });

    it('one that clears its flag while pressed is used while the flag is clear', () => {
        const [sw] = things('mm', [spawn(MM_SWITCH, objSwitch(0, 3, 3))]);
        expect(sw?.usedWhen).toEqual({ not: mmSwitchSetBy(SCENE, 3) });
    });

    it('one only the Lens of Truth shows waits until it has been worked', () => {
        const [sw] = things('mm', [spawn(MM_SWITCH, objSwitch(2, 3) | 8)]);
        expect(sw?.revealWhen).toEqual(mmSwitchSetBy(SCENE, 3));
    });
});

describe('MM-216, OOT-210: barred doors', () => {
    it('a switch opens the door of its flag, from the room it is barred from', () => {
        const doors = [shutter(2, 9), shutter(1, 0), shutter(2, 9, { front: ROOM, back: 1 }), shutter(0, 0)];
        const [sw, ...rest] = things('mm', [spawn(MM_SWITCH, 9 << 8)], doors);
        expect(rest.map(t => t.kind)).toEqual(['switch_door', 'clear_door']);
        expect(sw?.changes).toEqual([rest[0]?.id]);
        expect(rest[1]?.usedWhen).toEqual(mmRoomClearedBy(SCENE, ROOM));
    });

    it('a switch the player can’t see, or reach, is not said to open a door', () => {
        const doorBy = (over: Partial<ActorSpawn>) =>
            things('mm', [{ ...spawn(MM_SWITCH, 9 << 8), ...over }], [shutter(2, 9)])[1]?.kind;
        expect(doorBy({})).toBe('switch_door');
        expect(doorBy({ params: (9 << 8) | 8 })).toBe('barred_door');
        expect(doorBy({ rotX: 180 << 7 })).toBe('barred_door');
    });

    it('from its front, one of types 7 and 6 waits for that room’s fight', () => {
        const front = (type: number, over: Partial<TransitionActor> = {}) =>
            things('mm', [], [shutter(type, 9, { front: ROOM, back: 1, ...over })]);
        for (const type of [6, 7])
            expect(front(type)).toEqual([
                expect.objectContaining({ kind: 'clear_door', usedWhen: mmRoomClearedBy(SCENE, ROOM) }),
            ]);
        for (const type of [0, 1, 2, 3, 4, 5]) expect(front(type), `type ${type}`).toEqual([]);
        /* and from its back 7 waits for its switch, 6 for hearts, which isn't placed */
        expect(things('mm', [], [shutter(7, 9), shutter(6, 9)]).map(t => t.kind)).toEqual(['barred_door']);
    });

    it('a door no switch of this room opens says nothing of what does', () => {
        const [door] = things('mm', [spawn(MM_SWITCH, 8 << 8)], [shutter(2, 9)]).slice(1);
        expect(door).toMatchObject({ kind: 'barred_door', usedWhen: mmSwitchSetBy(SCENE, 9) });
        for (const kinds of [MM_ROOM_THINGS, OOT_ROOM_THINGS])
            expect(kinds.find(k => k.id === 'barred_door')).toEqual({
                id: 'barred_door',
                name: 'Barred door',
                states: { used: 'open', unused: 'shut' },
            });
    });
});

afterAll(closeArchives);
describe.each(['mm', 'oot'] as const)('MM-216, OOT-210: every place of the archive: %s', game => {
    const file = ARCHIVES[game];
    it.skipIf(!file)(
        'each thing has a kind the pack words, an id of its own, and changes only its room’s',
        () => {
            const base = openArchive(file ?? '');
            const kinds = new Set((game === 'mm' ? MM_ROOM_THINGS : OOT_ROOM_THINGS).map(k => k.id));
            let [seen, plainOnly] = [0, 0];
            for (const spec of game === 'mm' ? MM_SCENES : OOT_SCENES) {
                const data = readSceneData(base, game, spec.scene);
                const layers = (data && buildLocationMap(game, spec, data))?.layers ?? [];
                const all = layers.flatMap(l => l.layer.things ?? []);
                const roomOf = new Map(all.map(t => [t.id, t.room]));
                expect(roomOf.size, spec.id).toBe(all.length);
                /* the room files are the plain game's: a dungeon Master Quest lays out anew has none of it */
                const isPlainOnly = game === 'oot' && MASTER_QUEST_DUNGEONS.some(id => id === spec.id);
                const whens = all.map(t => t.when);
                expect(whens, spec.id).toEqual(whens.map(() => (isPlainOnly ? { not: MASTER_QUEST } : undefined)));
                if (isPlainOnly) plainOnly += all.length;
                for (const t of all) {
                    expect(kinds, `${spec.id} ${t.id}`).toContain(t.kind);
                    const named = [...(t.changes ?? []), ...(t.barredBy ?? []).flatMap(b => [b.thing, ...(b.until ?? [])])];
                    for (const id of named) expect(roomOf.get(id), `${spec.id} ${t.id}`).toBe(t.room);
                }
                seen += all.length;
            }
            expect(seen).toBeGreaterThan(0);
            expect(plainOnly > 0).toBe(game === 'oot');
        },
        300_000,
    );

    it.skipIf(game !== 'mm' || !file)("Snowhead's room of two Goron switches: what raises what", () => {
        const spec = MM_SCENES.find(s => s.id === 'snowhead_temple');
        if (!spec) throw new Error('no Snowhead Temple');
        const data = readSceneData(openArchive(file ?? ''), 'mm', spec.scene);
        const layers = (data && buildLocationMap('mm', spec, data))?.layers ?? [];
        const here = layers.flatMap(l => l.layer.things ?? []).filter(t => t.room === 8);
        const kindOf = new Map(here.map(t => [t.id, t.kind]));
        const says = here.map(t => [t.kind, (t.changes ?? []).map(id => kindOf.get(id)).sort()]);
        expect(says).toEqual([
            ['yellow_pillar_switch', ['yellow_door_block', 'yellow_pillar']],
            ['yellow_pillar', ['yellow_door_block']],
            ['yellow_door_block', []],
            ['green_block', []],
            ['green_goron_switch', ['green_block']],
            ['door', []],
        ]);
        const bars = here.flatMap(t => t.barredBy ?? []);
        expect(bars.map(b => [kindOf.get(b.thing), b.until?.map(id => kindOf.get(id))])).toEqual([
            ['yellow_door_block', ['yellow_pillar']],
        ]);
    });
});
