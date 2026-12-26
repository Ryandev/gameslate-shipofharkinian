/* Hand-written Majora's Mask reference data (names, places, timings), shared by the catalogue and the schedule. */

import type { Condition, ReferenceEntry } from '@gameslate/sdk';

export type MmNote = 'A' | 'up' | 'down' | 'left' | 'right';

export interface MmOcarinaSongMeta {
    id: string;
    name: string;
    notes: MmNote[];
    effect: string;
    category: 'utility' | 'story';
    /** Secret time songs unlocked automatically once `song_time` is learned */
    unlockedBy?: string;
}

export const MM_OCARINA_SONGS: MmOcarinaSongMeta[] = [
    {
        id: 'song_time',
        name: 'Song of Time',
        notes: ['right', 'A', 'down', 'right', 'A', 'down'],
        effect: 'Saves progress and rewinds to Dawn of the First Day.',
        category: 'utility',
    },
    {
        id: 'song_inverted_time',
        name: 'Inverted Song of Time',
        notes: ['down', 'A', 'right', 'down', 'A', 'right'],
        effect: "Slows Termina's clock to 1/3 speed (play right after Dawn of Day 1!).",
        category: 'utility',
        unlockedBy: 'song_time',
    },
    {
        id: 'song_double_time',
        name: 'Song of Double Time',
        notes: ['right', 'right', 'A', 'A', 'down', 'down'],
        effect: 'Skips ahead to the next dawn or dusk.',
        category: 'utility',
        unlockedBy: 'song_time',
    },
    {
        id: 'song_healing',
        name: 'Song of Healing',
        notes: ['left', 'right', 'down', 'left', 'right', 'down'],
        effect: 'Heals troubled spirits and seals sorrow into masks.',
        category: 'utility',
    },
    {
        id: 'song_soaring',
        name: 'Song of Soaring',
        notes: ['down', 'left', 'up', 'down', 'left', 'up'],
        effect: 'Warps instantly to any activated Owl Statue (or dungeon entrance).',
        category: 'utility',
    },
    {
        id: 'song_epona',
        name: "Epona's Song",
        notes: ['up', 'left', 'right', 'up', 'left', 'right'],
        effect: 'Summons Epona outdoors and yields fresh milk from cows.',
        category: 'utility',
    },
    {
        id: 'song_storms',
        name: 'Song of Storms',
        notes: ['A', 'down', 'up', 'A', 'down', 'up'],
        effect: "Summons cleansing rain, waters Magic Beans, and breaks Sharp's curse.",
        category: 'utility',
    },
    {
        id: 'song_sonata',
        name: 'Sonata of Awakening',
        notes: ['up', 'left', 'up', 'left', 'A', 'right', 'A'],
        effect: 'Raises Woodfall Temple and wakes sleeping figures (including Captain Keeta).',
        category: 'story',
    },
    {
        id: 'song_goron_lullaby',
        name: 'Goron Lullaby',
        notes: ['A', 'right', 'left', 'A', 'right', 'left', 'right', 'A'],
        effect: "Calms the Goron Baby and lulls Biggoron off Snowhead's blizzard path.",
        category: 'story',
    },
    {
        id: 'song_bossa_nova',
        name: 'New Wave Bossa Nova',
        notes: ['left', 'up', 'left', 'right', 'down', 'left', 'right'],
        effect: "Restores Lulu's voice at Zora Cape and summons the Giant Turtle.",
        category: 'story',
    },
    {
        id: 'song_elegy',
        name: 'Elegy of Emptiness',
        notes: ['right', 'left', 'right', 'down', 'right', 'up', 'left'],
        effect: 'Leaves up to four statues (Human, Deku, Goron, Zora) on Stone Tower switches.',
        category: 'story',
    },
    {
        id: 'song_oath',
        name: 'Oath to Order',
        notes: ['right', 'down', 'A', 'down', 'right', 'up'],
        effect: 'Calls the Four Giants atop the Clock Tower on the Final Night.',
        category: 'story',
    },
];

