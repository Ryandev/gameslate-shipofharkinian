import type { ReferenceEntry, ReferenceSection } from '@gameslate/sdk';
import { PAUSE_SCREEN_ORDER } from './items.js';
import { SKULLTULA_REWARDS } from './missions.js';
import { GREAT_FAIRY_MET, TIME_SKIPPED } from './reveals.js';

/*
 * The guide's Reference: what each item does and where it is, and the secrets worth finding.
 * Our own words, cut from the git-ignored private/oot/master.md and checked with
 * `gameslate-plugin overlap`. Where an item comes from is SoH's own location table
 * (location_list.cpp, the vanilla item of each check); a chest's pin is `chest_<flag>` on the
 * map of the scene that table names (the Spirit Temple's hand chests are Desert Colossus's).
 */
type Where = { pinId: string; locationId: string };

/* the save shows only the newest of an upgraded item, so owning the upgrade means you have this */
const orUpgrade = (id: string, ...upgrades: string[]): Partial<ReferenceEntry> => ({
    done: { any: [id, ...upgrades].map(has => ({ has })) },
});
export const at = (locationId: string, pinId: string): Where => ({ locationId, pinId });
const chest = (flag: number, locationId: string): Where => at(locationId, `chest_${flag}`);

export function item(
    id: string,
    title: string,
    summary: string,
    where: string,
    extra: Partial<ReferenceEntry> = {},
): ReferenceEntry {
    return { id, title, item: id, summary, where, uses: usesOf(summary), ...extra };
}

/* a detail lists what an item is for one use a line: the summary's sentences, without the stops */
export function usesOf(summary: string): string[] {
    return summary.split(/(?<=\.)\s+/).map(s => s.replace(/\.$/, ''));
}

const weapons: ReferenceEntry[] = [
    item('deku_stick', 'Deku Stick', 'A club that snaps after a few hits, and a torch: light it at a flame to burn webs or carry fire to an unlit torch.', 'Withered Deku Babas drop them; the Kokiri shop sells them.'),
    item('deku_nut', 'Deku Nut', 'Thrown, it bursts in a flash that stuns most enemies around you.', 'From Deku Babas and grass, or the Kokiri shop.'),
    item('slingshot', 'Fairy Slingshot', 'Child only. Fires seeds at eye switches, hanging targets and far-off enemies.', 'A chest inside the Deku Tree, on the second level.', chest(1, 'deku_tree')),
    item('boomerang', 'Boomerang', 'Child only. Stuns enemies, cuts tentacles and fetches items out of reach.', 'A chest inside Jabu-Jabu’s Belly, once Ruto is with you.', chest(1, 'jabu_jabu')),
    item('bombs', 'Bombs', 'Breaks cracked walls, boulders and blocked doorways; lights distant torches too.', 'The Bomb Bag is a chest in Dodongo’s Cavern.', { ...chest(4, 'dodongos_cavern'), notes: ['Bigger bags: the rolling Goron in Goron City (child) and Bombchu Bowling.'] }),
    item('bombchu', 'Bombchu', 'A bomb that runs along floors and up walls before it blows: for targets you can’t walk to.', 'Bombchu Bowling and the shop in the market’s back alley.'),
    item('fairy_bow', 'Fairy Bow', 'Adult only. Arrows for eye switches, distant enemies and, once found, magic arrows.', 'A chest in the Forest Temple.', { ...chest(12, 'forest_temple'), notes: ['Bigger quivers: the Kakariko shooting gallery and horseback archery at Gerudo’s Fortress.'] }),
    item('fire_arrows', 'Fire Arrows', 'Arrows that set things alight: far torches, webs, red ice.', 'Lake Hylia, once the lake is full again: stand above the Water Temple entrance and shoot the rising sun.', at('lake_hylia', 'ex_3')),
    item('ice_arrows', 'Ice Arrows', 'Arrows that freeze enemies in place.', 'At the end of the Gerudo Training Ground’s maze.', chest(12, 'gerudo_training_ground')),
    item('light_arrows', 'Light Arrows', 'The one weapon that hurts Ganondorf.', 'Zelda gives them to you in the Temple of Time once all six Sages are awake.', at('temple_of_time_exterior', 'ex_2')),
    item('megaton_hammer', 'Megaton Hammer', 'Adult only. Flattens rusty switches, cracked floors and stone pillars.', 'A chest in the Fire Temple.', chest(5, 'fire_temple')),
];

