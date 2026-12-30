import type { GameState } from '@mabelguide/sdk';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from '../decode.js';
import { MM_ITEM_IDS, MM_QUEST_BITS, MM_SCENE_IDS } from '../ids.js';
import { afterSongOfTime } from './cycle.js';
import { mmSnapshot } from './snapshots.js';

/*
 * For tests: Majora's Mask's story as saves, step by step and stage by stage, read by the pack's own
 * decoder. The walkthrough's tests and the archive tests of its pins walk the same ones.
 */

/* What a hand-made save holds; the pack's own decoder reads it (MM-41, MM-42). */
export interface Save {
    items?: string[];
    quest?: string[];
    /** week events, [index, mask] */
    week?: Array<[number, number]>;
    owls?: number[];
    /** saved switch flags, [scene, flag] */
    switches?: Array<[number, number]>;
    /** temples whose boss key is held */
    bossKeys?: number[];
    magic?: boolean;
    mirrorShield?: boolean;
    scene?: string;
    day?: number;
    night?: boolean;
    human?: boolean;
    /** the port has seen the last fight won */
    finished?: boolean;
}

const idOf = (table: Record<number, string>, id: string): number => {
    const hit = Object.entries(table).find(([, v]) => v === id);
    if (!hit) throw new Error(`no id for ${id}`);
    return Number(hit[0]);
};
const questBit = (id: string): number => {
    const hit = MM_QUEST_BITS.find(([, v]) => v === id);
    if (!hit) throw new Error(`no quest bit for ${id}`);
    return hit[0];
};

function snapshotOf(s: Save): TwoShipRawSnapshot {
    const invItems = Array<number>(48).fill(0xff);
    (s.items ?? []).forEach((id, i) => (invItems[i] = idOf(MM_ITEM_IDS, id)));
    const weekEventReg = Array<number>(100).fill(0);
    for (const [index, mask] of s.week ?? []) weekEventReg[index] = (weekEventReg[index] ?? 0) | mask;
    const words = (perScene: number) => Array<number>(0x71 * perScene).fill(0);
    const switches = words(2);
    for (const [scene, flag] of s.switches ?? [])
        switches[scene * 2] = ((switches[scene * 2] ?? 0) | (1 << flag)) >>> 0;
    return {
        ...mmSnapshot(),
        isFirstCycle: 0,
        sceneFlags: { chests: words(1), collect: words(1), switches, clears: words(1) },
        day: s.day ?? 1,
        isNight: s.night ? 1 : 0,
        playerForm: s.human ? 4 : 3,
        equippedBtn0: s.human ? 0x4d : 0xff,
        sceneId: idOf(MM_SCENE_IDS, s.scene ?? 'south_clock_town'),
        magicLevel: s.magic ? 1 : 0,
        strayFairies: 0,
        equipsMask: s.mirrorShield ? 0x21 : 0x11,
        invItems,
        ammo: invItems.slice(0, 24).map(raw => (raw === 0xff ? 0 : 1)),
        questItems: (s.quest ?? []).reduce((acc, q) => acc | (1 << questBit(q)), 0) >>> 0,
        owlActivationFlags: (s.owls ?? []).reduce((acc, b) => acc | (1 << b), 0),
        dungeonItems: [0, 1, 2, 3].map(t => (s.bossKeys?.includes(t) ? 1 : 0)),
        weekEventReg,
        finished: s.finished === true,
    };
}
export const stateOf = (s: Save): GameState => decodeTwoShipSnapshot(snapshotOf(s));
export const stateAfterSong = (s: Save): GameState => decodeTwoShipSnapshot(afterSongOfTime(snapshotOf(s)));

export const merge = (...saves: Save[]): Save =>
    saves.reduce<Save>(
        (a, b) => ({
            ...a,
            ...b,
            items: [...(a.items ?? []), ...(b.items ?? [])],
            quest: [...(a.quest ?? []), ...(b.quest ?? [])],
            week: [...(a.week ?? []), ...(b.week ?? [])],
            owls: [...(a.owls ?? []), ...(b.owls ?? [])],
            switches: [...(a.switches ?? []), ...(b.switches ?? [])],
            bossKeys: [...(a.bossKeys ?? []), ...(b.bossKeys ?? [])],
        }),
        {},
    );

/*
 * Each tracked step and the kind of thing it rests on:
 *  - kept: `on` ticks it, and still does after the Song of Time;
 *  - cycle: `on` ticks it, the song unticks it, and each of `later` says it need never be redone;
 *  - place: it ticks while Link is somewhere there is no going back from without finishing.
 */
