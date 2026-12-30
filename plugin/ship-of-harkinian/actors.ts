import type { ActorLabel } from '../zelda/live.js';
import { labelActor, ootKeeseLabel } from '../zelda/live.js';
import { OOT_NPC_ACTOR_LABELS } from '../zelda/tools/data/actor-labels.js';

/* Live enemy labels by actor id; a function picks the variant from the actor's params. */
const OOT_ENEMY_LABELS: ReadonlyMap<number, ActorLabel> = new Map<number, ActorLabel>([
    [0x0002, 'Stalfos'],
    [0x000d, 'Poe'],
    [0x000e, 'Octorok'],
    [0x0011, 'Wallmaster'],
    [0x0012, 'Dodongo'],
    [0x0013, ootKeeseLabel],
    [0x001b, 'Tektite'],
    [0x001c, 'Leever'],
    [0x001d, 'Peahat'],
    [0x0025, params => ((params & 0xff) === 0xfe ? 'Dinolfos' : 'Lizalfos')],
    [0x0027, 'King Dodongo'],
    [0x0028, 'Queen Gohma'],
    [0x002b, 'Gohma Larva'],
    [0x002d, 'Shabom'],
    [0x002f, 'Baby Dodongo'],
    [0x0033, 'Dark Link'],
    [0x0034, 'Biri'],
    [0x0035, 'Tailpasaran'],
    [0x0037, 'Skulltula'],
    [0x0038, 'Torch Slug'],
    [0x003a, 'Stinger'],
    [0x004b, 'Moblin'],
    [0x0052, 'Phantom Ganon'],
    /* En_Am params 0 is the pushable statue (ARMOS_STATUE), which isn't an enemy */
    [0x0054, params => (params === 0 ? null : 'Armos')],
    [0x0055, 'Deku Baba'],
    [0x0060, 'Mad Scrub'],
    [0x0063, 'Bari'],
    [0x0069, 'Bubble'],
    [0x0080, 'Blade Trap'],
    [0x008a, 'Beamos'],
    [0x008e, 'Floormaster'],
    [0x0090, params => ((params & 0xff) >= 0xfe ? 'Gibdo' : 'ReDead')],
    [0x0091, 'Poe Sister'],
    [0x0095, params => ((params & 0xe000) === 0 ? 'Skullwalltula' : null)],
    [0x0096, 'Volvagia'],
    [0x00a2, 'Volvagia'],
    [0x0099, 'Flare Dancer'],
    [0x00a4, 'Dead Hand'],
    [0x00b6, 'Muscle Block'],
    [0x00ba, 'Barinade'],
    [0x00c4, 'Morpha'],
    [0x00c5, 'Shellblade'],
    [0x00c6, 'Big Octo'],
    [0x00c7, 'Deku Baba'],
    [0x00dc, 'Twinrova'],
    [0x00dd, 'Like Like'],
    [0x00de, 'Parasitic Tentacle'],
    [0x00e0, 'Anubis'],
    [0x00e8, 'Ganondorf'],
    [0x00e9, 'Bongo Bongo'],
    [0x00ec, 'Spike'],
    [0x0113, 'Iron Knuckle'],
    [0x011d, 'Flying Pot'],
    [0x0121, 'Freezard'],
    [0x0175, 'Big Poe'],
    [0x017a, 'Ganon'],
    [0x018c, 'Stinger'],
    [0x0197, 'Gerudo Thief'],
    [0x01af, params => ((params & 0xff) === 1 ? 'White Wolfos' : 'Wolfos')],
    [0x01b0, 'Stalchild'],
    [0x01c0, 'Guay'],
]);

/* En_Go2's GoronType is params & 0x1F (z_en_go2.h). */
const GORON_TYPE_MASK = 0x1f;
const GORON_DMT_BIGGORON = 2;
/* the one with the Goron Tunic: a step names him, so he is told from the other Gorons (OOT-208) */
const GORON_CITY_LINK = 1;
const GORONS: Readonly<Record<number, string>> = { [GORON_DMT_BIGGORON]: 'Biggoron', [GORON_CITY_LINK]: 'Rolling Goron' };

/* NPC actors that play several characters, told apart by params. Used by the map pins too. */
const OOT_NPC_PARAM_LABELS = new Map<number, (params: number) => string>([
    /* En_Ssh: the cursed family in the House of Skulltula, params 0 the father and 1-5 the sons,
     * each freed at params * 10 Gold Skulltula tokens (z_en_ssh.c, ENSSH_FATHER) */
    [0x0188, params => (params === 0 ? 'Cursed Rich Man' : 'Cursed Son')],
    [0x01ae, params => GORONS[params & GORON_TYPE_MASK] ?? 'Goron'],
]);

export function findOotNpcParamLabel(actorId: number, params: number): string | undefined {
    return OOT_NPC_PARAM_LABELS.get(actorId)?.(params);
}

export function getOotEnemyLabel(actorId: number, params: number): string | null {
    return labelActor(OOT_ENEMY_LABELS, actorId, params);
}

export function getOotNpcLabel(actorId: number, params: number): string | null {
    /* one table for the map pins and the live labels, so the two can't name an NPC differently */
    return findOotNpcParamLabel(actorId, params) ?? OOT_NPC_ACTOR_LABELS.get(actorId) ?? null;
}
