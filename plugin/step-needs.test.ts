import { createEvaluationContext, evaluate, layoutSlotViews, type Walkthrough } from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogue as mmCatalogue } from './2ship2harkinian/catalogue.js';
import { item, merge, stateAfterSong, stateOf, swampDone, type Save } from './2ship2harkinian/fixtures/story.js';
import { MM_USED_UP } from './2ship2harkinian/ids.js';
import { walkthrough as mmWalkthrough } from './2ship2harkinian/walkthrough.js';
import { OOT_USED_UP } from './ship-of-harkinian/ids.js';
import { walkthrough as ootWalkthrough } from './ship-of-harkinian/catalogue/walkthrough.js';
import { catalogue as ootCatalogue } from './ship-of-harkinian/pack.js';
import { inHandId } from './zelda/in-hand.js';
import { itemsNamed, leftUnsaid, namedOnly, neverGiven, stepsIn, type Reasons, type Words } from './zelda/step-needs-checks.js';

/*
 * What a step can't be done without is in its needs, or a step before it always gives it (OOT-189, MM-200). Majora's
 * "Break through the ice" named bombs in a sentence, listed the bow alone, and no step sent anybody for a Bomb Bag.
 */

const WORDS: Words = [
    [/\b(bombs?|Bomb)\b(?! (Shop|Bag|Flower))/, 'bombs'],
    [/\bBombchus?\b/, 'bombchu'],
    [/\b[Bb]ottles?\b/, 'bottle'],
    [/\bbeans?\b/, 'magic_beans'],
    [/(?<![Ss]ilver )\b[Rr]upees\b/, 'rupees'],
];
const MM_WORDS: Words = [
    ...WORDS,
    [/\b([Aa]rrows?|[Bb]ow)\b/, 'heros_bow'],
    [/\bkeg\b/, 'powder_keg'],
    [/\bas a Goron\b/, 'goron_mask'],
    [/\bas a Deku Scrub\b/, 'deku_mask'],
    [/\bas a Zora\b/, 'zora_mask'],
];
const OOT_WORDS: Words = [...WORDS, [/\b([Aa]rrows?|[Bb]ow)\b/, 'fairy_bow'], [/\bmagic\b/, 'magic']];

const USED_UP = ['bombs', 'bombchu', 'deku_stick', 'deku_nut', 'magic_beans', 'powder_keg', 'blue_fire', 'hot_spring_water'];

/* no save says which bottles are empty, so none is ever in a need: the witch’s potion comes in one everybody keeps */
const BOTTLE = 'the witch’s potion in the swamp comes in one, kept for good';

