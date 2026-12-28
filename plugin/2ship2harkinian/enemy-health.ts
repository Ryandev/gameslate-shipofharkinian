/*
 * Which of Majora's Mask's enemies have their health shown. Read actor by actor in 2Ship's source
 * at 4.0.2. 2Ship notes the full health of every actor straight after its Init, the bosses' too, so
 * a rule is mostly which of an actor's forms are really beaten down. One whose health is set later
 * (the Skulltula) needs its own number: 2Ship noted the default 8 (`enemy-health.test.ts` lists
 * where each one's is set).
 *
 * Left out, since the game counts no hits for them: Shabom, the Death Armos, the Mini Baba, the
 * Beamos, the Flying Pot, the Blade Trap, the Snapper the Gekko rides, Nejiron, Boe, the Real
 * Bombchu, the Big Octo, the Dexihand, and the guards who only throw Link out (the Gerudo Pirates,
 * Aviel, the Deku Guard).
 */
import { NOT_FOUGHT, type FormOf, type FormRule, type HealthRule } from '../zelda/enemy-health.js';
import type { ListedActor } from '../zelda/live.js';
import { MAJORA_REMAINS } from './actors.js';

/** Where 2Ship keeps what only some enemies need. */
export interface MmEnemyFields {
    /** Actor.hintId, which tells the Poe Sisters apart */
    hintId: number;
}

const RECORDED: HealthRule = { full: 'recorded' };
const BOSS: HealthRule = { full: 'recorded', boss: true };
/* of several fought at once, the beaten one's actor waits in the room for the others */
const ONE_OF_SEVERAL: HealthRule = { ...RECORDED, leavesActor: true };
const BOSS_OF_SEVERAL: HealthRule = { ...BOSS, leavesActor: true };

const RECORDED_ENEMIES: ReadonlySet<number> = new Set([
    0x0008, // Octorok
    0x000a, // Wallmaster
    0x000b, // Dodongo
    0x000c, // Keese
    0x0012, // Tektite
    0x0014, // Peahat
    0x0019, // Dinolfos
    0x0032, // Armos
    0x0033, // Deku Baba
    0x003b, // Mad Scrub
    0x003c, // Red Bubble
    0x003e, // Blue Bubble
    0x0043, // Gomess
    0x004c, // ReDead
    0x0050, // Skullwalltula
    0x0064, // Shellblade
    0x0065, // Mad Jelly & Gekko
    0x006c, // Like Like
    0x0084, // Iron Knuckle
    0x008f, // Freezard
    0x00ec, // Wolfos
    0x00ed, // Stalchild
    0x00f1, // Guay
    0x0109, // Dragonfly
    0x0113, // Garo
    0x012c, // Wart
    0x014a, // Chuchu
    0x014b, // Desbreko
    0x015b, // Bad Bat
    0x015d, // Wizzrobe
    0x0180, // Skullfish
    0x0182, // Garo Master
    0x0184, // Eyegore
    0x01ba, // Snapper
    0x01f3, // Poe
    0x0206, // Deep Python
    0x0216, // Leever
    0x021d, // Fighter Pirate
    0x0235, // Gibdo
    0x028f, // Captain Keeta
    0x0291, // Takkuri
]);

/* Majora's Mask, Incarnation and Wrath, and what it is for a frame before the Mask (0); the four remains that fight beside the first are MAJORA_REMAINS */
const MAJORA_FORMS: ReadonlySet<number> = new Set([0, 10, 20, 30]);
/* ACTOR_FLAG_ATTENTION_ENABLED: Link can aim at it. The remains come in with the Mask and hang on the walls without it, get
 * it as they fly off to join him (Boss07_Remains_Move) and lose it once beaten. 2Ship notes their 5 itself */
const CAN_BE_AIMED_AT = 1;

/* actors that are also other things (a boss's insects and shots, a Poe's fires): which params are
 * the ones fought, as each one's own Init tells them apart. This decides the mark as well as the bar. */