type Row =
    | { id: string; kind: 'kept'; on: Save[] }
    | { id: string; kind: 'cycle'; on: Save[]; later: Save[] }
    | { id: string; kind: 'place'; on: Save[] };
export const ocarina: Save = { items: ['ocarina_of_time'] };
const magic: Save = { magic: true };
export const item = (id: string): Save => ({ items: [id] });
export const quest = (id: string): Save => ({ quest: [id] });
export const week = (index: number, mask: number): Save => ({ week: [[index, mask]] });
const sonata = quest('song_sonata');
const odolwa = quest('remains_odolwa');
export const goht = quest('remains_goht');
export const gyorg = quest('remains_gyorg');
const twinmold = quest('remains_twinmold');
const fourRemains = merge(odolwa, goht, gyorg, twinmold);
const fightWon: Save = merge(fourRemains, { finished: true });

export const fortressBottled: Save = {
    switches: [
        [0x23, 0x0d],
        [0x23, 0x0e],
        [0x23, 0x0f],
        [0x23, 0x10],
    ],
};
const pinnacleBottled: Save = {
    switches: [
        [0x25, 0x0a],
        [0x25, 0x0b],
        [0x25, 0x0c],
    ],
};
const towerTurned: Save = { switches: [[0x58, 0x14]] };

