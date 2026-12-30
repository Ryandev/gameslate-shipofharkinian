import { evaluate, type Condition, type GameState } from '@mabelguide/sdk';
import { afterAll, describe, expect, it } from 'vitest';
import { MM_BOSS_LAIRS } from '../../../2ship2harkinian/boss-pins.js';
import { decodeTwoShipSnapshot } from '../../../2ship2harkinian/decode.js';
import { mmSnapshot } from '../../../2ship2harkinian/fixtures/snapshots.js';
import { OOT_BOSS_LAIRS } from '../../../ship-of-harkinian/boss-pins.js';
import { decodeSohSnapshot } from '../../../ship-of-harkinian/decode.js';
import { sohSnapshot } from '../../../ship-of-harkinian/fixtures/snapshots.js';
import { MM_SCENES } from '../data/mm-scenes.js';
import { OOT_SCENES } from '../data/oot-scenes.js';
import type { ZeldaGame } from '../icons.js';
import { ARCHIVES, closeArchives, openArchive } from './archive-files.js';
import { bossPins } from './boss-pins.js';
import { buildLocationMap } from './location.js';
import { classifyActor } from './room-pins.js';
import type { ActorSpawn } from './scene-commands.js';
import { readSceneData } from './scene-data.js';
import { getSceneNumber } from './scene-numbers.js';

afterAll(closeArchives);

const actor = (id: number, x = 0): ActorSpawn => ({ id, x, y: 5, z: 7, rotX: 0, rotZ: 0, params: 0 });
const ROOM = 1;

function pinOf(game: ZeldaGame, locationId: string) {
    const spec = (game === 'oot' ? OOT_SCENES : MM_SCENES).find(s => s.id === locationId);
    const lair = (game === 'oot' ? OOT_BOSS_LAIRS : MM_BOSS_LAIRS)[locationId];
    if (!spec || !lair) throw new Error(`no lair ${locationId}`);
    /* MM's actor ids carry rotation flags above the id */
    const listed = game === 'mm' ? lair.actorId | 0x4000 : lair.actorId;
    const sceneNum = getSceneNumber(game, spec);
    const [pin] = bossPins({ game, locationId, sceneNum, actors: new Map([[ROOM, [actor(1), actor(listed, 40)]]]) });
    if (!pin) throw new Error(`no pin in ${locationId}`);
    return { pin, sceneNum };
}

const state = (over: Partial<GameState>): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'elsewhere',
    position: null,
    inventory: [],
    counters: {},
    objectives: {},
    flags: { things_moved: false },
    flagSets: { clears: Array<number>(500).fill(0), eventChkInf: Array<number>(28).fill(0), weekEvents: Array<number>(100).fill(0) },
    ...over,
});
const withBit = (set: string, index: number, mask: number): GameState => {
    const base = state({});
    const bytes = [...(base.flagSets?.[set] ?? [])];
    bytes[index] = mask;
    return { ...base, flagSets: { ...base.flagSets, [set]: bytes } };
};
const isMet = (c: Condition | undefined, s: GameState): boolean => c !== undefined && evaluate(c, s) === 'met';

const OOT_NAMES: Array<[string, string, number | undefined]> = [
    ['deku_tree_boss', 'Queen Gohma', 0x70],
    ['dodongos_cavern_boss', 'King Dodongo', 0x71],
    ['jabu_jabu_boss', 'Barinade', 0x76],
    ['forest_temple_boss', 'Phantom Ganon', 0x72],
    ['fire_temple_boss', 'Volvagia', 0x73],
    ['water_temple_boss', 'Morpha', 0x74],
    ['spirit_temple_boss', 'Twinrova', 0x75],
    ['shadow_temple_boss', 'Bongo Bongo', 0x77],
    ['ganondorf_boss', 'Ganondorf', 0x78],
    ['ganon_boss', 'Ganon', undefined],
];

