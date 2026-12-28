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
import { NOT_FOUGHT, type FormOf, type FormRule, type HealthRule } from '../zelda/enemy-health.js';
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

/* a Gohma Larva from 10 up is a piece of a broken one */
const GOHMA_LARVA_PIECES = 10;
/* where Twinrova waits, unseen, while the two witches fight, and they once she has formed
 * (BossTw_SetupWait puts them at -2000, far under the room) */
const TWINROVA_WAITS_BELOW = -1000;

/* a boss's actor id also covers its other parts and copies: the one that is hurt has a rule, and only
 * what is fought is marked. A boss of many parts (Morpha's tentacles, Bongo Bongo's hands, Barinade's
 * arms) is one fight, with one mark. */
export const OOT_FORMS: ReadonlyMap<number, FormRule> = new Map<number, FormRule>([
    [0x0028, () => boss(10)], // Queen Gohma
    /* below GND_FAKE_BOSS (10) he is the real one; from there up the copies in the paintings */
    [0x0052, ({ params }) => (params < 10 ? boss(30) : NOT_FOUGHT)],
    /* Volvagia in flight holds the count, also for the one in the lava (0xa2) */
    [0x0096, () => boss(24)],
    /* Morpha's core; the rest are its tentacles */
    [0x00c4, ({ params }) => (params === 0 ? boss(20) : NOT_FOUGHT)],
    /* TW_TWINROVA is 2; the two witches apart, 0 and 1, count hits up from 0. From 0x64 up are their
     * blasts and spells */
    [
        0x00dc,
        ({ params, actor }) => {
            if (params > 2 || actor.y < TWINROVA_WAITS_BELOW) return NOT_FOUGHT;
            return params === 2 ? boss(24) : null;
        },
    ],
    /* -1 is Ganondorf himself, from 0x64 up what he throws */
    [0x00e8, ({ params }) => (asS16(params) < 0x64 ? boss(40) : NOT_FOUGHT)],
    /* BONGO_HEAD, -1; the rest are the hands */
    [0x00e9, ({ params }) => (asS16(params) === -1 ? boss(36) : NOT_FOUGHT)],
    [0x017a, () => boss(30)], // Ganon
    /* BOSSVA_BODY, -1; the rest are its arms, the Bari around it, its stumps and the door. The fight
     * keeps no count */
    [0x00ba, ({ params }) => (asS16(params) === -1 ? null : NOT_FOUGHT)],
    [0x002b, ({ params }) => (asS16(params) < GOHMA_LARVA_PIECES ? RECORDED : NOT_FOUGHT)],
]);

/* EnPoSisters_Init gives each sister 0x50 and her number, and Meg's is 0. Her copies are the same
 * actor, so a bar would tell the real one from them. */
const NAVI_MEG = 0x50;
/* the three small hands a Floormaster splits into are set to half its hit points. */
const SMALL_FLOORMASTER: HealthRule = { full: 2 };
/* the one that is Nabooru, params 0, is filed as a boss at first */
const NABOORU_KNUCKLE: HealthRule = { full: 'recorded', ifUnrecorded: 50, beatenAt: 10 };
/* filed as a prop until it wakes */
const BIG_OCTO: HealthRule = { full: 'recorded', ifUnrecorded: 4 };
/* Dark Link, filed as a boss unless the enemy randomizer placed him, is given half the hit points
 * Link's hearts hold (z_en_torch2.c) */
const DARK_LINK_SHIFT = 3;

const VOLVAGIA = { flying: 0x0096, inLava: 0x00a2 };
/* BossFd2 stands at 150 while out of a hole, and between times under the lava at -100 or less */
const OUT_OF_THE_LAVA = 90;

/**
 * Volvagia is two actors for the whole fight, one flying and one rising from the lava, and one of them
 * waits out of sight. It is one boss: the flying one, which holds the count, stood where it is out.
 */
export function oneVolvagia(enemies: readonly ListedActor[]): ListedActor[] {
    const inLava = enemies.find(e => e.id === VOLVAGIA.inLava);
    if (!inLava || !enemies.some(e => e.id === VOLVAGIA.flying)) return [...enemies];
    const { x, y, z, headingDeg } = inLava.actor;
    const isOut = y > OUT_OF_THE_LAVA;
    return enemies
        .filter(e => e !== inLava)
        .map(e =>
            isOut && e.id === VOLVAGIA.flying
                ? { ...e, actor: { ...e.actor, x, y, z, headingDeg } }
                : e,
        );
}

/** The rule for one live enemy, or null to say nothing of its health. */
export function ootHealthRule(
    enemy: Pick<ListedActor, 'id' | 'bytes'> & FormOf,
    fields: OotEnemyFields,
    linkHealthCapacity: number,
): HealthRule | null {
    const { id, params, bytes } = enemy;
    if (RECORDED_ENEMIES.has(id)) return RECORDED;
    const ofForm = OOT_FORMS.get(id)?.(enemy);
    if (ofForm !== undefined) return ofForm === NOT_FOUGHT ? null : ofForm;
    switch (id) {
        case 0x0027: // King Dodongo
            return { ...boss(12), ownCountAt: fields.kingDodongoHealth };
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