export const ROWS: Row[] = [
    { id: 'reach_town', kind: 'kept', on: [week(59, 0x04), magic, ocarina] },
    { id: 'town_fairy', kind: 'cycle', on: [week(8, 0x80)], later: [magic, ocarina] },
    { id: 'town_fountain', kind: 'kept', on: [magic, ocarina] },
    { id: 'bombers_code', kind: 'cycle', on: [week(73, 0x20)], later: [ocarina] },
    { id: 'telescope', kind: 'cycle', on: [week(74, 0x80), week(74, 0x40)], later: [ocarina] },
    { id: 'moons_tear', kind: 'cycle', on: [week(74, 0x40)], later: [ocarina] },
    { id: 'town_deed', kind: 'cycle', on: [week(17, 0x80)], later: [ocarina] },
    { id: 'first_midnight', kind: 'cycle', on: [week(8, 0x40)], later: [ocarina] },
    { id: 'first_roof', kind: 'cycle', on: [{ scene: 'clock_tower_rooftop' }], later: [ocarina] },
    { id: 'take_ocarina', kind: 'kept', on: [ocarina] },
    { id: 'first_song_of_time', kind: 'kept', on: [quest('song_time'), quest('song_healing')] },
    { id: 'song_of_healing', kind: 'kept', on: [quest('song_healing')] },
    { id: 'enter_swamp', kind: 'kept', on: [week(1, 0x01)] },
    {
        id: 'find_koume',
        kind: 'cycle',
        on: [week(16, 0x10), week(84, 0x40), week(12, 0x08)],
        later: [sonata, odolwa],
    },
    { id: 'koume_potion', kind: 'cycle', on: [week(84, 0x40), week(12, 0x08)], later: [sonata, odolwa] },
    { id: 'save_koume', kind: 'cycle', on: [week(12, 0x08)], later: [sonata, odolwa] },
    {
        id: 'deku_palace',
        kind: 'cycle',
        on: [week(18, 0x01), week(88, 0x01), { scene: 'deku_kings_chamber' }],
        later: [sonata, odolwa],
    },
    { id: 'monkeys_song', kind: 'kept', on: [sonata] },
    { id: 'song_of_soaring', kind: 'kept', on: [quest('song_soaring')] },
    { id: 'raise_temple', kind: 'cycle', on: [week(20, 0x01)], later: [odolwa] },
    { id: 'woodfall_bow', kind: 'kept', on: [item('heros_bow')] },
    { id: 'woodfall_boss_key', kind: 'cycle', on: [{ bossKeys: [0] }], later: [odolwa] },
    { id: 'woodfall_boss', kind: 'cycle', on: [{ scene: 'odolwas_lair' }], later: [odolwa] },
    { id: 'woodfall_boss_fight', kind: 'kept', on: [odolwa] },
    { id: 'bomb_bag', kind: 'kept', on: [item('bombs'), week(0, 0x20)] },
    { id: 'enter_mountains', kind: 'kept', on: [week(0, 0x20)] },
    { id: 'lens_of_truth', kind: 'kept', on: [item('lens_of_truth')] },
    { id: 'goron_mask', kind: 'kept', on: [item('goron_mask')] },
    {
        id: 'crying_child',
        kind: 'kept',
        on: [week(24, 0x80), quest('song_lullaby_intro'), quest('song_goron_lullaby')],
    },
    {
        id: 'hot_spring_water',
        kind: 'cycle',
        on: [item('hot_spring_water')],
        later: [item('fire_arrows'), quest('song_lullaby_intro'), quest('song_goron_lullaby')],
    },
    { id: 'frozen_elder', kind: 'kept', on: [quest('song_lullaby_intro'), quest('song_goron_lullaby')] },
    { id: 'goron_lullaby', kind: 'kept', on: [quest('song_goron_lullaby')] },
    { id: 'sleeping_giant', kind: 'cycle', on: [week(30, 0x01)], later: [goht] },
    { id: 'snowhead_fire', kind: 'kept', on: [item('fire_arrows')] },
    { id: 'snowhead_boss_key', kind: 'cycle', on: [{ bossKeys: [1] }], later: [goht] },
    { id: 'snowhead_boss', kind: 'cycle', on: [{ scene: 'gohts_lair' }], later: [goht] },
    { id: 'snowhead_boss_fight', kind: 'kept', on: [goht] },
    { id: 'powder_keg', kind: 'kept', on: [item('powder_keg'), quest('song_epona')] },
    { id: 'eponas_song', kind: 'kept', on: [quest('song_epona')] },
    { id: 'enter_coast', kind: 'kept', on: [week(1, 0x08)] },
    { id: 'zora_mask', kind: 'kept', on: [item('zora_mask')] },
    { id: 'hookshot', kind: 'kept', on: [item('hookshot')] },
    { id: 'fortress_eggs', kind: 'cycle', on: [fortressBottled], later: [quest('song_bossa_nova'), gyorg] },
    { id: 'pinnacle_eggs', kind: 'cycle', on: [pinnacleBottled], later: [quest('song_bossa_nova'), gyorg] },
    { id: 'eggs_to_lab', kind: 'cycle', on: [week(19, 0x40)], later: [quest('song_bossa_nova'), gyorg] },
    { id: 'bossa_nova', kind: 'kept', on: [quest('song_bossa_nova')] },
    { id: 'wake_turtle', kind: 'cycle', on: [week(53, 0x20)], later: [gyorg] },
    { id: 'great_bay_ice', kind: 'kept', on: [item('ice_arrows')] },
    { id: 'great_bay_boss_key', kind: 'cycle', on: [{ bossKeys: [2] }], later: [gyorg] },
    { id: 'great_bay_boss', kind: 'cycle', on: [{ scene: 'gyorgs_lair' }], later: [gyorg] },
    { id: 'great_bay_boss_fight', kind: 'kept', on: [gyorg] },
    { id: 'captains_hat', kind: 'kept', on: [item('captains_hat')] },
    { id: 'song_of_storms', kind: 'kept', on: [quest('song_storms')] },
    { id: 'garos_mask', kind: 'kept', on: [item('garos_mask')] },
    {
        id: 'climb_canyon',
        kind: 'kept',
        on: [{ owls: [8] }, item('gibdo_mask'), { mirrorShield: true }, quest('song_elegy')],
    },
    { id: 'ikana_spring', kind: 'cycle', on: [week(14, 0x04)], later: [item('gibdo_mask')] },
    { id: 'gibdo_mask', kind: 'kept', on: [item('gibdo_mask')] },
    { id: 'mirror_shield', kind: 'kept', on: [{ mirrorShield: true }] },
    { id: 'elegy', kind: 'kept', on: [quest('song_elegy')] },
    { id: 'climb_stone_tower', kind: 'kept', on: [{ owls: [9] }, week(3, 0x02), twinmold] },
    { id: 'light_arrows', kind: 'kept', on: [item('light_arrows')] },
    { id: 'turn_tower', kind: 'cycle', on: [towerTurned], later: [twinmold] },
    { id: 'stone_tower_boss_key', kind: 'cycle', on: [{ bossKeys: [3] }], later: [twinmold] },
    { id: 'giants_mask', kind: 'kept', on: [item('giants_mask')] },
    { id: 'stone_tower_boss', kind: 'cycle', on: [{ scene: 'twinmolds_lair' }], later: [twinmold] },
    { id: 'stone_tower_boss_fight', kind: 'kept', on: [twinmold] },
    {
        id: 'last_midnight',
        kind: 'cycle',
        on: [merge(fourRemains, week(8, 0x40)), merge(fourRemains, week(25, 0x02))],
        later: [fightWon],
    },
    { id: 'call_giants', kind: 'cycle', on: [week(25, 0x02)], later: [fightWon] },
    { id: 'moon_field', kind: 'place', on: [{ scene: 'majoras_lair' }, fightWon] },
    { id: 'last_fight', kind: 'kept', on: [fightWon] },
];