const MM: Reasons = {
    start: ['kokiri_sword'],
    usedUp: USED_UP,
    onTheWay: {
        deku_mask: 'the salesman, with the Song of Healing',
        moons_tear: 'the step before, outside the Observatory',
        deku_stick: 'Deku Babas, some of them in the temple',
        boss_key: 'the step before',
        powder_keg: 'the step before, and the Bomb Shop after a Song of Time',
        magic_beans: 'the step’s words say who sells them',
        deku_nut: 'the Trading Post',
        pictograph_box: 'Koume, once healed, at the boat hut',
        song_oath: 'the first boss’s Giant',
    },
    named: {
        'moons_tear: moons_tear': 'given by it',
        'enter_swamp: song_time': 'learnt on the roof, and handy only',
        'koume_potion: bottle': 'given by it',
        'save_koume: bottle': BOTTLE,
        'monkeys_song: spring_water': 'the pool there fills the bottle',
        'monkeys_song: bottle': BOTTLE,
        'monkeys_song: magic_beans': 'got on the way there, the first one free',
        'woodfall_boss_key: boss_key': 'given by it',
        'woodfall_boss_fight: deku_nut': 'the other way to stun him',
        'bomb_bag: rupees': 'its price, and no item',
        'hot_spring_water: bottle': BOTTLE,
        'snowhead_boss_key: boss_key': 'given by it',
        'powder_keg: powder_keg': 'given by it',
        'fortress_eggs: bottle': BOTTLE,
        'pinnacle_eggs: seahorse': 'given there, for the picture',
        'pinnacle_eggs: bottle': BOTTLE,
        'eggs_to_lab: bottle': BOTTLE,
        'great_bay_boss_key: boss_key': 'given by it',
        'garos_mask: rupees': 'the race’s price, and no item',
        'mirror_shield: bottle': BOTTLE,
        'elegy: song_time': 'what may have come before',
        'stone_tower_boss_key: boss_key': 'given by it',
    },
};
const OOT: Reasons = {
    start: [],
    usedUp: USED_UP,
    onTheWay: {
        deku_stick: 'the withered plants on the way to the tree, as the step at the Slingshot says',
        song_time: 'learnt as the ocarina is caught',
        cucco_child: 'the egg of the step before, by morning',
        zeldas_letter: 'Zelda, in the garden',
        bombs: 'what cut grass, pots and rocks leave, once the bag is held',
        bottle: 'Ruto’s letter comes in it',
        kokiri_emerald: 'the first boss’s end',
        goron_ruby: 'the second boss’s end',
        zora_sapphire: 'the third boss’s end',
        blue_fire: 'the Ice Cavern, in the step before',
        golden_gauntlets: 'a chest in the Shadow trial',
        boss_key: 'the step before',
    },
    named: {
        'deku_shield: rupees': 'its price, and no item',
        'slingshot: deku_stick': 'for further down, and told here while the way back is short',
        'silver_scale: rupees': 'the game’s price, and no item',
        'rutos_letter: bottle': 'given by it',
        'king_zora: bottle': 'given by it',
        'forest_sisters: compass': 'given by it',
        'forest_boss_key: boss_key': 'given by it',
        'phantom_ganon: song_prelude': 'given after it',
        'fire_boss_key: boss_key': 'given by it',
        'ice_blue_fire: dungeon_map': 'given by it',
        'ice_blue_fire: blue_fire': 'given by it',
        'zora_tunic: bottle': 'Ruto’s letter came in it, kept for good',
        'longshot: dins_fire': 'handy only: the Hammer does it, which every player has',
        'water_boss_key: boss_key': 'given by it',
        'magic_meter: magic': 'given by it',
        'shadow_pot_key: song_sun': 'handy only: what is stopped by it can be fought',
        'shadow_boss_key: boss_key': 'given by it',
        'spirit_sun_key: bombchu': 'a chest there has them',
        'spirit_boss_key: boss_key': 'given by it',
        'rainbow_bridge: bottle': 'handy only: what a fairy or a potion goes in',
        'rainbow_bridge: magic': 'what a potion fills',
        'water_trial: blue_fire': 'got there',
        'spirit_trial: bombchu': 'a chest in the trial has them',
        'shadow_trial: golden_gauntlets': 'given by it',
        'tower: boss_key': 'given by it',
        'ganon: biggoron_sword': 'the other way is the Hammer, which every player has',
    },
};

