import {
    createEvaluationContext,
    evaluate,
    findNextStep,
    GameManifestSchema,
    getStepStatus,
    spoilerView,
    walkthroughReach,
    type Condition,
    type GameState,
} from '@gameslate/sdk';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { drawnText, linesNaming } from '../zelda/drawn-text.js';
import { keptBackWaysOut, placesNamedBy } from '../zelda/named-ways.js';
import { catalogue } from './catalogue.js';
import { decodeTwoShipSnapshot, type TwoShipRawSnapshot } from './decode.js';
import { afterSongOfTime } from './fixtures/cycle.js';
import { mmSnapshot } from './fixtures/snapshots.js';
import { MM_ITEM_IDS, MM_QUEST_BITS, MM_SCENE_IDS } from './ids.js';
import { SMALL_KEYS_LIST } from './keys.js';
import { walkthrough as ootWalkthrough } from '../ship-of-harkinian/catalogue/walkthrough.js';
import { walkthrough } from './walkthrough.js';

/* What a hand-made save holds; the pack's own decoder reads it (MM-41, MM-42). */
interface Save {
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
        questItems: (s.quest ?? []).reduce((acc, q) => acc | (1 << questBit(q)), 0) >>> 0,
        owlActivationFlags: (s.owls ?? []).reduce((acc, b) => acc | (1 << b), 0),
        dungeonItems: [0, 1, 2, 3].map(t => (s.bossKeys?.includes(t) ? 1 : 0)),
        weekEventReg,
    };
}
const stateOf = (s: Save): GameState => decodeTwoShipSnapshot(snapshotOf(s));
const stateAfterSong = (s: Save): GameState => decodeTwoShipSnapshot(afterSongOfTime(snapshotOf(s)));
const ctxOf = (s: GameState) => createEvaluationContext(catalogue, s);

const merge = (...saves: Save[]): Save =>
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

const allSteps = walkthrough.chapters.flatMap(c => c.steps.map(step => ({ chapter: c, step })));
const stepOf = (id: string) => {
    const hit = allSteps.find(s => s.step.id === id);
    if (!hit) throw new Error(`no step ${id}`);
    return hit.step;
};
const statusOf = (id: string, state: GameState) => getStepStatus(stepOf(id), state, ctxOf(state));
const nextOf = (state: GameState) => findNextStep(walkthrough, state, ctxOf(state))?.step.id;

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
const ocarina: Save = { items: ['ocarina_of_time'] };
const magic: Save = { magic: true };
const item = (id: string): Save => ({ items: [id] });
const quest = (id: string): Save => ({ quest: [id] });
const week = (index: number, mask: number): Save => ({ week: [[index, mask]] });
const sonata = quest('song_sonata');
const odolwa = quest('remains_odolwa');
const goht = quest('remains_goht');
const gyorg = quest('remains_gyorg');
const twinmold = quest('remains_twinmold');
const fourRemains = merge(odolwa, goht, gyorg, twinmold);

