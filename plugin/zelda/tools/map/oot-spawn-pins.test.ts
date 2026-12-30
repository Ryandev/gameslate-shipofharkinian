import { evaluate, isPinHidden, type GameState } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import pack from '../../../ship-of-harkinian/pack.js';
import { ootGoalPins, ootKeyPins, ootPrizePins, ootSideQuestPins } from './oot-spawn-pins.js';
import type { ActorSpawn } from './scene-commands.js';

const SCENE = 8;
const [ITEM, POT, FIGHTER, CORRIDOR] = [0x15, 0xbb, 0x197, 0x68];
const spawn = (id: number, params: number, x = 0): ActorSpawn => ({ id, x, y: 1, z: 2, rotX: 0, rotZ: 0, params });
const pinsFor = (...spawns: ActorSpawn[]) => ootKeyPins(SCENE, [new Map([[3, spawns]])]);

const state = (flagSets: Record<string, number[]>): GameState => ({
    phase: 'in_stage',
    provenance: { source: 'ram', asOf: 0 },
    locationId: 'bottom_of_the_well',
    position: null,
    inventory: [],
    objectives: {},
    flags: {},
    flagSets,
});
const wordOf = (flag: number) => {
    const bytes = new Array<number>(0x65 * 4).fill(0);
    bytes[SCENE * 4 + (flag >> 3)] = 1 << (flag & 7);
    return bytes;
};

describe('OOT-80: keys that no chest in a room holds', () => {
    it.each([
        ['one lying loose', spawn(ITEM, 0x0111, 7), 1],
        ['one in a spinning pot', spawn(POT, 0x0001, 7), 1],
        ['one a Gerudo fighter drops', spawn(FIGHTER, 0x0c00, 7), 12],
    ])('%s goes by its collectible flag, in that scene’s word', (_, actor, flag) => {
        const [pin, ...rest] = pinsFor(actor);
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id: `key_c${flag}`, label: 'Small Key', kind: 'objective', world: [7, 1, 2] });
        if (!pin?.collectedBy) throw new Error('untracked');
        const none = new Array<number>(0x65 * 4).fill(0);
        expect(evaluate(pin.collectedBy, state({ collect: none, chests: wordOf(flag) }))).toBe('unmet');
        expect(evaluate(pin.collectedBy, state({ collect: wordOf(flag), chests: none }))).toBe('met');
    });

    it('pins nothing where there is no key: another item, a pot or a fighter without one', () => {
        expect(pinsFor(spawn(ITEM, 0x0106), spawn(POT, 0x3f), spawn(FIGHTER, 0), spawn(0x16, 0x0111))).toEqual([]);
    });

    it('is one pin when both ages see it', () => {
        const room = new Map([[3, [spawn(ITEM, 0x0111)]]]);
        expect(ootKeyPins(SCENE, [room, room])).toHaveLength(1);
    });

    it('pins the chest the twisted corridor makes, and not its twin or the halls beyond', () => {
        const pins = pinsFor(spawn(CORRIDOR, 0x8000), spawn(CORRIDOR, 0x4000), spawn(CORRIDOR, 0x0320, 7));
        expect(pins).toHaveLength(1);
        expect(pins[0]).toMatchObject({ id: 'chest_14', label: 'Boss Key Chest', world: [7, 1, 2] });
        if (!pins[0]?.collectedBy) throw new Error('untracked');
        expect(evaluate(pins[0].collectedBy, state({ chests: wordOf(14) }))).toBe('met');
        expect(evaluate(pins[0].collectedBy, state({ chests: wordOf(13) }))).toBe('unmet');
    });

    it('is drawn as a small key', () => {
        const rule = pack.catalogue.pinRules?.find(r => r.match.label === 'Small Key');
        expect(rule?.icon).toBe('small_key');
    });
});

describe('OOT-85: who gives a bigger quiver or seed bag, where no other pin says so', () => {
    const [GERUDO, TARGET] = [0x138, 0x1a3];
    const prizes = (...spawns: ActorSpawn[]) => ootPrizePins([new Map([[0, spawns]]), new Map([[0, spawns]])]);

    it('the woman of the archery, once for both ages, and none of the other Gerudo', () => {
        expect(prizes(spawn(GERUDO, 0x46), spawn(GERUDO, 0x00), spawn(GERUDO, 0xff45, 7))).toEqual([
            { id: 'archery', label: 'Horseback Archery', kind: 'poi', world: [7, 1, 2], cell: 'room-0' },
        ]);
    });

    it('the hanging target, done once its prize is given', () => {
        const [pin, ...rest] = prizes(spawn(TARGET, 0, 7));
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id: 'woods_target', label: 'Hanging Target', world: [7, 1, 2] });
        if (!pin?.collectedBy) throw new Error('untracked');
        /* flag 0x1d is byte 3, bit 5 */
        expect(evaluate(pin.collectedBy, state({ itemGetInf: [0, 0, 0, 1 << 5] }))).toBe('met');
        expect(evaluate(pin.collectedBy, state({ itemGetInf: [0, 0, 0, 0xff & ~(1 << 5)] }))).toBe('unmet');
    });
});

