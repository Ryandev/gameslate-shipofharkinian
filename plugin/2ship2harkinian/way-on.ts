import type { CatalogueItem, ReferenceSection } from '@gameslate/sdk';
import { wayOnSection, type WayOnCard } from '../zelda/way-on.js';
import { ENTERED_IKANA_GRAVEYARD, getChapterReveal } from './walkthrough.js';

/*
 * What stands in Link's way in Majora's Mask (MM-144), in the order most players meet it: our own words, checked with
 * `gameslate-plugin overlap`. What each takes is zeldaret/mm's, by the actor named beside it: facts, none of its words.
 */

const MAGIC = { flag: 'magic_power' };
const BOW = { has: 'heros_bow' };

const MOUNTAINS = getChapterReveal('to_the_mountains');
const SEA = getChapterReveal('to_the_sea');
const CANYON = getChapterReveal('to_the_canyon');

const CARDS: readonly WayOnCard[] = [
    {
        /* z_player.c: five hops on water. A cursed Link is a Deku Scrub before he has the mask (MM-214) */
        id: 'gate_flowers',
        title: 'Big flowers and lily pads',
        summary: 'Both are a way on for a Deku Scrub: burrow into the flower, shoot out and glide, or hop over the water from pad to pad.',
        notes: ['You get five hops on water before you sink.'],
        opens: 'all',
        needs: ['deku_mask'],
        orWhile: { flag: 'form_deku' },
    },
    {
        id: 'gate_locked_doors',
        title: 'Locked doors',
        summary: 'Each takes one Small Key from the same temple, and uses it up.',
        notes: ['The big door to a temple’s boss has a key of its own.'],
        needsText: 'A Small Key',
        opens: 'words',
    },
    {
        /* Bg_Spdweb: a burning stick or a fire arrow */
        id: 'gate_webs',
        title: 'Webs',
        summary: 'Burn one: bring a flame over from a torch, or shoot fire at it.',
        notes: ['Jumping on one that covers a hole only bounces you.'],
        needsText: 'Either of these',
        opens: 'anyOf',
        these: [
            { item: 'deku_stick' },
            { item: 'fire_arrows', also: [BOW, MAGIC] },
        ],
    },
    {
        /* Obj_Bombiwa, Obj_Snowball and the bomb walls, which take a blast alone: so no Goron's punch here */
        id: 'gate_boulders',
        title: 'Boulders, cracked walls and big snowballs',
        summary: 'Set off a blast right beside one.',
        notes: ['A big snowball also breaks under a heavy punch, or when fire hits it.'],
        needsText: 'Any one of these',
        opens: 'anyOf',
        these: [
            { item: 'bombs' },
            { item: 'bombchu' },
            { item: 'blast_mask' },
        ],
    },
    {
        /* Obj_Hugebombiwa: the keg's damage bit alone */
        id: 'gate_huge_boulders',
        title: 'Boulders no blast seems to hurt',
        summary: 'You need a much bigger blast. Set it down close by, and stand well back.',
        notes: ['Only one of your other forms can carry what does it.'],
        opens: 'all',
        needs: ['powder_keg', 'goron_mask'],
    },
    {
        /* z_horse.c: the song brings the horse in Termina Field and on the roads off it */
        id: 'gate_fences',
        title: 'Fences across the road',
        summary: 'Get on a horse and ride straight at them: it jumps.',
        opens: 'all',
        needs: ['ocarina_of_time', 'song_epona'],
    },
    {
        /* Obj_Ice_Poly: a fire arrow, or hot water */
        id: 'gate_ice',
        title: 'Ice in the way',
        summary: 'Melt it: shoot fire at it, or pour hot water over it.',
        notes: ['An eye you need to shoot can be iced over too.'],
        needsText: 'Either of these',
        opens: 'anyOf',
        these: [
            { item: 'fire_arrows', also: [BOW, MAGIC] },
            { item: 'hot_spring_water' },
        ],
    },
    {
        /* Obj_Visiblock: the steps bear Link whether he sees them or not */
        id: 'gate_unseen_steps',
        title: 'Gaps with steps you can’t see',
        summary: 'There is a way over, but it’s hidden from you.',
        notes: ['The first time, an owl drops a feather on each step.', 'One find shows you such things from then on, while your magic lasts.'],
        needsText: 'The first time, only the feathers',
        opens: 'all',
        needs: ['lens_of_truth'],
        revealWhen: MOUNTAINS,
    },
    {
        id: 'gate_wide_gaps',
        title: 'Gaps too wide to jump',
        summary: 'One of your forms can curl up and roll. At full speed it flies over.',
        notes: ['Rolling that fast uses magic, so have some left.'],
        needsText: 'That form, and magic',
        opens: 'ways',
        ways: [{ item: 'goron_mask', says: 'Hold the roll until the spikes come out.', also: [MAGIC] }],
        revealWhen: MOUNTAINS,
    },
    {
        id: 'gate_deep_water',
        title: 'Something far down in the water',
        summary: 'You can’t swim down to it as you are. One of your forms can, and walks on the bottom.',
        opens: 'all',
        needs: ['zora_mask'],
        revealWhen: SEA,
    },
    {
        id: 'gate_hook',
        title: 'Wooden posts and stumps out of reach',
        summary: 'Aim at the wood and be pulled over to it.',
        notes: ['This works only as yourself, in no other form.'],
        opens: 'all',
        needs: ['hookshot'],
    },
    {
        /* En_Arrow makes the floe on any water, Bg_Icefloe melts it on a timer */
        id: 'gate_open_water',
        title: 'Water with nothing to stand on',
        summary: 'Freeze it, and step from one piece of ice to the next.',
        notes: ['The ice doesn’t last, so keep moving.'],
        needsText: 'Something that freezes it from afar',
        opens: 'ways',
        ways: [{ item: 'ice_arrows', says: 'Shoot the water, with magic to spare.', also: [BOW, MAGIC] }],
        revealWhen: SEA,
    },
    {
        /* En_Torch2: every statue but the Deku's presses switches. z_message.c refuses the song outside Ikana, so the card is
         * Ikana's switches alone */
        id: 'gate_floor_switches',
        title: 'Ikana’s floor switches',
        summary: 'One stays down only while something stands on it, so leave something there in your place.',
        notes: [
            'A song makes a statue of the form you’re in, one for each form. The Deku Scrub’s is too light.',
            'Where there’s a crate about, that can hold one too.',
        ],
        opens: 'all',
        needs: ['ocarina_of_time', 'song_elegy'],
        /* its title names the place, where the chapter's doesn't */
        revealWhen: ENTERED_IKANA_GRAVEYARD,
    },
    {
        /* Obj_Lightblock: a light arrow at once, or a beam held on it; keys.ts and fairies.ts tell of ones with no beam */
        id: 'gate_sun_blocks',
        title: 'Blocks with a sun on them',
        summary: 'Light makes one vanish. Turn a beam onto it and hold it there, or shoot light at it.',
        needsText: 'A beam to turn, or light to shoot',
        opens: 'ways',
        ways: [
            { item: 'mirror_shield', says: 'Only where a beam of light comes in.', onlySome: true },
            { item: 'light_arrows', says: 'One is enough, with magic to spare.', also: [BOW, MAGIC] },
        ],
        revealWhen: CANYON,
    },
];

export const mmWayOn = (items: readonly CatalogueItem[]): ReferenceSection => wayOnSection({ items, cards: CARDS });