const fortressBottled: Save = {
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

const ROWS: Row[] = [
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
    { id: 'woodfall_boss', kind: 'kept', on: [odolwa] },
    { id: 'enter_mountains', kind: 'kept', on: [week(0, 0x20)] },
    { id: 'lens_of_truth', kind: 'kept', on: [item('lens_of_truth')] },
    { id: 'goron_mask', kind: 'kept', on: [item('goron_mask')] },
    {
        id: 'crying_child',
        kind: 'kept',
        on: [week(24, 0x80), quest('song_lullaby_intro'), quest('song_goron_lullaby')],
    },
    { id: 'frozen_elder', kind: 'kept', on: [quest('song_lullaby_intro'), quest('song_goron_lullaby')] },
    { id: 'goron_lullaby', kind: 'kept', on: [quest('song_goron_lullaby')] },
    { id: 'sleeping_giant', kind: 'cycle', on: [week(30, 0x01)], later: [goht] },
    { id: 'snowhead_fire', kind: 'kept', on: [item('fire_arrows')] },
    { id: 'snowhead_boss_key', kind: 'cycle', on: [{ bossKeys: [1] }], later: [goht] },
    { id: 'snowhead_boss', kind: 'kept', on: [goht] },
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
    { id: 'great_bay_boss', kind: 'kept', on: [gyorg] },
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
    { id: 'stone_tower_boss', kind: 'kept', on: [twinmold] },
    {
        id: 'last_midnight',
        kind: 'cycle',
        on: [merge(fourRemains, week(8, 0x40)), merge(fourRemains, week(25, 0x02))],
        later: [],
    },
    { id: 'call_giants', kind: 'cycle', on: [week(25, 0x02)], later: [] },
    { id: 'moon_field', kind: 'place', on: [{ scene: 'majoras_lair' }] },
];
/* nothing in the save tells: the game saves nothing after the last fight */
const UNTRACKED = ['last_fight'];

describe('MM-41: a step ticks from the save, through the three-day cycle', () => {
    it('lists every step, tracked or not', () => {
        expect(ROWS.map(r => r.id)).toEqual(allSteps.filter(s => s.step.done).map(s => s.step.id));
        expect(allSteps.filter(s => !s.step.done).map(s => s.step.id)).toEqual(UNTRACKED);
    });

    it.each(ROWS)('$id ($kind) is open on a new game', ({ id }) => {
        expect(statusOf(id, stateOf({}))).toBe('not_done');
    });

    it.each(ROWS)('$id ($kind) ticks', ({ id, on }) => {
        for (const save of on) expect([save, statusOf(id, stateOf(save))]).toEqual([save, 'done']);
    });

    it.each(ROWS.filter(r => r.kind === 'kept'))('$id stays ticked after the Song of Time', ({ id, on }) => {
        for (const save of on) expect([save, statusOf(id, stateAfterSong(save))]).toEqual([save, 'done']);
    });

    it.each(ROWS.filter(r => r.kind === 'cycle'))(
        '$id comes back after the Song of Time, until what follows it is won',
        ({ id, on, later }) => {
            for (const save of on) {
                expect([save, statusOf(id, stateAfterSong(save))]).toEqual([save, 'not_done']);
                for (const won of later)
                    expect([won, statusOf(id, stateAfterSong(merge(save, won)))]).toEqual([won, 'done']);
            }
        },
    );

    it('the first Song of Time is learnt on the roof but only done once the clock has gone back', () => {
        const learnt = merge(ocarina, quest('song_time'), { day: 3, night: true, scene: 'clock_tower_rooftop' });
        expect(statusOf('first_song_of_time', stateOf(learnt))).toBe('not_done');
        expect(statusOf('first_song_of_time', stateAfterSong(learnt))).toBe('done');
    });
});

/* The story so far at each stage, each on top of the last. */
const newGame: Save = {};
const inTown = merge(newGame, week(59, 0x04));
const fairyHome = merge(inTown, week(8, 0x80), magic);
const codeTold = merge(fairyHome, week(73, 0x20));
const tearFell = merge(codeTold, week(74, 0x80), week(74, 0x20));
const tearTaken = merge(tearFell, week(74, 0x40), item('moons_tear'));
const deedTraded = merge(tearFell, week(74, 0x40), week(17, 0x80));
const towerOpen = merge(deedTraded, week(8, 0x40), { day: 3, night: true });
const onRoof = merge(towerOpen, { scene: 'clock_tower_rooftop' });
const ocarinaBack = merge(onRoof, ocarina, quest('song_time'));
const human: Save = merge(magic, ocarina, week(59, 0x04), { human: true }, item('deku_mask'), {
    quest: ['song_time', 'song_healing'],
});
const inSwamp = merge(human, week(1, 0x01));
const koumeSaved = merge(inSwamp, week(16, 0x10), week(84, 0x40), week(12, 0x08));
const sonataLearnt = merge(inSwamp, sonata);
const swampOpen = merge(sonataLearnt, quest('song_soaring'));
const templeUp = merge(swampOpen, week(20, 0x01));
const bow = merge(templeUp, item('heros_bow'));
const swampKey = merge(bow, { bossKeys: [0] });
const swampDone: Save = merge(swampOpen, item('heros_bow'), odolwa, quest('song_oath'));
const lullaby = merge(swampDone, week(0, 0x20), week(24, 0x80), {
    items: ['lens_of_truth', 'goron_mask'],
    quest: ['song_goron_lullaby'],
});
const giantAsleep = merge(lullaby, week(30, 0x01));
const fire = merge(giantAsleep, item('fire_arrows'));
const mountainsDone = merge(lullaby, item('fire_arrows'), goht);
const epona = merge(mountainsDone, item('powder_keg'), quest('song_epona'));
const eggsNeeded = merge(epona, week(1, 0x08), { items: ['zora_mask', 'hookshot'] });
const fortressEggs = merge(eggsNeeded, fortressBottled);
const allEggs = merge(fortressEggs, pinnacleBottled);
const eggsIn = merge(allEggs, week(19, 0x40));
const bossaNova = merge(eggsNeeded, quest('song_bossa_nova'));
const turtleUp = merge(bossaNova, week(53, 0x20));
const seaDone = merge(bossaNova, item('ice_arrows'), gyorg);
const masksEast = merge(seaDone, quest('song_storms'), { items: ['captains_hat', 'garos_mask'] });
const canyon = merge(masksEast, { owls: [8] });
const springBack = merge(canyon, week(14, 0x04));
const gibdo = merge(canyon, item('gibdo_mask'));
const elegy = merge(gibdo, { mirrorShield: true }, quest('song_elegy'));
const towerClimbed = merge(elegy, { owls: [9] });
const light = merge(towerClimbed, week(3, 0x02), item('light_arrows'));
const inverted = merge(light, week(3, 0x04), towerTurned);
const towerKey = merge(inverted, { bossKeys: [3] });
const allRemains = merge(inverted, item('giants_mask'), twinmold);
const lastMidnight = merge(allRemains, week(8, 0x40), { day: 3, night: true });
const onMoon = merge(lastMidnight, week(25, 0x02), { scene: 'the_moon' });
const lastFight = merge(onMoon, { scene: 'majoras_lair' });

/* stage, save, what is next, and what is next right after the Song of Time */
const STAGES: Array<[string, Save, string, string]> = [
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
    ['the first temple done', swampDone, 'enter_mountains', 'enter_mountains'],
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

describe('MM-42: Next names the right step', () => {
    it.each(STAGES)('%s', (_stage, save, next) => expect(nextOf(stateOf(save))).toBe(next));

    it.each(STAGES)('right after the Song of Time: %s', (_stage, save, _next, afterSong) =>
        expect(nextOf(stateAfterSong(save))).toBe(afterSong),
    );

    it('goes back to the mountains when the third temple was done before the second', () => {
        const seaFirst = merge(lullaby, item('powder_keg'), item('ice_arrows'), gyorg, {
            items: ['zora_mask', 'hookshot'],
            quest: ['song_epona', 'song_bossa_nova'],
        });
        expect(nextOf(stateOf(seaFirst))).toBe('sleeping_giant');
        /* and with the second done too, past the sea */
        expect(nextOf(stateOf(merge(seaFirst, item('fire_arrows'), goht)))).toBe('captains_hat');
    });

    it('one egg short is not all of them', () => {
        const three = merge(eggsNeeded, { switches: fortressBottled.switches?.slice(1) ?? [] });
        expect(nextOf(stateOf(three))).toBe('fortress_eggs');
    });

    it('does not count the roof’s open door in a later cycle as the end', () => {
        expect(nextOf(stateOf(merge(swampDone, week(8, 0x40), { day: 3, night: true })))).toBe('enter_mountains');
    });
});

/* every item a condition asks for */
const itemsIn = (c: Condition | undefined): string[] => {
    if (!c) return [];
    if ('has' in c) return [c.has];
    if ('all' in c) return c.all.flatMap(itemsIn);
    if ('any' in c) return c.any.flatMap(itemsIn);
    return 'not' in c ? itemsIn(c.not) : [];
};

describe('MM-40: someone who moves with the day is looked for in each place', () => {
    it.each([
        ['koume_potion', ['First Day', 'Second and Third', 'Woods of Mystery', 'as yourself'], ['by the shop']],
        ['frozen_elder', ['on the first', 'on the second', 'on the third', 'Mountain Village itself'], []],
        /* the brothers race in daylight on all three days (EnIn) */
        ['garos_mask', ['any of the three days', '10 Rupees'], ['before the third']],
    ])('%s', (id, places, wrong) => {
        expect(places.filter(p => !stepOf(id).text.includes(p))).toEqual([]);
        expect(wrong.filter(p => stepOf(id).text.includes(p))).toEqual([]);
        expect(stepOf(id).pinId).toBeUndefined();
    });
});

describe('MM-41: a step that is left after the Song of Time asks for no work twice', () => {
    it('goes back into the castle by its front gate, not through the well', () =>
        expect(stepOf('elegy').text).toMatch(/front gate.*floor switch.*sun block/));
});

describe('MM-43: a step points at the Map and lists its needs', () => {
    it("puts every step on one of the game's maps", () => {
        const file = path.join(import.meta.dirname, '../registry/games/2ship2harkinian/manifest.json');
        const manifest = GameManifestSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
        for (const { chapter, step } of allSteps)
            expect(manifest.locations, step.id).toHaveProperty(step.locationId ?? chapter.locationId ?? 'none');
    });

    it('needs only items the catalogue draws', () => {
        const known = new Set(catalogue.items.map(i => i.id));
        const needed = allSteps.flatMap(s => s.step.needs ?? []);
        expect(needed.length).toBeGreaterThan(0);
        expect(needed.filter(id => !known.has(id))).toEqual([]);
    });

    it.each([
        ['town_fairy', 'laundry_pool', 'act_r0_4'],
        ['bombers_code', 'north_clock_town', 'act_r0_14'],
        ['woodfall_bow', 'woodfall_temple', 'chest_27'],
        ['snowhead_boss_key', 'snowhead_temple', 'chest_30'],
        ['hookshot', 'pirates_fortress_interior', 'chest_2'],
        ['mirror_shield', 'beneath_the_well', 'chest_27'],
        ['giants_mask', 'stone_tower_temple_inverted', 'chest_26'],
    ])('%s points at its pin in %s', (id, location, pin) => {
        const hit = allSteps.find(s => s.step.id === id);
        expect(hit?.step.locationId ?? hit?.chapter.locationId).toBe(location);
        expect(hit?.step.pinId).toBe(pin);
    });

    it('needs nothing the player could not have by then', () => {
        /* each step's needs are won in an earlier step, come with the game, or are bought */
        const START = ['kokiri_sword', 'deku_mask', 'boss_key', 'song_oath'];
        const won = new Set(START);
        for (const { step } of allSteps) {
            expect([step.id, (step.needs ?? []).filter(id => !won.has(id))]).toEqual([step.id, []]);
            for (const id of itemsIn(step.done)) won.add(id);
        }
    });
});

const REGIONS = /Swamp|Woodfall|Mountain|Goron|Snowhead|Great Bay|Zora|Pirate|Ikana|Canyon|Stone Tower/;
const BOSSES = /Odolwa|Goht|Gyorg|Twinmold|Giants?\b(?!['’]s)/;

describe('MM-44: a first-time player reads no region, boss or Giant early', () => {
    const titlesDrawn = (state: GameState): string[] => {
        const ctx = ctxOf(state);
        const reach = walkthroughReach(walkthrough, state, ctx);
        return walkthrough.chapters
            .filter(
                c =>
                    spoilerView('left', {
                        found: reach.chapter(c.id),
                        safe: c.revealWhen ? evaluate(c.revealWhen, state, ctx) : undefined,
                        kind: 'title',
                    }) === 'shown',
            )
            .flatMap(c => [c.title, ...c.steps.map(s => s.title)]);
    };

    it('draws the first chapter alone on Day 1, and one more at each milestone', () => {
        const chapters = (save: Save) =>
            walkthrough.chapters.filter(c => titlesDrawn(stateOf(save)).includes(c.title)).map(c => c.id);
        expect(chapters(newGame)).toEqual(['first_three_days']);
        expect(chapters(ocarinaBack)).toEqual(['first_three_days', 'human_again']);
        expect(chapters(human)).toEqual(['first_three_days', 'human_again', 'to_the_swamp']);
        expect(chapters(swampDone).at(-1)).toBe('to_the_mountains');
        expect(chapters(mountainsDone).at(-1)).toBe('to_the_sea');
        expect(chapters(seaDone).at(-1)).toBe('to_the_canyon');
        expect(chapters(allRemains).at(-1)).toBe('the_last_night');
    });

    it('names no region on Day 1, in a title or in the hint of a step', () => {
        expect(titlesDrawn(stateOf(newGame)).filter(t => REGIONS.test(t))).toEqual([]);
        const first = walkthrough.chapters[0]?.steps ?? [];
        expect(first.length).toBeGreaterThan(0);
        expect(first.filter(s => REGIONS.test(s.text) || BOSSES.test(s.text))).toEqual([]);
    });

    it('names no boss, and no Giant before all four are freed', () => {
        const early = walkthrough.chapters.filter(c => c.id !== 'the_last_night');
        const lines = early.flatMap(c => [c.title, ...c.steps.flatMap(s => [s.title, s.text])]);
        expect(lines.filter(l => BOSSES.test(l))).toEqual([]);
    });

    it('draws none of it anywhere at levels 1 and 2 on Day 1', () => {
        for (const level of ['found', 'left'] as const)
            expect(linesNaming(drawnText(catalogue, stateOf(newGame), level), BOSSES)).toEqual([]);
    });
});

describe('MM-40, MM-45: the story, and only the story', () => {
    it('MM-40: the pack ships it, the three days first, then region by region', () => {
        expect(catalogue.walkthrough?.chapters.map(c => c.id)).toEqual([
            'first_three_days',
            'human_again',
            'to_the_swamp',
            'swamp_temple',
            'to_the_mountains',
            'mountain_temple',
            'to_the_sea',
            'sea_temple',
            'to_the_canyon',
            'tower_temple',
            'the_last_night',
        ]);
    });

    it('MM-40: each step is short and says how', () => {
        for (const { step } of allSteps) {
            expect([step.id, step.title.length <= 40]).toEqual([step.id, true]);
            expect([step.id, step.text.length <= 480]).toEqual([step.id, true]);
        }
    });

    it('MM-45: asks for no mask the story does without, no fairy count and no Notebook', () => {
        const STORY_MASKS = [
            'deku_mask',
            'goron_mask',
            'zora_mask',
            'captains_hat',
            'garos_mask',
            'gibdo_mask',
            'giants_mask',
        ];
        const masks = catalogue.items.filter(i => i.category === 'mask' || i.category === 'form').map(i => i.id);
        const optional = [...masks.filter(id => !STORY_MASKS.includes(id)), 'gilded_sword'];
        const asked = allSteps.flatMap(s => [...(s.step.needs ?? []), ...itemsIn(s.step.done)]);
        expect(asked.filter(id => optional.includes(id))).toEqual([]);
        expect(JSON.stringify(allSteps)).not.toMatch(/"counter"|"met_|bombers_notebook/);
    });
});

describe('MM-98: a temple gives its keys in any order', () => {
    it('no step counts the small keys, which any order would make wrong', () => {
        const texts = (catalogue.walkthrough?.chapters ?? []).flatMap(c => c.steps.map(s => s.text));
        expect(texts.filter(t => /small key/.test(t))).not.toEqual([]);
        expect(texts.filter(t => /\b(first|second|third|next|last|final) (small )?key\b/i.test(t))).toEqual([]);
    });
});

/* the save with every step before this one done: `on`'s first way to do each */
const saveBefore = (id: string): Save =>
    merge(...ROWS.slice(0, id === 'last_fight' ? undefined : ROWS.findIndex(r => r.id === id)).map(r => r.on[0] ?? {}));
const REGISTRY = path.join(import.meta.dirname, '../registry/games/2ship2harkinian/manifest.json');

describe('MM-103: the Map names a way out to a place the open step names', () => {
    it.each(allSteps.map(s => s.step.id))('%s', id => {
        /* the tower opened on the first cycle's last night, so the last night to come is after the song */
        const state = (id === 'last_midnight' ? stateAfterSong : stateOf)(saveBefore(id));
        expect(nextOf(state)).toBe(id);
        expect(keptBackWaysOut({ catalogue, state, manifestPath: REGISTRY, step: stepOf(id) })).toEqual([]);
    });

    it('has places to name, Termina Field for the south gate among them', () => {
        expect(placesNamedBy(REGISTRY, stepOf('enter_swamp'))).toEqual(['Termina Field', 'Southern Swamp']);
        expect(allSteps.filter(s => placesNamedBy(REGISTRY, s.step).length > 0).length).toBeGreaterThan(20);
    });

    it('keeps back a place no step has named yet', () => {
        const kept = (id: string) =>
            keptBackWaysOut({ catalogue, state: stateOf(saveBefore(id)), manifestPath: REGISTRY, step: stepOf('enter_swamp') });
        for (const id of ['town_fairy', 'song_of_healing'])
            expect(kept(id)).toEqual(['found: Termina Field', 'found: Southern Swamp', 'left: Termina Field', 'left: Southern Swamp']);
    });
});

describe('MM-99: where a spare key is stays true once it is taken', () => {
    it.each([['Majora’s Mask', walkthrough], ['Ocarina of Time', ootWalkthrough]] as const)('%s', (_game, { chapters }) => {
        const hints = chapters
            .flatMap(c => c.steps.flatMap(s => s.text.split(/(?<=[.!?])\s+/)))
            .filter(line => /\b(if|short|missing|spare)\b/i.test(line) && /\b(small key|key short|stray fair|skulltula|spare)/i.test(line));
        expect(hints.filter(line => !/ in Items\b/.test(line))).toEqual([]);
    });

    it('the hall in the snow points at the card that ticks each place', () => {
        expect(stepOf('snowhead_boss_key').text).toContain('tap Small Keys in Items');
        const card = catalogue.counters.find(c => c.label === 'Small Keys' && c.opens);
        expect(card?.opens).toEqual({ checklist: SMALL_KEYS_LIST });
    });
});