export const MM_FORMS: ReadonlyMap<number, FormRule> = new Map<number, FormRule>([
    /* Igos du Ikana and his knights; 100 is his flying head, from 200 up their trails */
    [0x0115, ({ params }) => (params < 100 ? ONE_OF_SEVERAL : NOT_FOUGHT)],
    /* Odolwa; 10 is one of his insects, 35 his trail */
    [0x0129, ({ params }) => (params === 10 || params === 35 ? NOT_FOUGHT : BOSS)],
    /* Twinmold, the red and the blue; 100 is a tail, 200 what runs the fight */
    [0x012a, ({ params }) => (params === 0 || params === 35 ? BOSS_OF_SEVERAL : NOT_FOUGHT)],
    /* Gyorg; 35 is seaweed */
    [0x012b, ({ params }) => (params === 35 ? NOT_FOUGHT : BOSS)],
    /* the Bio Deku Baba on its lily pad, with a leaf (0) and without (1), and walking (4); 3 is it
     * falling off, 2 the empty pad, from 10 up the pieces of a dead one */
    [
        0x012d,
        ({ params }) => {
            if (params === 0 || params === 1 || params === 4) return RECORDED;
            return params === 3 ? null : NOT_FOUGHT;
        },
    ],
    [
        0x012f,
        ({ params, flags }) => {
            if (MAJORA_FORMS.has(params)) return BOSS;
            const joined = MAJORA_REMAINS.has(params) && ((flags ?? 0) & CAN_BE_AIMED_AT) !== 0;
            return joined ? ONE_OF_SEVERAL : NOT_FOUGHT;
        },
    ],
    [0x01dd, () => BOSS], // Goht
    /* Eeno, small and split; a large one (1) counts no hits, only splits, and 3 and 4 are its snowballs */
    [
        0x01e6,
        ({ params }) => {
            if (params === 0 || params === 2) return RECORDED;
            return params === 1 ? null : NOT_FOUGHT;
        },
    ],
    /* Hiploop; from 7 up are the pieces of a dead one */
    [0x01e9, ({ params }) => (params < 7 ? RECORDED : NOT_FOUGHT)],
    /* Big Poe, in the well and Dampe's; from 2 up are fires */
    [0x0208, ({ params }) => (params <= 1 ? RECORDED : NOT_FOUGHT)],
]);

/* set once its object has loaded (func_808A6A78, z_en_st.c), after 2Ship's note */
const SKULLTULA: HealthRule = { full: 2 };

/* TATL_HINT_ID_POE_SISTER_MEG: her copies are the same actor, so a bar would tell the real one */
const HINT_MEG = 0x50;
/* what the Gekko's health is set to as it calls its Snapper, and its params (GekkoType) from then on
 * while it can be hurt: on the Snapper, thrown off it, and going back */
const GEKKO_WITH_SNAPPER: HealthRule = { full: 6 };
const GEKKO_ALONE = 0;
const GEKKO_ON_SNAPPER: ReadonlySet<number> = new Set([3, 4, 6, 7, 8]);
/* the three small hands a Floormaster splits into; bit 15 is only where one was placed */
const FLOORMASTER_FORM = 0x7fff;
const SMALL_FLOORMASTER: HealthRule = { full: 1 };

/** The rule for one live enemy, or null to say nothing of its health. */
export function mmHealthRule(
    enemy: Pick<ListedActor, 'id' | 'bytes'> & FormOf,
    fields: MmEnemyFields,
): HealthRule | null {
    const { id, params, bytes } = enemy;
    if (RECORDED_ENEMIES.has(id)) return RECORDED;
    const ofForm = MM_FORMS.get(id)?.(enemy);
    if (ofForm !== undefined) return ofForm === NOT_FOUGHT ? null : ofForm;
    switch (id) {
        case 0x0007: // Gekko
            if (params === GEKKO_ALONE) return RECORDED;
            return GEKKO_ON_SNAPPER.has(params) ? GEKKO_WITH_SNAPPER : null;
        case 0x0024:
            return SKULLTULA;
        case 0x004a: // Floormaster
            return (params & FLOORMASTER_FORM) === 0 ? RECORDED : SMALL_FLOORMASTER;
        case 0x01e8: // Poe Sister
            return bytes.readUInt8(fields.hintId) === HINT_MEG ? null : RECORDED;
        default:
            return null;
    }
}