const tools: ReferenceEntry[] = [
    item('ocarina_fairy', 'Fairy Ocarina', 'Plays the songs you learn.', 'Saria gives it to you as you leave Kokiri Forest.', orUpgrade('ocarina_fairy', 'ocarina_time')),
    item('ocarina_time', 'Ocarina of Time', 'The royal ocarina: with it, the Song of Time opens the Door of Time.', 'Zelda throws it into the moat outside the castle town as she flees; dive for it.', at('hyrule_field', 'ex_8')),
    item('hookshot', 'Hookshot', 'Adult only. Pulls you to wood and hook targets, and grabs far items.', 'Dampé’s grave in the Kakariko graveyard: race his ghost to the end of the tunnel.', { ...chest(0, 'windmill_dampes_grave'), ...orUpgrade('hookshot', 'longshot') }),
    item('longshot', 'Longshot', 'The Hookshot with twice the reach.', 'In the Water Temple, after you beat your own shadow.', chest(7, 'water_temple')),
    item('lens_of_truth', 'Lens of Truth', 'Shows hidden walls, holes and invisible enemies while magic lasts.', 'Bottom of the Well, under Kakariko (child).', chest(3, 'bottom_of_the_well')),
    item('bottle', 'Bottle', 'Holds fairies, potions, fish, bugs, Blue Fire and more.', 'Four in all: Ruto’s letter, Anju in Kakariko (find her loose Cuccos as a child), Talon’s Cucco game at Lon Lon Ranch, and ten Big Poes sold at the market guard house.'),
    item('magic_beans', 'Magic Beans', 'Plant one in soft soil as a child; as an adult it grows into a floating platform.', 'A man on Zora’s River sells them; the price climbs with each.', at('zoras_river', 'act_r0_57')),
];

const equipment: ReferenceEntry[] = [
    item('kokiri_sword', 'Kokiri Sword', 'Your first blade.', 'A chest in Kokiri Forest, past the training hill’s crawlspace.', chest(0, 'kokiri_forest')),
    item('master_sword', 'Master Sword', 'The blade of evil’s bane. Pulling it, or putting it back, moves you across seven years.', 'The pedestal behind the Door of Time.', at('temple_of_time_exterior', 'ex_2')),
    item('deku_shield', 'Deku Shield', 'Wooden: blocks attacks and bounces nuts, but fire burns it up.', 'The Kokiri shop, 40 rupees.', at('kokiri_forest', 'ex_5')),
    item('hylian_shield', 'Hylian Shield', 'Metal and fireproof. Too big to use as a child except by crouching behind it.', 'A grave in Kakariko’s graveyard you can pull back, or the market bazaar.'),
    item('mirror_shield', 'Mirror Shield', 'Reflects light beams onto sun switches and returns some magic attacks.', 'The Spirit Temple, on one of the great statue’s hands.', chest(9, 'desert_colossus')),
    item('goron_tunic', 'Goron Tunic', 'Keeps you from burning up in great heat.', 'Stop the rolling Goron in Goron City as an adult (a bomb does it), or the Goron shop.'),
    item('zora_tunic', 'Zora Tunic', 'Lets you breathe underwater.', 'King Zora, once you thaw him with Blue Fire from the Ice Cavern.', at('zoras_domain', 'act_r0_1')),
    item('iron_boots', 'Iron Boots', 'Sink to the bottom and walk there; nothing pushes you around.', 'At the end of the Ice Cavern.', chest(2, 'ice_cavern')),
    item('hover_boots', 'Hover Boots', 'Run on air for a moment: across gaps, over sand and water.', 'The Shadow Temple, after Dead Hand.', chest(7, 'shadow_temple')),
    item('gorons_bracelet', 'Goron’s Bracelet', 'Lift Bomb Flowers.', 'Darunia in Goron City, for Saria’s Song.', { ...at('goron_city', 'act_r1_2'), ...orUpgrade('gorons_bracelet', 'silver_gauntlets', 'golden_gauntlets') }),
    item('silver_gauntlets', 'Silver Gauntlets', 'Lift and shift heavy silver rocks and blocks.', 'The child’s route through the Spirit Temple, on one of the great statue’s hands.', { ...chest(11, 'desert_colossus'), ...orUpgrade('silver_gauntlets', 'golden_gauntlets') }),
    item('golden_gauntlets', 'Golden Gauntlets', 'Lift the largest black pillars.', 'The Shadow trial inside Ganon’s Castle.', chest(5, 'inside_ganons_castle')),
    item('silver_scale', 'Silver Scale', 'Dive twice as deep.', 'The diving game by King Zora’s waterfall (child).', { ...at('zoras_domain', 'act_r0_8'), ...orUpgrade('silver_scale', 'golden_scale') }),
    item('golden_scale', 'Golden Scale', 'Dive deeper still.', 'As an adult, land a fish of 13 pounds or more at the Lake Hylia fishing pond, heavier than your record. A light 13 can just miss; 14 always wins.', at('lake_hylia', 'ex_6')),
];