describe('OOT-120: a boss has a pin in its lair, named once met', () => {
    it.each(OOT_NAMES)('%s: %s', (locationId, name, begun) => {
        const { pin, sceneNum } = pinOf('oot', locationId);
        expect(pin).toMatchObject({ label: name, category: 'bosses', world: [40, 5, 7] });
        expect(pin.spoilerFree).toBeUndefined();
        expect(isMet(pin.revealWhen, state({}))).toBe(false);
        expect(isMet(pin.revealWhen, state({ locationId }))).toBe(true);
        if (begun !== undefined) {
            const fought = withBit('eventChkInf', begun >> 3, 1 << (begun & 7));
            expect(isMet(pin.revealWhen, fought)).toBe(true);
            /* a Boss Rush starts with every fight marked begun */
            expect(isMet(pin.revealWhen, { ...fought, flags: { things_moved: true } })).toBe(false);
        }
        const won = withBit('clears', sceneNum * 4, 1 << ROOM);
        const isRecorded = !['ganondorf_boss', 'ganon_boss'].includes(locationId);
        expect(isMet(pin.collectedBy, won)).toBe(isRecorded);
        expect(isMet(pin.revealWhen, won)).toBe(isRecorded);
        expect(isMet(pin.collectedBy, state({ locationId }))).toBe(false);
    });

    it('covers every lair, and pins nothing elsewhere', () => {
        expect(OOT_NAMES.map(([id]) => id).sort()).toEqual(Object.keys(OOT_BOSS_LAIRS).sort());
        expect(bossPins({ game: 'oot', locationId: 'deku_tree', sceneNum: 0, actors: new Map([[0, [actor(0x28)]]]) })).toEqual([]);
    });

    /* the quest ids of z64save.h, through the decoder: how it reports a file's kind is its own affair */
    it.each([
        ['the plain game', 0, 'met'],
        ['Master Quest', 1, 'met'],
        ['a randomizer', 2, 'unmet'],
        ['a Boss Rush, which starts with every fight marked begun', 3, 'unmet'],
    ] as const)('goes by the fights begun in %s as it should', (_kind, questId, expected) => {
        const eventChkInf = Array<number>(14).fill(0);
        eventChkInf[7] = 0x1ff;
        const read = decodeSohSnapshot({ ...sohSnapshot(), questId, eventChkInf });
        const named = OOT_NAMES.filter(([, , begun]) => begun !== undefined).map(([id]) => pinOf('oot', id).pin.revealWhen);
        expect(named).toHaveLength(9);
        expect(named.map(c => isMet(c, read))).toEqual(named.map(() => expected === 'met'));
    });

    it('fails a lair that lists its boss nowhere or twice', () => {
        const lair = (list: ActorSpawn[]) => () =>
            bossPins({ game: 'oot', locationId: 'deku_tree_boss', sceneNum: 0x11, actors: new Map([[0, list]]) });
        expect(lair([])).toThrow('0 times');
        expect(lair([actor(0x28), actor(0x28)])).toThrow('2 times');
    });
});

const MM_NAMES: Array<[string, string, [number, number] | undefined, string | undefined]> = [
    ['odolwas_lair', 'Odolwa', [20, 0x02], 'remains_odolwa'],
    ['gohts_lair', 'Goht', [33, 0x80], 'remains_goht'],
    ['gyorgs_lair', 'Gyorg', [55, 0x80], 'remains_gyorg'],
    ['twinmolds_lair', 'Twinmold', [52, 0x20], 'remains_twinmold'],
    ['majoras_lair', 'Majora', undefined, undefined],
];

describe('MM-120: a boss has a pin in its lair, named once met', () => {
    it.each(MM_NAMES)('%s: %s', (locationId, name, week, remains) => {
        const { pin } = pinOf('mm', locationId);
        expect(pin).toMatchObject({ label: name, category: 'bosses', world: [40, 5, 7] });
        expect(isMet(pin.revealWhen, state({}))).toBe(false);
        expect(isMet(pin.revealWhen, state({ locationId }))).toBe(true);
        if (!week || !remains) {
            expect(pin.collectedBy).toBeUndefined();
            return;
        }
        const won = withBit('weekEvents', ...week);
        expect(isMet(pin.collectedBy, won)).toBe(true);
        expect(isMet(pin.revealWhen, won)).toBe(true);
        /* the Song of Time brings the boss back: still named, no longer beaten */
        const nextCycle = state({ inventory: [remains], variant: 'vanilla' });
        expect(isMet(pin.collectedBy, nextCycle)).toBe(false);
        expect(isMet(pin.revealWhen, nextCycle)).toBe(true);
        /* a randomizer's save, where they may come from anywhere, reads as another variant */
        expect(isMet(pin.revealWhen, { ...nextCycle, variant: 'other' })).toBe(false);
    });

    /* the save types of z64save.h, through the decoder: how it reports a file's kind is its own affair */
    it.each([
        ['the plain game', 0, 'met'],
        ['a randomizer, which may hand them out anywhere', 1, 'unmet'],
    ] as const)('goes by the remains held in %s as it should', (_kind, saveType, expected) => {
        const read = decodeTwoShipSnapshot({ ...mmSnapshot(), saveType, questItems: 0x0f });
        const named = MM_NAMES.filter(([, , , remains]) => remains).map(([id]) => pinOf('mm', id).pin.revealWhen);
        expect(named).toHaveLength(4);
        expect(named.map(c => isMet(c, read))).toEqual(named.map(() => expected === 'met'));
    });

    it('covers every lair; Wart is an enemy as any other', () => {
        expect(MM_NAMES.map(([id]) => id).sort()).toEqual(Object.keys(MM_BOSS_LAIRS).sort());
        expect(classifyActor('mm', 'S', actor(0x12c))).toMatchObject({ label: 'Wart', kind: 'enemy' });
    });
});

describe.each([
    ['oot', 'OOT-120', OOT_SCENES, OOT_BOSS_LAIRS],
    ['mm', 'MM-120', MM_SCENES, MM_BOSS_LAIRS],
] as const)('%s bosses in the archive', (game, criterion, scenes, lairs) => {
    it.skipIf(!ARCHIVES[game])(`${criterion}: every lair's map has its boss once`, () => {
        const file = ARCHIVES[game];
        if (!file) throw new Error('no archive');
        const found = Object.keys(lairs).map(id => {
            const spec = scenes.find(s => s.id === id);
            const data = spec && readSceneData(openArchive(file), game, spec.scene);
            const map = spec && data && buildLocationMap(game, spec, data);
            return [id, map?.layers.flatMap(l => l.layer.landmarks).filter(p => p.category === 'bosses').length];
        });
        expect(found).toEqual(Object.keys(lairs).map(id => [id, 1]));
    });
});
