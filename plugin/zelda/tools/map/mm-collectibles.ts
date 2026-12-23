import type { MapLandmark } from '@gameslate/sdk';
import {
    mmChestCollectedBy,
    mmCollectedBy,
    mmSavedSwitchSetBy,
    MM_SAVED_COLLECT_FLAGS,
    MM_SAVED_SWITCH_FLAGS,
} from '../../live.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * Majora's Mask's Stray Fairies and Gold Skulltulas (and one hidden Piece of Heart), each with the flag the game sets once it is
 * taken: a placed one, or one held by a bubble, a pot, a crate, a beehive, a barrel, a patch of
 * soil or a picture. Which params hold what is each actor's own source (zeldaret/mm, 2 Ship 2
 * Harkinian 4.0.2); the counts (15 a temple, 30 a house) are checked on the player's archive.
 */

const EN_SW = 0x0050;
const OBJ_TSUBO = 0x0082;
const OBJ_COMB = 0x00e4;
const OBJ_KIBAKO2 = 0x00e5;
const OBJ_MAKEKINSUTA = 0x00f9;
const EN_ELFORG = 0x01b0;
const EN_ELFBUB = 0x01b1;
const BG_KIN2_PICTURE = 0x0210;
const OBJ_TARU = 0x022d;

/* En_Elforg's type (its low nibble) */
const FAIRY_CLOCK_TOWN = 3;
const FAIRY_ENEMY = 4;
const FAIRY_COLLECTIBLE = 7;
/* in a Great Fairy's fountain: already found, or being handed in */
const FAIRIES_AT_FOUNTAIN: ReadonlySet<number> = new Set([1, 8]);

/* a dropped item's id for a Stray Fairy in a container's params (ITEM00_BIG_FAIRY's drop) */
const DROP_STRAY_FAIRY = 0x11;
/* and for a Piece of Heart (one beehive's, in the Bio Baba grotto) */
const DROP_HEART_PIECE = 0x0c;
/* Actor_SpawnEntry's "z rotation is a plain number" id bit; its value sits above the low 7 bits */
const PLAIN_ROT_Z = 0x2000;
const ROT_SHIFT = 7;
const ROT_MASK = 0x1ff;
const TSUBO_ROT_SKULLTULA = 2;

type Tracked = Required<Pick<MapLandmark, 'id' | 'collectedBy'>>;

/** What a spawn is or holds; `tracked` in the scene its flag belongs to, absent when none is saved. */
export interface MmCollectible {
    label: string;
    tracked?: (scene: number) => Tracked;
}

const token = (where: string, flag: number): MmCollectible => ({
    label: `Gold Skulltula${where}`,
    /* the token's flag is a chest flag (En_Si), taken modulo the 32 of the word */
    tracked: scene => ({ id: `gs_${flag & 0x1f}`, collectedBy: mmChestCollectedBy(scene, flag & 0x1f) }),
});

const fairyBySwitch = (where: string, flag: number): MmCollectible => ({
    label: `Stray Fairy${where}`,
    ...(flag < MM_SAVED_SWITCH_FLAGS
        ? { tracked: scene => ({ id: `fairy_s${flag}`, collectedBy: mmSavedSwitchSetBy(scene, flag) }) }
        : {}),
});

const fairyByCollect = (where: string, flag: number): MmCollectible => ({
    label: `Stray Fairy${where}`,
    ...(flag > 0 && flag < MM_SAVED_COLLECT_FLAGS
        ? { tracked: scene => ({ id: `fairy_c${flag}`, collectedBy: mmCollectedBy(scene, flag) }) }
        : {}),
});

/* a container's fairy: only one with a flag of its own is one of the fifteen (flag 0 is never set) */
function heldFairy(where: string, item: number, flag: number): MmCollectible | undefined {
    return item === DROP_STRAY_FAIRY && flag > 0 ? fairyByCollect(where, flag) : undefined;
}

function placedFairy(params: number): MmCollectible | undefined {
    const type = params & 0xf;
    const flag = (params >> 9) & 0x7f;
    if (FAIRIES_AT_FOUNTAIN.has(type)) return undefined;
    /* Clock Town's one moves with the time; the pack's rule reads its own week event flag */
    if (type === FAIRY_CLOCK_TOWN) return { label: 'Stray Fairy' };
    if (type === FAIRY_COLLECTIBLE) return fairyByCollect('', flag);
    return fairyBySwitch(type === FAIRY_ENEMY ? ' (held by an enemy)' : '', flag);
}

function inPot({ id, rotZ, params }: ActorSpawn): MmCollectible | undefined {
    const rot = (rotZ >> ROT_SHIFT) & ROT_MASK;
    if ((id & PLAIN_ROT_Z) !== 0 && rot === TSUBO_ROT_SKULLTULA) return token(' (in a pot)', params);
    return heldFairy(' (in a pot)', params & 0x3f, (params >> 9) & 0x7f);
}

/* bit 15 says a Skulltula, else an item with its flag in bits 8-14 */
const inCrate = (params: number): MmCollectible | undefined =>
    params & 0x8000
        ? token(' (in a crate)', params)
        : heldFairy(' (in a crate)', params & 0x3f, (params >> 8) & 0x7f);

/* as a crate, but an item only with bit 7 clear (set, it is empty) */
function inBeehive(params: number): MmCollectible | undefined {
    if (params & 0x8000) return token(' (in a beehive)', params);
    if (params & 0x80) return undefined;
    const item = params & 0x3f;
    const flag = (params >> 8) & 0x7f;
    if (item === DROP_HEART_PIECE && flag > 0 && flag < MM_SAVED_COLLECT_FLAGS)
        return {
            label: 'Piece of Heart (in a beehive)',
            tracked: scene => ({ id: `heart_c${flag}`, collectedBy: mmCollectedBy(scene, flag) }),
        };
    return heldFairy(' (in a beehive)', item, flag);
}

/** The Stray Fairy or Gold Skulltula a spawn is or holds; `aid` is its id without flag bits. */
export function mmCollectible(aid: number, a: ActorSpawn): MmCollectible | undefined {
    const { params } = a;
    switch (aid) {
        case EN_SW:
            /* the low two bits 0 is a plain Skullwalltula */
            return params & 3 ? token('', params >> 2) : undefined;
        case OBJ_TSUBO:
            return inPot(a);
        case OBJ_KIBAKO2:
            return inCrate(params);
        case OBJ_COMB:
            return inBeehive(params);
        case OBJ_TARU:
            return params & 0x8000
                ? undefined
                : heldFairy(' (in a barrel)', params & 0x3f, (params >> 8) & 0x7f);
        case OBJ_MAKEKINSUTA:
            return token(' (in soft soil)', params >> 8);
        case BG_KIN2_PICTURE:
            return params & 0x20 ? undefined : token(' (behind a picture)', params);
        case EN_ELFORG:
            return placedFairy(params);
        case EN_ELFBUB:
            return fairyBySwitch(' (in a bubble)', (params >> 9) & 0x7f);
        default:
            return undefined;
    }
}