/* what the game's code asks for, where a step before may not have given it */
const MM_REALLY: Readonly<Record<string, readonly string[]>> = {
    town_deed: ['moons_tear'],
    monkeys_song: ['deku_mask', 'ocarina_of_time'],
    woodfall_bow: ['deku_mask', 'deku_stick'],
    enter_mountains: ['heros_bow', 'bombs'],
    goron_mask: ['lens_of_truth', 'song_healing'],
    hot_spring_water: ['goron_mask', 'lens_of_truth'],
    frozen_elder: ['goron_mask', 'hot_spring_water'],
    snowhead_fire: ['goron_mask', 'bombs'],
    eponas_song: ['goron_mask', 'powder_keg'],
    fortress_eggs: ['zora_mask', 'hookshot'],
    pinnacle_eggs: ['zora_mask', 'pictograph_box'],
    mirror_shield: ['gibdo_mask', 'magic_beans', 'deku_nut', 'bombs', 'fire_arrows'],
    elegy: ['mirror_shield', 'fire_arrows', 'powder_keg', 'goron_mask'],
    light_arrows: ['song_elegy', 'mirror_shield', 'bombs', 'goron_mask', 'zora_mask', 'deku_mask'],
};
const OOT_REALLY: Readonly<Record<string, readonly string[]>> = {
    rutos_letter: ['silver_scale'],
    ice_blue_fire: ['bottle'],
    ice_block: ['blue_fire'],
    zora_tunic: ['blue_fire'],
    fire_ground_keys: ['bombs', 'goron_tunic'],
    fire_boulder_keys: ['hookshot'],
    fire_high_keys: ['bombs'],
    megaton_hammer: ['hookshot', 'bombs'],
    fire_last_goron: ['megaton_hammer', 'song_time'],
    fire_pillar: ['megaton_hammer'],
    volvagia: ['megaton_hammer', 'boss_key'],
    water_level: ['iron_boots', 'zora_tunic', 'hookshot'],
    water_low_key: ['song_lullaby', 'fairy_bow', 'iron_boots', 'zora_tunic'],
    water_dragon_key: ['hookshot', 'iron_boots'],
    water_middle_keys: ['hookshot', 'song_lullaby', 'bombs'],
    water_high: ['song_lullaby', 'iron_boots'],
    longshot: ['hookshot', 'fairy_bow'],
    water_river_key: ['song_time', 'fairy_bow'],
    water_gate_key: ['song_lullaby', 'longshot', 'fairy_bow'],
    water_boss_key: ['longshot', 'bombs', 'iron_boots', 'zora_tunic'],
    morpha: ['longshot', 'boss_key', 'song_lullaby'],
    magic_meter: ['bombs', 'song_lullaby'],
    dins_fire: ['bombs', 'song_lullaby'],
    basement: ['slingshot', 'deku_stick'],
    dodongo_east: ['gorons_bracelet', 'deku_stick'],
    bomb_bag: ['slingshot', 'gorons_bracelet'],
    jabu_ruto: ['slingshot'],
    jabu_last_switch: ['boomerang'],
    lens_of_truth: ['song_storms', 'song_lullaby'],
    forest_first_keys: ['hookshot', 'song_time'],
    forest_blocks: ['gorons_bracelet'],
    forest_sisters: ['fairy_bow'],
    forest_twist: ['fairy_bow'],
    phantom_ganon: ['fairy_bow', 'boss_key'],
    hover_boots: ['dins_fire', 'lens_of_truth', 'longshot'],
    shadow_scythe_key: ['hover_boots', 'lens_of_truth', 'longshot', 'bombs'],
    shadow_spikes_key: ['gorons_bracelet', 'bombs'],
    shadow_ship_key: ['song_lullaby', 'lens_of_truth'],
    shadow_boss_key: ['dins_fire'],
    shadow_statue: ['fairy_bow'],
    bongo_bongo: ['hover_boots', 'lens_of_truth', 'boss_key'],
    spirit_bridge_key: ['song_requiem', 'slingshot', 'deku_stick'],
    spirit_hand_key: ['song_lullaby', 'hookshot'],
    mirror_shield: ['bombs'],
    spirit_light_key: ['mirror_shield'],
    spirit_boss_key: ['song_lullaby', 'fairy_bow', 'bombs', 'hookshot'],
    spirit_face: ['mirror_shield', 'bombs'],
    twinrova: ['mirror_shield', 'boss_key', 'hookshot'],
    gerudo_card: ['longshot'],
    requiem: ['longshot', 'lens_of_truth'],
    silver_gauntlets: ['song_requiem'],
    fire_arrows: ['fairy_bow'],
    forest_trial: ['fire_arrows', 'light_arrows'],
    water_trial: ['megaton_hammer', 'light_arrows'],
    spirit_trial: ['bombs', 'mirror_shield', 'fire_arrows', 'light_arrows'],
    shadow_trial: ['fire_arrows', 'lens_of_truth', 'megaton_hammer', 'light_arrows'],
    fire_trial: ['longshot', 'hover_boots', 'goron_tunic', 'light_arrows'],
    light_trial: ['golden_gauntlets', 'song_lullaby', 'hookshot', 'light_arrows'],
};

