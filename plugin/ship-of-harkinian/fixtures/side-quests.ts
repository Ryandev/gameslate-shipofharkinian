import type { GameState } from '@mabelguide/sdk';
import { decodeSohSnapshot, type SohRawSnapshot } from '../decode.js';
import { sohSnapshot } from './snapshots.js';

/* For tests: hand-made saves for each part of each side quest, read by the pack's own decoder (OOT-170). */

export interface Holding {
    has?: readonly string[];
    events?: readonly number[];
    itemGot?: readonly number[];
    adult?: boolean;
    magic?: boolean;
    /** a randomizer's file */
    moved?: boolean;
}

const bits = (flags: readonly number[] = [], words: number): number[] =>
    Array.from({ length: words }, (_, w) => flags.reduce((n, f) => (f >> 4 === w ? n | (1 << (f & 15)) : n), 0));

/* the things a save holds are put in the read state: which slot or bit each has is the decoder's own tests' */
export function holding({ has = [], events, itemGot, adult, magic, moved }: Holding): GameState {
    const snapshot: SohRawSnapshot = {
        ...sohSnapshot(),
        linkAge: adult ? 0 : 1,
        magicLevel: magic ? 1 : 0,
        eventChkInf: bits(events, 14),
        itemGetInf: bits(itemGot, 4),
        sceneChest: Array<number>(101).fill(0),
    };
    const state = decodeSohSnapshot(snapshot);
    return {
        ...state,
        inventory: [...(state.inventory ?? []), ...has],
        flags: { ...state.flags, ...(magic ? { magic_acquired: true } : {}), ...(moved ? { things_moved: true } : {}) },
    };
}

const SWORD = 'master_sword';
const STONES = ['kokiri_emerald', 'goron_ruby', 'zora_sapphire'];
const LETTER = 0x40;
const grown = (h: Holding = {}): Holding => ({ ...h, has: [SWORD, ...(h.has ?? [])], adult: true });

/** quest · what Link has and has done · where Show on map goes (undefined: no button) · whom or what the built map must have
 * there, written from what the quest needs and not from the pin */
