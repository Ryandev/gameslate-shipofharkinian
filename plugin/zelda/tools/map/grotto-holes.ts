import { guardNotNull } from '@mabelguide/sdk';
import type { Condition, MapLandmark } from '@mabelguide/sdk';
import { mmChestCollectedBy, ootChestCollectedBy } from '../../live.js';
import type { ZeldaGame } from '../icons.js';
import { MM_CHEST_GI_LABELS, OOT_CHEST_GI_LABELS } from '../data/actor-labels.js';
import { mmExitLabel, mmWayTo } from './mm-pins.js';
import { onePinEach } from './oot-spawn-pins.js';
import { MM_ACTOR_ID_MASK, mmTurnOf } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * The holes in the ground that lead to a grotto (OOT-161, MM-162). Several lead to one same grotto, whose chest is
 * another's for each: the hole says what is in it and by which flag, so the chest is marked at its hole. Read from
 * z_door_ana.c and z_en_torch.c in Ship of Harkinian 9.1.2 and 2 Ship 2 Harkinian 4.0.2 (facts only).
 */

interface HoleRules {
    actor: number;
    /** the z turn of the holes to the shared grotto, the one that has its chest from the hole */
    sharedGrotto: number;
    /** the items its chest may hold, by bits 5 to 7 of the hole's params */
    contents: readonly number[];
    labels: ReadonlyMap<number, { label: string }>;
    opened: (flag: number) => Condition;
    /** what brings a hidden one up, by bits 8 and 9 */
    hiddenBy: ReadonlyMap<number, string>;
}

const OOT_GROTTOS = 0x3e;
const MM_GROTTOS = 0x07;
const RULES: Record<ZeldaGame, HoleRules> = {
    oot: {
        actor: 0x09b,
        sharedGrotto: 0,
        contents: [0x4d, 0x4e, 0x56, 0x67, 0x65, 0x65, 0x65, 0x65],
        labels: OOT_CHEST_GI_LABELS,
        opened: flag => ootChestCollectedBy(OOT_GROTTOS, flag),
        hiddenBy: new Map([
            [1, 'Play the Song of Storms here to open it.'],
            [2, 'Blow the ground open with a bomb, or hit it with the hammer.'],
            [3, 'Blow the ground open with a bomb, or hit it with the hammer.'],
        ]),
    },
    mm: {
        actor: 0x055,
        sharedGrotto: 4,
        contents: [0x02, 0x04, 0x05, 0x06, 0x36, 0x3a, 0x14, 0x14],
        labels: MM_CHEST_GI_LABELS,
        opened: flag => mmChestCollectedBy(MM_GROTTOS, flag),
        hiddenBy: new Map([[2, 'Blow the ground open with a bomb.']]),
    },
};

/* bits 12 to 14 name one of the first few ways down, whatever the z turn */
const namedWay = (params: number): number => (params >> 12) & 7;
const TO_A_FOUNTAIN = 1;
const FOUNTAIN = 'fairys_fountain';
/* in Majora's Mask, a hole that is one of the place's own exits */
const TO_AN_EXIT = 3;

/* Neither game keeps that a hole was found, and one brought up is hidden again on coming back: at the levels that
 * hold secrets back it stays one, as a chest not opened does. This is never met. */
const NEVER_KEPT: Condition = { at: 'nowhere' };

export const grottoChestPin = (flag: number): string => `grotto_chest_${flag}`;

/** Ocarina of Time: the place whose hole leads to each chest of the shared grotto, by the chest's flag. */
export const OOT_GROTTO_CHEST_PLACES: ReadonlyMap<number, string> = new Map([
    [0, 'hyrule_field'],
    [2, 'hyrule_field'],
    [3, 'hyrule_field'],
    [8, 'kakariko_village'],
    [9, 'zoras_river'],
    [12, 'kokiri_forest'],
    [20, 'lost_woods'],
    [23, 'death_mountain_trail'],
    [26, 'death_mountain_crater'],
]);

interface Scene {
    game: ZeldaGame;
    exits: readonly number[];
    setups: readonly ReadonlyMap<number, readonly ActorSpawn[]>[];
}

/** Every hole of a place, each with its chest's name and tick where it has one. */
export function holePins({ game, exits, setups }: Scene): MapLandmark[] {
    const rules = RULES[game];
    return onePinEach(setups, a => {
        if ((game === 'mm' ? a.id & MM_ACTOR_ID_MASK : a.id) !== rules.actor) return undefined;
        const { params } = a;
        const turn = game === 'mm' ? mmTurnOf(a.rotZ) : a.rotZ;
        const world: MapLandmark['world'] = [a.x, a.y, a.z];
        const opensBy = (params >> 8) & 3;
        if (game === 'mm' && opensBy === TO_AN_EXIT) {
            const index = params & 0x1f;
            const entrance = exits[index];
            guardNotNull(entrance, `a hole names exit ${index}, not in the exit list`);
            return {
                id: `hole_ex_${index + 1}`,
                label: mmExitLabel(entrance),
                world,
                kind: 'exit',
                spoilerFree: true,
                ...mmWayTo(entrance),
            };
        }
        const context = rules.hiddenBy.get(opensBy);
        const about = { world, kind: 'poi' as const, spoilerFree: false, ...(context === undefined ? {} : { context }) };
        if (namedWay(params) === 0 && turn === rules.sharedGrotto) {
            const flag = params & 0x1f;
            const chest = rules.labels.get(rules.contents[(params >> 5) & 7] ?? 0);
            guardNotNull(chest, `no name for what the hole's chest holds (${params.toString(16)})`);
            return { ...about, id: grottoChestPin(flag), label: `${chest.label}, down a hole`, collectedBy: rules.opened(flag) };
        }
        const id = `hole_at_${a.x}_${a.y}_${a.z}`;
        const toFountain = game === 'oot' && namedWay(params) === TO_A_FOUNTAIN;
        const leads = toFountain ? 'to a fairy fountain' : 'to a grotto';
        /* an open one is a way out like any other: every fountain is the one room, but the grottos are many */
        return context === undefined
            ? { id, label: `Hole ${leads}`, world, kind: 'exit', spoilerFree: true, ...(toFountain ? { opensPlace: FOUNTAIN } : {}) }
            : { ...about, id, label: `Hidden hole ${leads}`, revealWhen: NEVER_KEPT };
    });
}