const GAMES: Array<[string, Walkthrough, typeof mmCatalogue, Words, Reasons, Readonly<Record<string, readonly string[]>>]> = [
    ['MM-200: Majora’s Mask', mmWalkthrough, mmCatalogue, MM_WORDS, MM, MM_REALLY],
    ['OOT-189: Ocarina of Time', ootWalkthrough, ootCatalogue, OOT_WORDS, OOT, OOT_REALLY],
];

describe.each(GAMES)('%s, walked from a new game', (_id, walkthrough, catalogue, words, reasons, really) => {
    const steps = stepsIn(walkthrough);

    it('a thing its words name is in its needs, given by it or by a step before, or listed here with why', () =>
        expect(namedOnly(steps, catalogue.items, words, reasons)).toEqual(Object.keys(reasons.named)));

    it('a thing in its needs is given by a step before it, or got on the way, listed here with where', () => {
        expect(neverGiven(steps, reasons)).toEqual([]);
        const needed = new Set(steps.flatMap(s => s.needs ?? []));
        expect(Object.keys(reasons.onTheWay).filter(id => !needed.has(id))).toEqual([]);
    });

    it('what the game’s own code asks for there is in its needs, or a step before it always gives it', () => {
        expect(leftUnsaid(steps, reasons, really)).toEqual([]);
        expect(Object.keys(really).filter(id => !steps.some(s => s.id === id))).toEqual([]);
    });
});

describe('OOT-189, MM-200: the words it looks for', () => {
    it.each([
        ['With bombs from West Clock Town', ['bombs']],
        ['Bomb the cracked wall', ['bombs']],
        ['Buy a Bomb Bag at the Bomb Shop', []],
        ['Pick the Bomb Flower', []],
        ['Set the keg down as a Goron', ['powder_keg', 'goron_mask']],
        ['Show the scrub the Moon’s Tear', ['moons_tear']],
        ['Pour hot spring water on the ice', ['hot_spring_water']],
        ['A Fire Arrow melts it', ['heros_bow']],
    ])('%s', (text, items) => expect(itemsNamed(text, mmCatalogue.items, MM_WORDS)).toEqual(items));
});