/* The story so far at each stage, each on top of the last. */
export const newGame: Save = {};
const inTown = merge(newGame, week(59, 0x04));
const fairyHome = merge(inTown, week(8, 0x80), magic);
const codeTold = merge(fairyHome, week(73, 0x20));
const tearFell = merge(codeTold, week(74, 0x80), week(74, 0x20));
const tearTaken = merge(tearFell, week(74, 0x40), item('moons_tear'));
const deedTraded = merge(tearFell, week(74, 0x40), week(17, 0x80));
const towerOpen = merge(deedTraded, week(8, 0x40), { day: 3, night: true });
const onRoof = merge(towerOpen, { scene: 'clock_tower_rooftop' });
export const ocarinaBack = merge(onRoof, ocarina, quest('song_time'));
export const human: Save = merge(magic, ocarina, week(59, 0x04), { human: true }, item('deku_mask'), {
    quest: ['song_time', 'song_healing'],
});
const inSwamp = merge(human, week(1, 0x01));
const koumeSaved = merge(inSwamp, week(16, 0x10), week(84, 0x40), week(12, 0x08));
const sonataLearnt = merge(inSwamp, sonata);
const swampOpen = merge(sonataLearnt, quest('song_soaring'));
const templeUp = merge(swampOpen, week(20, 0x01));
const bow = merge(templeUp, item('heros_bow'));
const swampKey = merge(bow, { bossKeys: [0] });
export const swampDone: Save = merge(swampOpen, item('heros_bow'), odolwa, quest('song_oath'));
export const lullaby = merge(swampDone, week(0, 0x20), week(24, 0x80), {
    items: ['lens_of_truth', 'goron_mask'],
    quest: ['song_goron_lullaby'],
});
const giantAsleep = merge(lullaby, week(30, 0x01));
const fire = merge(giantAsleep, item('fire_arrows'));
export const mountainsDone = merge(lullaby, item('fire_arrows'), goht);
const epona = merge(mountainsDone, item('powder_keg'), quest('song_epona'));
export const eggsNeeded = merge(epona, week(1, 0x08), { items: ['zora_mask', 'hookshot'] });
const fortressEggs = merge(eggsNeeded, fortressBottled);
const allEggs = merge(fortressEggs, pinnacleBottled);
const eggsIn = merge(allEggs, week(19, 0x40));
const bossaNova = merge(eggsNeeded, quest('song_bossa_nova'));
const turtleUp = merge(bossaNova, week(53, 0x20));
export const seaDone = merge(bossaNova, item('ice_arrows'), gyorg);
const masksEast = merge(seaDone, quest('song_storms'), { items: ['captains_hat', 'garos_mask'] });
const canyon = merge(masksEast, { owls: [8] });
const springBack = merge(canyon, week(14, 0x04));
const gibdo = merge(canyon, item('gibdo_mask'));
export const elegy = merge(gibdo, { mirrorShield: true }, quest('song_elegy'));
const towerClimbed = merge(elegy, { owls: [9] });
const light = merge(towerClimbed, week(3, 0x02), item('light_arrows'));
const inverted = merge(light, week(3, 0x04), towerTurned);
const towerKey = merge(inverted, { bossKeys: [3] });
export const allRemains = merge(inverted, item('giants_mask'), twinmold);
const lastMidnight = merge(allRemains, week(8, 0x40), { day: 3, night: true });
const onMoon = merge(lastMidnight, week(25, 0x02), { scene: 'the_moon' });
const lastFight = merge(onMoon, { scene: 'majoras_lair' });
export const storyDone = merge(lastFight, fightWon);

