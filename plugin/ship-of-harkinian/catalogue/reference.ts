import type { ReferenceEntry, ReferenceSection } from '@gameslate/sdk';
import { DUNGEON_FINDS } from './carried.js';
import { GUIDE_REFERENCE, usesOf } from './guide-reference.js';
import { QUEST_ITEMS, QUEST_STATUS } from './quest-status.js';
import { MANUAL } from './manual.js';
import { TIME_SKIPPED } from './reveals.js';
import { asMadeOrMoved } from '../../zelda/moved.js';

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

/* the quest screen first, as the game lays it out; then what it has no page for */
const pages: ReferenceSection[] = [
    ...QUEST_STATUS,
    {
        id: 'songs',
        title: 'Ocarina Other Songs',
        defaultOpen: true,
        slots: { columns: 6 },
        entries: SONGS.filter(s => !s.warp).map(songEntry),
    },
    {
        id: 'warp_songs',
        title: 'Ocarina Warp Songs',
        slots: { columns: 6 },
        entries: SONGS.filter(s => s.warp).map(songEntry),
    },
    QUEST_ITEMS,
    DUNGEON_FINDS,
    ...GUIDE_REFERENCE,
    {
        id: 'age_items',
        /* always drawn: Link growing up is the seven-year skip, so the heading doesn't say it */
        title: 'Who Can Use What',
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
        ],
    },
    {
        id: 'time_travel',
        title: 'Temple of Time',
        entries: [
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

/* these say how a thing is got in their summary too, and not in a file that moves it */
const SAID_WHERE_MOVED: Readonly<Record<string, string>> = { biggoron: 'The strongest two-handed blade.' };

/* The manual's sections after the game's own pages: backstory, story, people, how to play. Nothing in a file moves
 * the people, so what they say of where one lives stays. */
export const reference: ReferenceSection[] = [
    ...pages.map(s => ({ ...s, entries: s.entries.flatMap(e => asMadeOrMoved(e, SAID_WHERE_MOVED[e.id])) })),
    ...MANUAL,
];