export const SIDE_QUEST_STATES: ReadonlyArray<readonly [quest: string, when: string, state: Holding, goes: string | undefined, whom?: string]> = [
    ['biggoron_trade', 'a child', {}, undefined],
    ['biggoron_trade', 'grown, nothing in hand', grown(), 'kakariko_village/act_r0_31', 'Cucco Lady'],
    ['biggoron_trade', 'the egg', grown({ has: ['pocket_egg'], events: [0x14] }), 'kakariko_houses/act_r0_2', 'Talon'],
    ['biggoron_trade', 'the egg, its sleeper never met', grown({ has: ['pocket_egg'] }), undefined],
    ['biggoron_trade', 'the cucco', grown({ has: ['pocket_cucco'], events: [0x13] }), 'kakariko_houses/act_r0_2', 'Talon'],
    ['biggoron_trade', 'the cucco, met but not crowed at', grown({ has: ['pocket_cucco'], events: [0x14] }), 'kakariko_houses/act_r0_2', 'Talon'],
    ['biggoron_trade', 'the cucco, crowed', grown({ has: ['pocket_cucco'], events: [LETTER, 0x13, 0x6a] }), 'kakariko_village/act_r0_31', 'Cucco Lady'],
    ['biggoron_trade', 'the cucco, never having met the sleeper', grown({ has: ['pocket_cucco'] }), undefined],
    ['biggoron_trade', 'Cojiro', grown({ has: ['cojiro'] }), 'lost_woods/carpenters_son', "Carpenter's Son"],
    ['biggoron_trade', 'the mushroom', grown({ has: ['odd_mushroom'] }), 'grannys_potion_shop/act_r0_0', 'Potion Granny'],
    ['biggoron_trade', 'the potion', grown({ has: ['odd_potion'], itemGot: [0x30] }), 'lost_woods/kokiri_girl', 'Kokiri'],
    ['biggoron_trade', 'the saw', grown({ has: ['poachers_saw'] }), 'gerudo_valley/carpenter_boss', 'Carpenter Boss'],
    ['biggoron_trade', 'the broken sword', grown({ has: ['broken_gorons_sword'] }), 'death_mountain_trail/biggoron', 'Biggoron'],
    ['biggoron_trade', 'the prescription', grown({ has: ['prescription'] }), 'zoras_domain/act_r0_1', 'King Zora'],
    ['biggoron_trade', 'the frog', grown({ has: ['eyeball_frog'] }), 'lakeside_laboratory/act_r0_0', 'Lakeside Scientist'],
    ['biggoron_trade', 'the drops', grown({ has: ['eyedrops'] }), 'death_mountain_trail/biggoron', 'Biggoron'],
    ['biggoron_trade', 'the claim check', grown({ has: ['claim_check'] }), 'death_mountain_trail/biggoron', 'Biggoron'],
    ['biggoron_trade', 'done', grown({ has: ['biggoron_sword'] }), undefined],
    ['biggoron_trade', 'things moved, nothing in hand', grown({ moved: true }), undefined],
    ['mask_shop', 'the shop open', { events: [LETTER] }, 'happy_mask_shop/act_r0_0', 'Shopkeeper'],
    ['mask_shop', 'the shop open, grown', grown({ events: [LETTER] }), 'happy_mask_shop/act_r0_0', 'Shopkeeper'],
    ['mask_shop', 'Keaton', { has: ['keaton_mask'], events: [LETTER] }, 'kakariko_village/act_r0_7', 'Castle Guard'],
    ['mask_shop', 'Skull', { has: ['skull_mask'], events: [LETTER] }, 'lost_woods/act_r9_0', 'Skull Kid'],
    ['mask_shop', 'Spooky', { has: ['spooky_mask'], events: [LETTER] }, 'graveyard/act_r1_0', 'Graveyard Boy'],
    ['mask_shop', 'Bunny, short of a stone', { has: ['bunny_hood', 'kokiri_emerald', 'goron_ruby'], events: [LETTER] }, undefined],
    ['mask_shop', 'Bunny, all three stones', { has: ['bunny_hood', ...STONES], events: [LETTER] }, 'hyrule_field/running_man', 'Running Man'],
    ['mask_shop', 'Bunny, all three stones, grown', grown({ has: ['bunny_hood', ...STONES], events: [LETTER] }), undefined],
    ['mask_shop', 'all paid for', { events: [LETTER, 0x8c, 0x8d, 0x8e, 0x8f] }, undefined],
    ['epona', 'no song, her father away', {}, 'hyrule_castle/act_r0_14', 'Malon'],
    ['epona', 'no song, her father awake but not home', { events: [0x13] }, 'hyrule_castle/act_r0_14', 'Malon'],
    ['epona', 'no song, her father home', { events: [0x13, 0x14] }, 'lon_lon_ranch/act_r0_14', 'Malon'],
    ['epona', 'no song, grown', grown({ events: [LETTER, 0x14] }), 'lon_lon_ranch/act_r0_14', 'Malon'],
    ['epona', 'no song, grown, her father never sent home', grown(), 'hyrule_castle/act_r0_14', 'Malon'],
    ['epona', 'the song, still a child', { has: ['song_epona'] }, undefined],
    ['epona', 'the song, grown', grown({ has: ['song_epona'] }), 'lon_lon_ranch/horse_rides', 'Horse Rides'],
    ['epona', 'won', grown({ has: ['song_epona'], events: [0x18] }), undefined],
    ['epona', 'things moved, no song', { moved: true }, undefined],
    ['gerudo_training', 'none freed', grown(), 'thieves_hideout/act_r2_5', 'Carpenter'],
    ['gerudo_training', 'one freed', grown({ events: [0x90] }), 'thieves_hideout/act_r4_8', 'Carpenter'],
    ['gerudo_training', 'the second freed first', grown({ events: [0x91] }), 'thieves_hideout/act_r2_5', 'Carpenter'],
    ['gerudo_training', 'two freed', grown({ events: [0x90, 0x91] }), 'thieves_hideout/act_r5_6', 'Carpenter'],
    ['gerudo_training', 'one left', grown({ events: [0x90, 0x91, 0x92] }), 'thieves_hideout/act_r1_8', 'Carpenter'],
    ['gerudo_training', 'the card', grown({ has: ['gerudo_card'], events: [0x90, 0x91, 0x92, 0x93] }), 'gerudos_fortress/ex_15', 'Exit to Gerudo Training Ground'],
    ['gerudo_training', 'things moved, the card and none freed', grown({ has: ['gerudo_card'], moved: true }), 'thieves_hideout/act_r2_5', 'Carpenter'],
    ['gerudo_training', 'done', grown({ has: ['gerudo_card', 'ice_arrows'] }), undefined],
    ['fire_arrows_quest', 'a child', {}, undefined],
    ['fire_arrows_quest', 'grown', grown(), 'lake_hylia/sunrise_spot', 'Sunrise Spot'],
    ['fire_arrows_quest', 'done', grown({ has: ['fire_arrows'] }), undefined],
    ['fire_arrows_quest', 'things moved', grown({ moved: true }), undefined],
    ['diving_scale', 'no scale', {}, 'zoras_domain/act_r0_8', 'Diving Zora'],
    ['diving_scale', 'no scale, grown', grown({ events: [LETTER] }), 'zoras_domain/act_r0_8', 'Diving Zora'],
    ['diving_scale', 'the first, still a child', { has: ['silver_scale'] }, undefined],
    ['diving_scale', 'the first, grown', grown({ has: ['silver_scale'] }), 'fishing_pond/fishing', 'Fishing'],
    ['diving_scale', 'done', grown({ has: ['golden_scale'] }), undefined],
    ['diving_scale', 'things moved, a scale and the game not won', { has: ['silver_scale'], moved: true }, 'zoras_domain/act_r0_8', 'Diving Zora'],
    ['song_sun_quest', 'not learned', {}, 'graveyard/ex_7', "Exit to Royal Family's Tomb"],
    ['song_sun_quest', 'done', { has: ['song_sun'] }, undefined],
    ['song_storms_quest', 'a child', {}, undefined],
    ['song_storms_quest', 'grown', grown(), 'windmill_dampes_grave/act_r6_4', 'Windmill Man'],
    ['song_storms_quest', 'done', grown({ has: ['song_storms'] }), undefined],
    ['spell_dins_fire', 'no fairy met', {}, undefined],
    ['spell_dins_fire', 'one met', { magic: true }, 'hyrule_castle/ex_3', "Exit to Great Fairy's Fountain"],
    ['spell_dins_fire', 'done', { has: ['dins_fire'] }, undefined],
    ['spell_farores_wind', 'one met', { magic: true }, 'zoras_fountain/ex_5', "Exit to Great Fairy's Fountain"],
    ['spell_farores_wind', 'done', { has: ['farores_wind'] }, undefined],
    ['spell_nayrus_love', 'one met, still a child', { magic: true }, undefined],
    ['spell_nayrus_love', 'grown', grown({ magic: true }), 'desert_colossus/ex_5', "Exit to Great Fairy's Fountain"],
    ['spell_nayrus_love', 'done', grown({ has: ['nayrus_love'] }), undefined],
];
