import { guardNotNull } from '@gameslate/sdk';
import type { MapLandmark } from '@gameslate/sdk';
import { HEART_PLACES } from '../../../ship-of-harkinian/tools/data/check-names.js';
import { gsCollectedBy, ootCollectedBy, ootEventChkInf, ootItemGetInf } from '../../live.js';
import type { BitCondition } from '../../live.js';
import { onePinEach } from './oot-spawn-pins.js';
import type { ActorSpawn } from './scene-commands.js';

/*
 * Ocarina of Time's Gold Skulltulas and Pieces of Heart that are in no room's list as themselves (OOT-160): what
 * hides one, who gives one or whose game it is won at. Which actor and which flag is read from the game's own code
 * (Ship of Harkinian 9.1.2, facts only); where it stands, from the player's own files.
 */

type Setups = readonly ReadonlyMap<number, readonly ActorSpawn[]>[];

const EN_WOOD02 = 0x077;
const OBJ_KIBAKO2 = 0x1a0;
const OBJ_MAKEKINSUTA = 0x1cf;
/* a crate of the plain kind, with no Skulltula */
const CRATE_EMPTY = 0x8000;

/* what each hands on to the Gold Skulltula it lets out: her byte of the save's flags in bits 8 to 12, her bit below */
function skulltulaParams({ id, params, rotZ }: ActorSpawn): number | undefined {
    switch (id) {
        case OBJ_MAKEKINSUTA: // soft soil, once bugs are let into it
            return params;
        case OBJ_KIBAKO2:
            return (params & CRATE_EMPTY) === 0 ? params : undefined;
        case EN_WOOD02: // a tree to roll into: its z turn holds the byte
            return rotZ === 0 ? undefined : (rotZ << 8) | ((params >> 8) & 0xff);
        default:
            return undefined;
    }
}

export const ootHiddenTokens = (setups: Setups): MapLandmark[] =>
    onePinEach(setups, a => {
        const params = skulltulaParams(a);
        if (params === undefined) return undefined;
        const index = ((params & 0x1f00) >> 8) - 1;
        const mask = params & 0xff;
        if (index < 0 || mask === 0) return undefined;
        return {
            id: `gs_${index}_${mask}`,
            label: 'Gold Skulltula',
            world: [a.x, a.y, a.z],
            kind: 'poi',
            spoilerFree: false,
            collectedBy: gsCollectedBy(index, mask),
        };
    });

interface Giver {
    place: string;
    actor: number;
    is?: (params: number) => boolean;
    collectedBy: BitCondition;
}

const EN_FR = 0x0ed;
const EN_SKJ = 0x115;
const kindOfSkullKid = (params: number) => (params >> 10) & 0x3f;

/* by the track of its checklist row, as the row's name has it (check-names.ts) */
const GIVERS: Partial<Record<string, Giver>> = {
    /* En_Po_Relay, Dampé's ghost */
    collect_72_7: { place: 'windmill_dampes_grave', actor: 0x122, collectedBy: ootCollectedBy(72, 7) },
    /* En_Tk, Dampé, by night */
    collect_83_25: { place: 'graveyard', actor: 0x085, collectedBy: ootCollectedBy(83, 25) },
    /* Bg_Spot18_Basket */
    collect_98_31: { place: 'goron_city', actor: 0x15c, collectedBy: ootCollectedBy(98, 31) },
    /* En_Dns, the scrub whose goods are the heart; he waits as En_Shopnuts */
    itemGetInf_11: { place: 'grottos', actor: 0x195, is: p => p === 2, collectedBy: ootItemGetInf(11) },
    /* En_Mk */
    itemGetInf_16: { place: 'lakeside_laboratory', actor: 0x14a, collectedBy: ootItemGetInf(16) },
    /* En_Bom_Bowl_Man */
    itemGetInf_18: { place: 'bombchu_bowling', actor: 0x14b, collectedBy: ootItemGetInf(18) },
    /* En_Ani */
    itemGetInf_21: { place: 'kakariko_village', actor: 0x167, collectedBy: ootItemGetInf(21) },
    /* the stump Link plays on, for Saria's Song and for the memory game */
    itemGetInf_22: { place: 'lost_woods', actor: EN_SKJ, is: p => kindOfSkullKid(p) === 5, collectedBy: ootItemGetInf(22) },
    itemGetInf_23: { place: 'lost_woods', actor: EN_SKJ, is: p => kindOfSkullKid(p) === 6, collectedBy: ootItemGetInf(23) },
    /* En_Takara_Man: his last chest is not there until the game starts */
    itemGetInf_27: { place: 'treasure_box_shop', actor: 0x17c, collectedBy: ootItemGetInf(27) },
    /* the frogs' log */
    event_208: { place: 'zoras_river', actor: EN_FR, is: p => p === 0, collectedBy: ootEventChkInf(208) },
    event_214: { place: 'zoras_river', actor: EN_FR, is: p => p === 0, collectedBy: ootEventChkInf(214) },
    /* En_Sth: the last of the family pays for fifty tokens */
    event_222: { place: 'house_of_skulltula', actor: 0x189, is: p => p === 5, collectedBy: ootEventChkInf(222) },
};

/** The pin of a heart somebody gives, by its row's track, and the place it is in; undefined for one lying in the open. */
export function findGivenHeartPin(track: string): { pinId: string; locationId: string } | undefined {
    const giver = GIVERS[track];
    return giver && { pinId: `heart_${track}`, locationId: giver.place };
}
export const OOT_GIVEN_HEARTS: readonly string[] = Object.keys(GIVERS);

/** The Pieces of Heart somebody in this place gives, or is won from. */
export const ootGivenHearts = (placeId: string, setups: Setups): MapLandmark[] =>
    Object.entries(GIVERS).flatMap(([track, giver]) => {
        if (giver?.place !== placeId) return [];
        const { actor, is = () => true, collectedBy } = giver;
        const name = HEART_PLACES.get(track);
        guardNotNull(name, `no name for the heart ${track}`);
        return onePinEach(setups, a =>
            a.id === actor && is(a.params)
                ? { id: `heart_${track}`, label: `Piece of Heart: ${name}`, world: [a.x, a.y, a.z], kind: 'poi', collectedBy }
                : undefined,
        );
    });
