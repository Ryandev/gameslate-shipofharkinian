/*
 * Which of Ocarina of Time's enemies have their health shown, and what their full health is.
 * Read actor by actor in SoH's source at the supported tags (9.1.2 and 9.3.3 agree on all of it).
 *
 * SoH notes the full health of whatever the game files as an enemy straight after its Init, so most
 * need nothing here but being listed (`enemy-health.test.ts` lists where each one's is set). A boss, and a few enemies the game files elsewhere at first, have
 * no note: theirs is the number their own code sets.
 *
 * Left out, since no true number exists: Shabom, the Baby Dodongo, the withered Deku Baba, the
 * Tailpasaran and Anubis (a hit kills them, or their hits aren't counted there), the Blade Trap,
 * the Muscle Block and the Flying Pot (nothing to beat), and Barinade, whose fight keeps no count.
 */
import type { HealthRule } from '../zelda/enemy-health.js';
import type { ListedActor } from '../zelda/live.js';

/** Where SoH keeps what only some enemies need. */
export interface OotEnemyFields {
    /** Actor.naviEnemyId, which tells the Poe Sisters apart */
    naviEnemyId: number;
    /** King Dodongo's own count */
    kingDodongoHealth: number;
}

const RECORDED: HealthRule = { full: 'recorded' };
const boss = (full: number): HealthRule => ({ full, boss: true });

const RECORDED_ENEMIES: ReadonlySet<number> = new Set([
    0x0002, // Stalfos
    0x000d, // Poe
    0x000e, // Octorok
    0x0011, // Wallmaster
    0x0012, // Dodongo
    0x0013, // Keese
    0x001b, // Tektite
    0x001c, // Leever
    0x001d, // Peahat
    0x0025, // Lizalfos, Dinolfos
    0x0034, // Biri
    0x0037, // Skulltula
    0x0038, // Torch Slug
    0x003a, // Stinger
    0x004b, // Moblin
    0x0054, // Armos
    0x0055, // Deku Baba
    0x0060, // Mad Scrub
    0x0063, // Bari
    0x0069, // Bubble
    0x008a, // Beamos
    0x0090, // ReDead, Gibdo
    0x0095, // Skullwalltula
    0x0099, // Flare Dancer
    0x00a4, // Dead Hand
    0x00c5, // Shellblade
    0x00dd, // Like Like
    0x00de, // Parasitic Tentacle
    0x00ec, // Spike
    0x0121, // Freezard
    0x0175, // Big Poe
    0x018c, // Stinger
    0x0197, // Gerudo Thief
    0x01af, // Wolfos
    0x01b0, // Stalchild
    0x01c0, // Guay
]);

/* the actors' code compares params signed; a ListedActor's are read unsigned */
const asS16 = (params: number): number => (params << 16) >> 16;

/* a boss's actor id also covers its other parts and copies: only the one that is hurt has a rule */
const BOSSES: ReadonlyMap<number, (params: number) => HealthRule | null> = new Map([
    [0x0028, () => boss(10)], // Queen Gohma
    /* GND_REAL_BOSS; the others are the copies in the paintings */
    [0x0052, params => (params === 1 ? boss(30) : null)],
    /* Volvagia in flight holds the count, also for the one in the lava (0xa2) */
    [0x0096, () => boss(24)],
    /* Morpha's core; the rest are its tentacles */
    [0x00c4, params => (params === 0 ? boss(20) : null)],
    /* TW_TWINROVA: the two witches apart count hits up from 0 */
    [0x00dc, params => (params === 2 ? boss(24) : null)],
    /* -1 is Ganondorf himself, from 0x64 up what he throws */
    [0x00e8, params => (asS16(params) < 0x64 ? boss(40) : null)],
    /* BONGO_HEAD, -1; the rest are the hands */
    [0x00e9, params => (asS16(params) === -1 ? boss(36) : null)],
    [0x017a, () => boss(30)], // Ganon
]);

/* EnPoSisters_Init gives each sister 0x50 and her number, and Meg's is 0. Her copies are the same
 * actor, so a bar would tell the real one from them. */
const NAVI_MEG = 0x50;
/* a Gohma Larva from 10 up is a piece of a broken one */
const GOHMA_LARVA_PIECES = 10;
/* the three small hands a Floormaster splits into are set to half its hit points. */
const SMALL_FLOORMASTER: HealthRule = { full: 2 };
/* the one that is Nabooru, params 0, is filed as a boss at first */
const NABOORU_KNUCKLE: HealthRule = { full: 'recorded', ifUnrecorded: 50, beatenAt: 10 };
/* filed as a prop until it wakes */
const BIG_OCTO: HealthRule = { full: 'recorded', ifUnrecorded: 4 };
/* Dark Link, filed as a boss unless the enemy randomizer placed him, is given half the hit points
 * Link's hearts hold (z_en_torch2.c) */
const DARK_LINK_SHIFT = 3;

/** The rule for one live enemy, or null to say nothing of its health. */
export function ootHealthRule(
    { id, params, bytes }: Pick<ListedActor, 'id' | 'params' | 'bytes'>,
    fields: OotEnemyFields,
    linkHealthCapacity: number,
): HealthRule | null {
    if (RECORDED_ENEMIES.has(id)) return RECORDED;
    const ofBoss = BOSSES.get(id);
    if (ofBoss) return ofBoss(params);
    switch (id) {
        case 0x0027: // King Dodongo
            return { ...boss(12), ownCountAt: fields.kingDodongoHealth };
        case 0x002b:
            return asS16(params) < GOHMA_LARVA_PIECES ? RECORDED : null;
        case 0x0033:
            return { full: 'recorded', ifUnrecorded: linkHealthCapacity >> DARK_LINK_SHIFT };
        case 0x008e: // Floormaster
            return params === 0 ? RECORDED : SMALL_FLOORMASTER;
        case 0x0091: // Poe Sister
            return bytes.readUInt8(fields.naviEnemyId) === NAVI_MEG ? null : RECORDED;
        case 0x00c6:
            return BIG_OCTO;
        case 0x0113: // Iron Knuckle
            return params === 0 ? NABOORU_KNUCKLE : RECORDED;
        default:
            return null;
    }
}