describe('OOT-134: what a step of the walkthrough ends at, where no other pin says so', () => {
    const [ETCETERA, BARRIER] = [0x10f, 0x1a7];
    const goals = (...spawns: ActorSpawn[]) => ootGoalPins([new Map([[0, spawns]])]);
    const eventSet = (flag: number): GameState => {
        const eventChkInf = new Array<number>(28).fill(0);
        eventChkInf[flag >> 3] = 1 << (flag & 7);
        return state({ eventChkInf });
    };

    it('the letter on the lake bed, and nothing else lying about', () => {
        const [pin, ...rest] = goals(spawn(ETCETERA, 0x0001, 7), spawn(ETCETERA, 0x0007), spawn(ITEM, 0x0001));
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id: 'letter', label: 'Letter in a Bottle', world: [7, 1, 2] });
        if (!pin?.collectedBy) throw new Error('untracked');
        expect(evaluate(pin.collectedBy, eventSet(0x31))).toBe('met');
        expect(evaluate(pin.collectedBy, eventSet(0x32))).toBe('unmet');
    });

    it.each([
        [6, 'trial_forest', 'Forest Trial Orb', 0xbb],
        [1, 'trial_water', 'Water Trial Orb', 0xbc],
        [4, 'trial_shadow', 'Shadow Trial Orb', 0xbd],
        [3, 'trial_fire', 'Fire Trial Orb', 0xbe],
        [2, 'trial_light', 'Light Trial Orb', 0xbf],
        [5, 'trial_spirit', 'Spirit Trial Orb', 0xad],
    ])('the orb of trial %i is %s, done when its barrier goes', (params, id, label, flag) => {
        const [pin, ...rest] = goals(spawn(BARRIER, params, 7));
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id, label, world: [7, 1, 2] });
        if (!pin?.collectedBy) throw new Error('untracked');
        expect(evaluate(pin.collectedBy, eventSet(flag))).toBe('met');
        expect(evaluate(pin.collectedBy, eventSet(flag ^ 1))).toBe('unmet');
    });

    it('leaves out the barrier round the tower, which no trial ends at', () => expect(goals(spawn(BARRIER, 0))).toEqual([]));
});

describe('OOT-171: whom a side quest points at, where only a later day has them', () => {
    const [FIELD, TRAIL, LAKE, VALLEY, WOODS, RANCH, VILLAGE] = [0x51, 0x60, 0x57, 0x5a, 0x5b, 0x63, 0x52];
    const [IN, TORYO, HS, MM, KO, SUN, GO2] = [0xcb, 0x132, 0x13f, 0x162, 0x163, 0x183, 0x1ae];
    const at = (scene: number, ...spawns: ActorSpawn[]) => ootSideQuestPins(scene, [new Map(), new Map([[0, spawns]])]);
    const grown = { inventory: ['master_sword'] };
    const stones = { inventory: ['kokiri_emerald', 'goron_ruby', 'zora_sapphire'], flags: { age_child: true } };
    const given = { ...grown, flagSets: { itemGetInf: [0, 0, 0, 0, 0, 0, 1, 0] } };
    const notGiven = { ...grown, flagSets: { itemGetInf: Array<number>(8).fill(0) } };

    it.each([
        ['Biggoron', TRAIL, spawn(GO2, 0x3e2, 7), 'biggoron', 'Biggoron', grown, {}],
        ['the carpenters’ boss', VALLEY, spawn(TORYO, 0, 7), 'carpenter_boss', 'Carpenter Boss', grown, {}],
        ['the carpenter’s son, till he has the mushroom to give', WOODS, spawn(HS, 0, 7), 'carpenters_son', "Carpenter's Son", notGiven, given],
        ['the girl who stands there after him', WOODS, spawn(KO, 0xff0c, 7), 'kokiri_girl', 'Kokiri', { inventory: ['master_sword', 'odd_potion'] }, given],
        ['the running man', FIELD, spawn(MM, 0, 7), 'running_man', 'Running Man', stones, { ...stones, flags: { age_child: false } }],
        ['the running man, short of a stone', FIELD, spawn(MM, 0, 7), 'running_man', 'Running Man', stones, { flags: { age_child: true } }],
        ['the ranch’s horses', RANCH, spawn(IN, 2, 7), 'horse_rides', 'Horse Rides', { ...grown, flags: { epona_obtained: false } }, {}],
        ['the ranch’s horses, till she is won', RANCH, spawn(IN, 2, 7), 'horse_rides', 'Horse Rides', { ...grown, flags: { epona_obtained: false } }, { ...grown, flags: { epona_obtained: true } }],
        ['the sun to shoot', LAKE, spawn(SUN, 0xff01, 7), 'sunrise_spot', 'Sunrise Spot', grown, {}],
    ])('%s', (_, scene, actor, id, label, there, notYet) => {
        const [pin, ...rest] = at(scene, actor);
        expect(rest).toEqual([]);
        expect(pin).toMatchObject({ id, label, world: [7, 1, 2] });
        if (!pin) throw new Error('no pin');
        const hidden = (more: Partial<GameState>) => isPinHidden(pin, [], { ...state({}), ...more });
        expect([hidden(there), hidden(notYet)]).toEqual([false, true]);
    });

    it('marks nobody a pin of theirs already stands for, and none of their kind who want nothing', () => {
        expect(at(VILLAGE, spawn(TORYO, 0), spawn(KO, 0xff0c))).toEqual([]);
        expect(at(WOODS, spawn(KO, 0xff01), spawn(TORYO, 0))).toEqual([]);
        expect(at(TRAIL, spawn(GO2, 0x3e1))).toEqual([]);
        expect(at(RANCH, spawn(IN, 1))).toEqual([]);
        expect(at(LAKE, spawn(SUN, 0xff40))).toEqual([]);
    });
});