/* our own words, checked with `gameslate-plugin overlap` against private/oot/sources (2026-12-16) */
const SKULLTULA_NEEDS =
    'Bombs for the walls, bugs from a bottle to draw them out of the soil, and the Boomerang or Hookshot for a token out of reach.';
const FROGS_SUMMARY = 'An audience for your ocarina songs.';
const FROGS_WHERE = 'The log in Zora’s River where the frogs sit.';
const FROGS_REWARD = 'Rupees for each song, and a Piece of Heart for some.';

const secrets: ReferenceEntry[] = [
    {
        id: 'great_fairy_magic',
        title: 'Great Fairy of Power',
        reward: 'Magic, and a stronger spin attack.',
        where: 'Death Mountain’s peak: bomb the wall up there and play Zelda’s Lullaby on the crest inside.',
        done: { flag: 'magic_acquired' },
        needs: ['bombs', 'song_lullaby'],
    },
    {
        id: 'great_fairy_double_magic',
        title: 'Great Fairy of the crater',
        /* only an adult can swing the Hammer */
        revealWhen: TIME_SKIPPED,
        reward: 'A magic meter twice as long.',
        where: 'Death Mountain Crater, by the way in from Goron City: smash the boulders with the Hammer and play Zelda’s Lullaby inside.',
        done: { flag: 'double_magic' },
        needs: ['megaton_hammer', 'song_lullaby'],
    },
    {
        id: 'great_fairy_defense',
        title: 'The last Great Fairy',
        /* where the castle was, and with gauntlets from inside it */
        revealWhen: TIME_SKIPPED,
        reward: 'Your hearts take half the damage from then on.',
        where: 'Outside Ganon’s Castle, left of the bridge: lift the stone pillar and play Zelda’s Lullaby in the fountain.',
        done: { flag: 'double_defense' },
        needs: ['golden_gauntlets', 'song_lullaby'],
    },
    {
        id: 'great_fairy_dins',
        title: 'Din’s Fire',
        item: 'dins_fire',
        revealWhen: GREAT_FAIRY_MET,
        summary: 'A spell: a ring of fire around you.',
        where: 'Behind a boulder on the road to Hyrule Castle: bomb it, crawl in, play Zelda’s Lullaby.',
        ...at('hyrule_castle', 'ex_3'),
        done: { has: 'dins_fire' },
        needs: ['bombs', 'song_lullaby'],
    },
    {
        id: 'great_fairy_farores',
        title: 'Farore’s Wind',
        item: 'farores_wind',
        revealWhen: GREAT_FAIRY_MET,
        summary: 'A spell: set a warp point in a dungeon and return to it.',
        where: 'Zora’s Fountain: a bombable boulder hides the way in; play Zelda’s Lullaby inside.',
        ...at('zoras_fountain', 'ex_5'),
        done: { has: 'farores_wind' },
        needs: ['bombs', 'song_lullaby'],
    },
    {
        id: 'great_fairy_nayrus',
        title: 'Nayru’s Love',
        item: 'nayrus_love',
        revealWhen: GREAT_FAIRY_MET,
        summary: 'A spell: a crystal shield that blocks all damage for a while.',
        where: 'Desert Colossus: bomb the cracked rock wall and play Zelda’s Lullaby.',
        ...at('desert_colossus', 'ex_5'),
        done: { has: 'nayrus_love' },
        needs: ['bombs', 'song_lullaby'],
    },
    {
        id: 'gold_skulltulas',
        title: 'Gold Skulltulas',
        /* the quest screen's token, as the Gold Skulltulas counter draws it (QUEST-08) */
        icon: 'gold_skulltula',
        summary: '100 hidden spiders; their tokens buy rewards in Kakariko.',
        where: 'Many come out only at night; others are behind bombable walls or soft soil.',
        needsText: SKULLTULA_NEEDS,
        reward: SKULLTULA_REWARDS.map(r => ({ count: r.tokens, text: r.reward })),
        done: { counter: 'skulltulas', gte: 100 },
    },
    {
        id: 'hearts',
        title: 'Pieces of Heart',
        icon: 'heart_piece',
        summary: 'Four make a new heart: 36 are hidden around Hyrule.',
        where: 'Minigames, grottos, high ledges and people’s favours.',
        notes: ['Every boss also leaves a Heart Container.'],
        done: { counter: 'heartContainers', gte: 20 },
    },
    {
        id: 'biggoron',
        title: 'Biggoron’s Sword',
        item: 'biggoron_sword',
        /* an adult's trade */
        revealWhen: TIME_SKIPPED,
        summary: 'The strongest two-handed blade, at the end of a long trade chain.',
        where: 'Start as an adult with the Pocket Egg from Anju in Kakariko.',
        ...at('kakariko_village', 'act_r0_31'),
        notes: ['The Missions tab tracks each trade.'],
        done: { has: 'biggoron_sword' },
    },
    {
        id: 'scarecrow',
        title: 'Scarecrow’s Song',
        /* its where says Link grows up */
        revealWhen: TIME_SKIPPED,
        summary: 'Your own tune, which calls a scarecrow to hookshot to.',
        where: 'Teach the scarecrows at Lake Hylia a tune as a child, then play it back to them as an adult.',
    },
    {
        id: 'frogs',
        title: 'The frogs of Zora’s River',
        summary: FROGS_SUMMARY,
        where: FROGS_WHERE,
        reward: FROGS_REWARD,
        notes: ['Each new song you learn is worth another visit.'],
    },
];

/* the game's own two screens and their order; what a screen doesn't show (bottles, the Stone of
 * Agony's quest slot) comes after, as written */
function inPauseOrder(entries: ReferenceEntry[], order: readonly string[]): ReferenceEntry[] {
    const placeOf = (e: ReferenceEntry) => {
        const i = order.indexOf(e.item ?? '');
        return i < 0 ? order.length : i;
    };
    return [...entries].sort((a, b) => placeOf(a) - placeOf(b));
}

/** Each item's entry, shown when its inventory slot is tapped (the catalogue's itemGuide). */
export const ITEM_GUIDE: ReferenceEntry[] = [
    ...inPauseOrder([...weapons, ...tools], PAUSE_SCREEN_ORDER.items),
    ...inPauseOrder(equipment, PAUSE_SCREEN_ORDER.equipment),
];

/* items live on their inventory slots (ITEM_GUIDE); Ref keeps what the inventory can't show */
export const GUIDE_REFERENCE: ReferenceSection[] = [
    {
        id: 'secrets',
        title: 'Secrets',
        intro: 'Optional, but worth the detour. Tap one to see where it is.',
        entries: secrets,
    },
];