describe('MM-201, OOT-190: a need is met with one or more left, not by the place on the item screen', () => {
    const steps = mmCatalogue.walkthrough?.chapters.flatMap(c => c.steps) ?? [];
    const lackingAt = (id: string, state: ReturnType<typeof stateOf>) => {
        const step = steps.find(s => s.id === id);
        expect(step?.needs?.length).toBeGreaterThan(0);
        return (step?.needs ?? []).filter(has => evaluate({ has }, state, createEvaluationContext(mmCatalogue, state)) !== 'met');
    };
    const all: Save = merge(swampDone, ...['bombs', 'goron_mask', 'fire_arrows', 'powder_keg', 'magic_beans', 'deku_nut', 'deku_stick', 'gibdo_mask'].map(item), { mirrorShield: true });

    it.each([
        ['enter_mountains', ['heros_bow', 'bombs']],
        ['snowhead_fire', ['heros_bow', 'bombs']],
        ['eponas_song', ['powder_keg']],
        ['mirror_shield', ['heros_bow', 'magic_beans', 'deku_nut', 'bombs']],
        ['elegy', ['powder_keg']],
        ['woodfall_bow', ['deku_stick']],
    ])('%s: with everything held nothing is missing, and after the Song of Time what it emptied is', (id, emptied) => {
        expect(lackingAt(id, stateOf(all))).toEqual([]);
        expect(lackingAt(id, stateAfterSong(all))).toEqual(emptied.map(inHandId));
    });

    it.each([
        ['Majora’s Mask', mmCatalogue, 'enter_mountains', "Hero's Bow, Arrows in hand, Bomb Bag (any size), Bombs in hand"],
        ['Ocarina of Time', ootCatalogue, 'web_drop', 'Fairy Slingshot, Deku Seeds in hand'],
        ['Ocarina of Time', ootCatalogue, 'spirit_trial', 'Bomb Bag (any size), Bombs in hand'],
    ])('%s: what fires or carries it is a need of its own before it (%#)', (_, catalogue, id, words) => {
        const needs = catalogue.walkthrough?.chapters.flatMap(c => c.steps).find(s => s.id === id)?.needs;
        expect(needs?.map(need => catalogue.items.find(i => i.id === need)?.label).join(', ')).toContain(words);
    });

    it('with none left the bow and the bag still tick, and only the arrows and bombs are missing', () => {
        const after = stateAfterSong(all);
        const ctx = createEvaluationContext(mmCatalogue, after);
        const met = ['heros_bow', 'heros_bow_in_hand', 'bomb_bag', 'bombs_in_hand'].map(has => evaluate({ has }, after, ctx));
        expect(met).toEqual(['met', 'unmet', 'met', 'unmet']);
        const empty = stateOf(swampDone);
        expect(evaluate({ has: 'bomb_bag' }, empty, createEvaluationContext(mmCatalogue, empty))).toBe('unmet');
    });

    it('the Items page draws no slot for having some of it, with everything held', () => {
        const state = stateOf(all);
        expect(state.inventory).toEqual(expect.arrayContaining(['bomb_bag', 'bombs_in_hand', 'heros_bow_in_hand']));
        const ctx = createEvaluationContext(mmCatalogue, state);
        const drawn = mmCatalogue.inventoryLayouts.flatMap(l => (l.kind === 'slotGrid' ? layoutSlotViews(l, state, ctx).map(s => s.id) : []));
        expect(drawn).toEqual(expect.arrayContaining(['heros_bow', 'bombs']));
        expect(drawn.filter(id => id === 'bomb_bag' || id.endsWith(inHandId('')))).toEqual([]);
    });

    it('the Bomb Bag’s own step gives the price of either bag, and nothing of the thief', () => {
        const text = steps.find(s => s.id === 'bomb_bag')?.text ?? '';
        expect(text).toMatch(/50 rupees.*bigger bag.*90/);
        expect(text).not.toMatch(/Sakon|thief|robb|stole/i);
    });

    it('the Bomb Bag’s own step stays done with the bag empty', () => {
        const step = steps.find(s => s.id === 'bomb_bag');
        const after = stateAfterSong(all);
        expect(step?.done && evaluate(step.done, after, createEvaluationContext(mmCatalogue, after))).toBe('met');
    });

    it.each([
        ['Majora’s Mask', mmCatalogue, MM_USED_UP],
        ['Ocarina of Time', ootCatalogue, OOT_USED_UP],
    ])('%s: every step asks for some of what is used up, and the Items page never does', (_, catalogue, usedUp) => {
        const steps = catalogue.walkthrough?.chapters.flatMap(c => c.steps) ?? [];
        const needs = new Set(steps.flatMap(s => s.needs ?? []));
        const asked = Object.keys(usedUp).map(inHandId).filter(id => needs.has(id));
        expect(asked.length).toBeGreaterThan(2);
        const alone = steps.filter(s => s.needs?.some(id => usedUp[id] && !s.needs?.includes(inHandId(id))));
        expect(alone.map(s => s.id)).toEqual([]);
        expect(JSON.stringify([catalogue.itemGuide, catalogue.collectibles])).not.toContain(inHandId(''));
    });
});
