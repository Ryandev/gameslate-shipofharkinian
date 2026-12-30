import type { Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { CARRIED_GUIDE, DUNGEON_FINDS } from './carried.js';
import { OOT_ANY_FOE_MET } from '../foe-list.js';
import { GUIDE_REFERENCE, ITEM_GUIDE, usesOf } from './guide-reference.js';
import { asPlainQuest } from './master-quest.js';
import { QUEST_STATUS } from './quest-status.js';
import { MANUAL } from './manual.js';
import { OOT_ON_SCREEN } from './on-screen.js';
import { STORY_SECTION_ID } from '../../zelda/manual.js';
import { TIME_SKIPPED } from './reveals.js';
import { WAY_ON } from './way-on.js';
import { anyFound, anyNamed, foundOnes, type ManualPage } from '../../zelda/manual-pages.js';
import { placesAsMade } from '../../zelda/moved.js';
import { onScreenPage } from '../../zelda/on-screen-page.js';

/** What each inventory slot opens. */
export const ITEM_SHEETS: ReferenceEntry[] = asPlainQuest([...ITEM_GUIDE, ...CARRIED_GUIDE]);

/* Ocarina buttons as glyph names the generic sequence renderer understands. */
const SONGS: Array<{
    id: string;
    title: string;
    notes: string[];
    effect: string;
    where: string;
    warp?: boolean;
}> =
    [
        {
            id: 'song_lullaby',
            title: "Zelda's Lullaby",
            notes: ['left', 'up', 'right', 'left', 'up', 'right'],
            effect: "Activates Triforce floor crests, opens Zora's Waterfall, and summons Great Fairies.",
            where: 'Impa, in Hyrule Castle’s courtyard, once you’ve met Zelda (child).',
        },
        {
            id: 'song_epona',
            title: "Epona's Song",
            notes: ['up', 'left', 'right', 'up', 'left', 'right'],
            effect: 'Calls Epona across Hyrule Field and yields fresh milk from cows.',
            where: 'Malon, in Lon Lon Ranch’s corral during the day (child).',
        },
        {
            id: 'song_saria',
            title: "Saria's Song",
            notes: ['down', 'right', 'left', 'down', 'right', 'left'],
            effect: 'Speaks with Saria telepathically and cheers up Darunia in Goron City.',
            where: 'Saria, in the Sacred Forest Meadow (child).',
        },
        {
            id: 'song_sun',
            title: "Sun's Song",
            notes: ['right', 'down', 'up', 'right', 'down', 'up'],
            effect: 'Toggles Hyrule between Day and Night and freezes nearby ReDeads/Gibdos.',
            where: 'The Royal Family’s Tomb under Kakariko’s graveyard (child).',
        },
        {
            id: 'song_time',
            title: 'Song of Time',
            notes: ['right', 'a', 'down', 'right', 'a', 'down'],
            effect: 'Opens the Door of Time. Moves blue Time Blocks.',
            where: 'Zelda leaves it with her ocarina in Castle Town’s moat, once you hold the three Spiritual Stones.',
        },
        {
            id: 'song_storms',
            title: 'Song of Storms',
            notes: ['a', 'down', 'up', 'a', 'down', 'up'],
            effect: 'Summons rain, drains the Kakariko Windmill well, and reveals grotto holes.',
            where: 'The man in Kakariko’s windmill (adult).',
        },
        {
            id: 'song_minuet',
            title: 'Minuet of Forest',
            notes: ['a', 'up', 'left', 'right', 'left', 'right'],
            effect: 'Takes you to the Sacred Forest Meadow, by the Forest Temple.',
            where: 'Sheik, in the Sacred Forest Meadow (adult).',
            warp: true,
        },
        {
            id: 'song_bolero',
            title: 'Bolero of Fire',
            notes: ['down', 'a', 'down', 'a', 'right', 'down', 'right', 'down'],
            effect: 'Warps to the Death Mountain Crater pedestal outside the Fire Temple.',
            where: 'Sheik, at the entrance to Death Mountain Crater (adult).',
            warp: true,
        },
        {
            id: 'song_serenade',
            title: 'Serenade of Water',
            notes: ['a', 'down', 'right', 'right', 'left'],
            effect: 'Warps to Lake Hylia above the Water Temple.',
            where: 'Sheik, at the end of the Ice Cavern (adult).',
            warp: true,
        },
        {
            id: 'song_requiem',
            title: 'Requiem of Spirit',
            notes: ['a', 'down', 'a', 'right', 'down', 'a'],
            effect: 'Warps to the Desert Colossus outside the Spirit Temple.',
            where: 'Sheik, as you first reach the Desert Colossus.',
            warp: true,
        },
        {
            id: 'song_nocturne',
            title: 'Nocturne of Shadow',
            notes: ['left', 'right', 'right', 'a', 'left', 'right', 'down'],
            effect: 'Warps to the Kakariko Graveyard ledge outside the Shadow Temple.',
            where: 'Sheik, in Kakariko Village, once the Forest, Fire and Water Temples are done (adult).',
            warp: true,
        },
        {
            id: 'song_prelude',
            title: 'Prelude of Light',
            notes: ['up', 'right', 'up', 'right', 'left', 'up'],
            effect: 'Warps directly to the Temple of Time.',
            where: 'Sheik, in the Temple of Time, once you hold the Forest Medallion (adult).',
            warp: true,
        },
    ];

/* a song's slot stays blank until it's learned; "All" previews the rest */
const songEntry = (s: (typeof SONGS)[number]): ReferenceEntry => ({
    id: s.id,
    title: s.title,
    item: s.id,
    sequence: s.notes,
    where: s.where,
    uses: usesOf(s.effect),
    revealWhen: { has: s.id },
});

/** What the inventory's slots open, in the same words, each once it's found (OOT-141). */
const FOUND: ReferenceSection = {
    id: 'found_items',
    title: 'Items you’ve found',
    intro: 'What each thing you have is for.',
    /* a count would say how many are still to find */
    badge: '',
    entries: foundOnes(ITEM_SHEETS),
};

/* a page of Ref each (manual-pages.ts says which) */
const pages: ReferenceSection[] = [
    {
        id: 'songs',
        title: 'Ocarina Songs',
        intro: 'Songs for the ocarina. The last six warp: each takes you to a place of its own.',
        entries: [...SONGS.filter(s => !s.warp), ...SONGS.filter(s => s.warp)].map(songEntry),
    },
    QUEST_STATUS,
    DUNGEON_FINDS,
    ...GUIDE_REFERENCE,
    {
        id: 'ages',
        title: 'Who Can Use What',
        intro: 'What Link can use as a child and as an adult, and how to go from one to the other.',
        entries: [
            {
                id: 'age_rules',
                title: 'What each age can use',
                revealWhen: TIME_SKIPPED,
                rows: [
                    {
                        label: 'Child Only',
                        detail: 'Kokiri Sword, Deku Shield, Fairy Slingshot, Boomerang, Deku Sticks and the Happy Mask Shop masks.',
                    },
                    {
                        label: 'Adult Only',
                        detail: "Master Sword & Biggoron's Sword, Fairy Bow, Hookshot/Longshot, Megaton Hammer, Iron & Hover Boots, Goron & Zora Tunics, Mirror Shield, Silver & Golden Gauntlets.",
                    },
                    {
                        label: 'Both Ages',
                        detail: "Hylian Shield, Bombs & Bombchus, Deku Nuts, Lens of Truth, Din's Fire / Farore's Wind / Nayru's Love, Bottles, scales and the Ocarina.",
                    },
                ],
            },
            {
                id: 'switching',
                title: 'Travelling through time',
                revealWhen: TIME_SKIPPED,
                rows: [
                    {
                        label: 'Child → Adult',
                        detail: 'Behind the Door of Time, pull the sword from its stone.',
                    },
                    {
                        label: 'Adult → Child',
                        detail: 'Set the sword back into its stone. Kept items carry over; age-locked ones just grey out.',
                    },
                    {
                        label: 'Quick Return',
                        detail: 'Prelude of Light warps you straight to the Temple of Time.',
                    },
                ],
            },
        ],
    },
];

/* The manual's sections after the game's own pages: backstory, story, people, how to play. Nothing in a file moves
 * the people, so what they say of where one lives stays. */
export const reference: ReferenceSection[] = [
    ...pages.map(s => ({ ...s, entries: placesAsMade(s.entries) })),
    FOUND,
    /* what opens the way is the same wherever the game's things are, so it stays as it is */
    WAY_ON,
    ...MANUAL,
];

/* one of them can be named, or is held, which names it whatever its gate says (a randomizer's stone) */
const QUEST_STATUS_BEGUN: Condition = {
    any: [anyNamed(QUEST_STATUS.entries), ...QUEST_STATUS.entries.flatMap(e => (e.item ? [{ has: e.item }] : []))],
};

/** Ref page by page (OOT-140). Growing up is the second half's twist, so its page has no name before it. */
export const PAGES: ManualPage[] = [
    { id: 'story', title: 'Story', kind: 'story', ref: 'backstory', soFar: STORY_SECTION_ID },
    { id: 'characters', title: 'Characters', kind: 'people', ref: 'people' },
    { id: 'controls', title: 'Controls', kind: 'controls', ref: 'how_to_play' },
    onScreenPage(OOT_ON_SCREEN),
    { id: 'songs', title: 'Songs', kind: 'moves', ref: 'songs', revealWhen: anyNamed(SONGS.map(songEntry)) },
    { id: 'items', title: 'Items', kind: 'items', ref: FOUND.id, revealWhen: anyFound(FOUND.entries) },
    { id: 'quest_status', title: 'Quest status', kind: 'items', ref: 'quest_status', revealWhen: QUEST_STATUS_BEGUN },
    { id: 'enemies', title: 'Enemies', kind: 'bestiary', revealWhen: OOT_ANY_FOE_MET },
    { id: 'way_on', title: 'The way on', kind: 'obstacles', ref: WAY_ON.id },
    { id: 'dungeons', title: 'In dungeons', kind: 'items', ref: 'dungeon_finds' },
    { id: 'secrets', title: 'Secrets', kind: 'items', ref: 'secrets' },
    { id: 'ages', title: 'Child and adult', kind: 'items', ref: 'ages', revealWhen: TIME_SKIPPED },
];