/* stage, save, what is next, and what is next right after the Song of Time */
export const STAGES: Array<[string, Save, string, string]> = [
    ['a new game on Day 1', newGame, 'reach_town', 'reach_town'],
    ['in town on Day 1', inTown, 'town_fairy', 'town_fairy'],
    ['with magic', fairyHome, 'bombers_code', 'bombers_code'],
    ['with the code', codeTold, 'telescope', 'bombers_code'],
    ['the tear fallen', tearFell, 'moons_tear', 'bombers_code'],
    ['the tear in hand', tearTaken, 'town_deed', 'bombers_code'],
    ['the flower won', deedTraded, 'first_midnight', 'bombers_code'],
    ['midnight on the Final Night', towerOpen, 'first_roof', 'bombers_code'],
    ['the roof on the Final Night', onRoof, 'take_ocarina', 'bombers_code'],
    ['the ocarina taken back', ocarinaBack, 'first_song_of_time', 'song_of_healing'],
    ['just back as a human', human, 'enter_swamp', 'enter_swamp'],
    ['in the swamp', inSwamp, 'find_koume', 'find_koume'],
    ['the boat guide saved', koumeSaved, 'deku_palace', 'find_koume'],
    ['the Sonata learnt', sonataLearnt, 'song_of_soaring', 'song_of_soaring'],
    ['the swamp crossed', swampOpen, 'raise_temple', 'raise_temple'],
    ['the first temple up', templeUp, 'woodfall_bow', 'raise_temple'],
    ['the bow won', bow, 'woodfall_boss_key', 'raise_temple'],
    ['the first boss key held', swampKey, 'woodfall_boss', 'raise_temple'],
    ['before the first boss', merge(swampKey, { scene: 'odolwas_lair' }), 'woodfall_boss_fight', 'raise_temple'],
    ['the first temple done', swampDone, 'bomb_bag', 'bomb_bag'],
    ['with a Bomb Bag', merge(swampDone, item('bombs')), 'enter_mountains', 'enter_mountains'],
    ['in the north without a Bomb Bag', merge(swampDone, week(0, 0x20)), 'lens_of_truth', 'lens_of_truth'],
    ['the lullaby learnt', lullaby, 'sleeping_giant', 'sleeping_giant'],
    ['the wind down', giantAsleep, 'snowhead_fire', 'sleeping_giant'],
    ['the Fire Arrows won', fire, 'snowhead_boss_key', 'sleeping_giant'],
    ['the second temple done', mountainsDone, 'powder_keg', 'powder_keg'],
    ['Epona back', epona, 'enter_coast', 'enter_coast'],
    ['the Hookshot won', eggsNeeded, 'fortress_eggs', 'fortress_eggs'],
    ['the pirates’ eggs bottled', fortressEggs, 'pinnacle_eggs', 'fortress_eggs'],
    ['all seven eggs bottled', allEggs, 'eggs_to_lab', 'fortress_eggs'],
    ['the eggs hatched', eggsIn, 'bossa_nova', 'fortress_eggs'],
    ['the Bossa Nova learnt', bossaNova, 'wake_turtle', 'wake_turtle'],
    ['the turtle awake', turtleUp, 'great_bay_ice', 'wake_turtle'],
    ['the third temple done', seaDone, 'captains_hat', 'captains_hat'],
    ["the canyon's masks won", masksEast, 'climb_canyon', 'climb_canyon'],
    ['in the canyon', canyon, 'ikana_spring', 'ikana_spring'],
    ['the river back', springBack, 'gibdo_mask', 'ikana_spring'],
    ['the Gibdo Mask won', gibdo, 'mirror_shield', 'mirror_shield'],
    ['the Elegy learnt', elegy, 'climb_stone_tower', 'climb_stone_tower'],
    ['the tower climbed', towerClimbed, 'light_arrows', 'light_arrows'],
    ['the Light Arrows won', light, 'turn_tower', 'turn_tower'],
    ['the tower turned', inverted, 'stone_tower_boss_key', 'turn_tower'],
    ['the last boss key held', towerKey, 'giants_mask', 'turn_tower'],
    ['all four remains', allRemains, 'last_midnight', 'last_midnight'],
    ['midnight with all four remains', lastMidnight, 'call_giants', 'last_midnight'],
    ['on the moon', onMoon, 'moon_field', 'last_midnight'],
    ['the last fight', lastFight, 'last_fight', 'last_midnight'],
];

/* the save with every step before this one done: `on`'s first way to do each */
export const saveBefore = (id: string): Save =>
    merge(...ROWS.slice(0, ROWS.findIndex(r => r.id === id)).map(r => r.on[0] ?? {}));