export interface MmQuickRefCard {
    id: string;
    title: string;
    badge: string;
    rows?: Array<{ label: string; detail: string }>;
    /** the rows' own title, under the card's */
    rowsTitle?: string;
    /** when the rows are safe to show (the core's spoiler levels) */
    revealWhen?: Condition;
    /** what reaching a count gives, drawn one tier a line before the rows (design rule 10) */
    tiers?: { title: string; where: string; reward: Array<{ count: number; text: string }> };
    /** entries of their own, after the tiers: a thing with a picture (a form's mask) or with
     * Where and Needs lines of its own (design rules 1 and 10) */
    entries?: ReferenceEntry[];
}

export const MM_QUICK_REFERENCE_CARDS: MmQuickRefCard[] = [
    {
        id: 'cycle_persistence',
        /* always drawn: the Song of Time is gated until learned, so the heading names the cycle */
        title: 'The Three-Day Cycle',
        badge: 'Kept vs Reset',
        rowsTitle: 'What the Song of Time keeps',
        /* what a reset keeps is learned with the song that resets: the song's own Ref gate */
        revealWhen: { has: 'song_time' },
        rows: [
            {
                label: 'Kept Forever',
                detail: "All Masks, Ocarina Songs, Boss Remains, Major Gear (Bow, Hookshot, Lens, Mirror Shield, Gilded & Great Fairy's Sword), Empty Bottles, Heart Pieces, Quiver/Bomb Bag/Wallet tiers, Owl Warps & Banked Rupees.",
            },
            {
                label: 'Resets to Day 1',
                detail: 'Pocket Rupees (deposit at West Clock Town Bank first!), Arrows/Bombs/Sticks/Nuts/Beans/Kegs, Bottle contents, Stray Fairies, Dungeon Keys, Razor Sword & Title Deeds/Letters.',
            },
        ],
    },
    {
        id: 'transformation_forms',
        title: 'Transformation Forms',
        badge: 'Abilities',
        /* each form drawn with its mask, as Items draws it */
        entries: [
            {
                id: 'form_deku',
                title: 'Deku Link',
                item: 'deku_mask',
                summary: 'Deku Flower launch, water-skipping (up to 5 hops), Magic Bubble shot & Deku Pipes.',
            },
            {
                id: 'form_goron',
                title: 'Goron Link',
                item: 'goron_mask',
                summary: 'Curl + hold A for spiked high-speed roll (uses Magic), Goron Pound switches, Lava walk & Powder Kegs.',
            },
            {
                id: 'form_zora',
                title: 'Zora Link',
                item: 'zora_mask',
                summary: 'Fast dolphin swim + R-button electric barrier, sink & walk underwater, Double Fin Boomerangs.',
            },
            {
                id: 'form_fierce_deity',
                title: 'Fierce Deity',
                item: 'fierce_deity_mask',
                summary: 'Boss rooms only — Z-target + B fires ranged Sword Beams using Magic.',
            },
        ],
    },
    {
        id: 'bank_and_smithy',
        title: 'Clock Town Bank & Sword Smithy',
        badge: 'Upgrades',
        tiers: {
            title: 'Bank Milestones (Rupees deposited)',
            where: 'The bank in West Clock Town',
            reward: [
                { count: 200, text: "Adult's Wallet (200 max)" },
                { count: 5000, text: 'Piece of Heart' },
            ],
        },
        entries: [
            {
                id: 'smithy_gilded_sword',
                title: 'Permanent Gilded Sword',
                item: 'gilded_sword',
                summary: 'The longest and strongest of the three blades. It is yours for good: it neither wears out nor goes when the days begin again.',
                where: 'Mountain Smithy, once its hearth is thawed',
                locationId: 'mountain_smithy',
                pinId: 'act_r0_2',
                needsText:
                    'The Razor Sword, forged there on Day 1 (100 Rupees), and Gold Dust from the Goron Racetrack',
                notes: ['Have it forged before Night 2 ends.'],
            },
        ],
    },
];
