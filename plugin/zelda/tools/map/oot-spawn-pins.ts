import type { MapLandmark } from '@gameslate/sdk';
import { SAGES_AWAKE } from '../../../ship-of-harkinian/catalogue/reveals.js';
import { cellId, ootChestCollectedBy, ootCollectedBy, ootEventChkInf, ootItemGetInf } from '../../live.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * Ocarina of Time pins for what one actor in the rooms' lists stands for without being it: a key that
 * lies loose, or that somebody drops. Which actor and which flag is read from the game's own code
 * (Ship of Harkinian 9.3.3, facts only).
 */

type Setups = readonly ReadonlyMap<number, readonly ActorSpawn[]>[];

/** One pin an id, over every setup Link plays in: the same thing is in each setup's list. */
export function onePinEach(setups: Setups, pinOf: (a: ActorSpawn) => MapLandmark | undefined): MapLandmark[] {
    const pins = new Map<string, { pin: MapLandmark; rooms: Set<number> }>();
    const listed = setups.flatMap(rooms => [...rooms].flatMap(([room, list]) => list.map(a => ({ room, a }))));
    for (const { room, a } of listed) {
        const pin = pinOf(a);
        if (!pin) continue;
        const same = pins.get(pin.id);
        if (same) same.rooms.add(room);
        else pins.set(pin.id, { pin, rooms: new Set([room]) });
    }
    return [...pins.values()].map(({ pin, rooms }) => ({ ...pin, cell: cellId([...rooms].sort((a, b) => a - b)) }));
}

/* SavedSceneFlags.collect holds a scene's first 32; those above are gone on leaving it */
export const SAVED_COLLECT_FLAGS = 0x20;

const EN_ITEM00 = 0x0015;
const ITEM00_SMALL_KEY = 0x11;
const BG_HAKA_TUBO = 0x00bb;
const EN_GELDB = 0x0197;
const FLAG_MASK = 0x3f;

/* the collectible flag of the small key this actor is, or leaves behind */
function keyFlag({ id, params }: ActorSpawn): number | undefined {
    switch (id) {
        case EN_ITEM00:
            return (params & 0xff) === ITEM00_SMALL_KEY ? (params >> 8) & FLAG_MASK : undefined;
        /* the Shadow Temple's spinning pots: those with no key have a flag that is never saved */
        case BG_HAKA_TUBO:
            return params & FLAG_MASK;
        /* the fighter at a carpenter's cell; one with no flag has no key */
        case EN_GELDB:
            return ((params >> 8) & FLAG_MASK) || undefined;
        default:
            return undefined;
    }
}

const EN_GE1 = 0x0138;
const GE1_ARCHERY = 0x45;
const FISHING = 0x00fe;
const EN_DNT_NOMAL = 0x01a3;
const WOODS_TARGET_WON = 0x1d;

/** Who gives a bigger quiver or seed bag, where no other pin says so: the woman of the horseback
 * archery, there once the Gerudo let Link in, the fishing pond, and the Lost Woods' hanging target. */
export const ootPrizePins = (setups: Setups): MapLandmark[] =>
    onePinEach(setups, a => {
        const at: Pick<MapLandmark, 'world' | 'kind'> = { world: [a.x, a.y, a.z], kind: 'poi' };
        if (a.id === EN_GE1 && (a.params & 0xff) === GE1_ARCHERY)
            return { ...at, id: 'archery', label: 'Horseback Archery' };
        /* the pond itself: it is spawned before its man and its fish */
        if (a.id === FISHING) return { ...at, id: 'fishing', label: 'Fishing' };
        if (a.id === EN_DNT_NOMAL)
            return { ...at, id: 'woods_target', label: 'Hanging Target', collectedBy: ootItemGetInf(WOODS_TARGET_WON) };
        return undefined;
    });

const ITEM_ETCETERA = 0x010f;
const ETCETERA_LETTER = 0x01;
const LETTER_FOUND = 0x31;
const DEMO_KEKKAI = 0x01a7;
/* what each barrier's params stand for, and the event it sets when it goes; 0 is the tower's own */
const TRIALS: ReadonlyMap<number, readonly [name: string, event: number]> = new Map([
    [1, ['Water', 0xbc]],
    [2, ['Light', 0xbf]],
    [3, ['Fire', 0xbe]],
    [4, ['Shadow', 0xbd]],
    [5, ['Spirit', 0xad]],
    [6, ['Forest', 0xbb]],
]);

/** Where a step of the walkthrough ends with no person, chest or way out to point at (OOT-134): the
 * letter on the bed of Lake Hylia, and the orb at the end of each trial in Ganon's Castle. */
export const ootGoalPins = (setups: Setups): MapLandmark[] =>
    onePinEach(setups, a => {
        const at: Pick<MapLandmark, 'world' | 'kind'> = { world: [a.x, a.y, a.z], kind: 'poi' };
        if (a.id === ITEM_ETCETERA && (a.params & 0xff) === ETCETERA_LETTER)
            return { ...at, id: 'letter', label: 'Letter in a Bottle', collectedBy: ootEventChkInf(LETTER_FOUND) };
        const trial = a.id === DEMO_KEKKAI ? TRIALS.get(a.params) : undefined;
        if (!trial) return undefined;
        const [name, event] = trial;
        return {
            ...at,
            id: `trial_${name.toLowerCase()}`,
            label: `${name} Trial Orb`,
            collectedBy: ootEventChkInf(event),
            revealWhen: SAGES_AWAKE,
        };
    });

const BG_MORI_HINERI = 0x0068;
/* set on the Forest Temple's other corridor, and on the halls each of the two leads to */
const HINERI_NO_CHEST = 0xc000;
const FOREST_BOSS_KEY_CHEST = 14;

/** Every small key that no chest holds, and the one chest the game makes itself: the Forest Temple's
 * Boss Key, which its corridor puts there as it turns. */
export const ootKeyPins = (scene: number, setups: Setups): MapLandmark[] =>
    onePinEach(setups, a => {
        const at: Pick<MapLandmark, 'world' | 'kind'> = { world: [a.x, a.y, a.z], kind: 'objective' };
        if (a.id === BG_MORI_HINERI && (a.params & HINERI_NO_CHEST) === 0)
            return {
                ...at,
                id: `chest_${FOREST_BOSS_KEY_CHEST}`,
                label: 'Boss Key Chest',
                collectedBy: ootChestCollectedBy(scene, FOREST_BOSS_KEY_CHEST),
            };
        const flag = keyFlag(a);
        return flag === undefined || flag >= SAVED_COLLECT_FLAGS
            ? undefined
            : { ...at, id: `key_c${flag}`, label: 'Small Key', collectedBy: ootCollectedBy(scene, flag) };
    });
