import type { ReferenceEntry, ReferenceSection } from '@gameslate/sdk';
import { at, item } from './guide-reference.js';
import { SKULLTULA_REWARDS } from './missions.js';
import { getQuestItemReveal } from './reveals.js';

/*
 * The quest screen's items, as Quest's slot sections: where each comes from and what it's for.
 * Our own words. The bridge's needs are SoH's own check (z_bg_gjyo_bridge.c: the Spirit and Shadow
 * Medallions and the Light Arrows).
 */

const STONE_USE = 'With the other two, it lets the Song of Time open the Door of Time';
/* each where names the boss that guards it: a "?" until the boss is met (QUEST_ITEM_REVEALS) */
const stone = (id: string, title: string, where: string): ReferenceEntry => ({
    id,
    title,
    item: id,
    where,
    uses: [STONE_USE],
    revealWhen: getQuestItemReveal(id),
});

const SAGE_USE = 'Shows its sage has awoken';
const BRIDGE_USE = 'Needed, with the other of Spirit and Shadow and the Light Arrows, for the bridge to Ganon’s Castle';
const medallion = (id: string, title: string, where: string, ...uses: string[]): ReferenceEntry => ({
    id,
    title,
    item: id,
    where,
    uses: [SAGE_USE, ...uses],
    revealWhen: getQuestItemReveal(id),
});

export const QUEST_STATUS: ReferenceSection[] = [
    {
        id: 'medallions',
        /* always drawn: the Sages wake after the seven-year skip */
        title: 'Medallions',
        defaultOpen: true,
        slots: { columns: 6 },
        entries: [
            medallion('medallion_light', 'Light Medallion', 'Rauru, in the Chamber of Sages, when you first wake as an adult.'),
            medallion('medallion_forest', 'Forest Medallion', 'Saria, once Phantom Ganon falls in the Forest Temple.'),
            medallion('medallion_fire', 'Fire Medallion', 'Darunia, once Volvagia falls in the Fire Temple.'),
            medallion('medallion_water', 'Water Medallion', 'Ruto, once Morpha falls in the Water Temple.'),
            medallion('medallion_shadow', 'Shadow Medallion', 'Impa, once Bongo Bongo falls in the Shadow Temple.', BRIDGE_USE),
            medallion('medallion_spirit', 'Spirit Medallion', 'Nabooru, once Twinrova fall in the Spirit Temple.', BRIDGE_USE),
        ],
    },
    {
        id: 'stones',
        title: 'Spiritual Stones',
        defaultOpen: true,
        slots: { columns: 3 },
        entries: [
            stone('kokiri_emerald', 'Kokiri’s Emerald', 'The Great Deku Tree, once Queen Gohma falls inside him.'),
            stone('goron_ruby', 'Goron’s Ruby', 'Darunia in Goron City, once King Dodongo falls in Dodongo’s Cavern.'),
            stone('zora_sapphire', 'Zora’s Sapphire', 'Princess Ruto, once Barinade falls inside Jabu-Jabu’s Belly.'),
        ],
    },
];

/* the quest screen's other two, after the songs */
function tokensFor(reward: string): number {
    const tier = SKULLTULA_REWARDS.find(r => r.reward === reward);
    if (!tier) throw new Error(`no House of Skulltula reward "${reward}"`);
    return tier.tokens;
}

export const QUEST_ITEMS: ReferenceSection = {
    id: 'quest_items',
    title: 'Quest Items',
    slots: { columns: 3 },
    entries: [
        item('stone_of_agony', 'Stone of Agony', 'Rumbles when a hidden grotto is near.', 'House of Skulltula in Kakariko.', {
            ...at('kakariko_village', 'ex_12'),
            needsText: `${tokensFor('Stone of Agony')} Gold Skulltula tokens.`,
        }),
        item('gerudo_card', 'Gerudo’s Membership Card', 'Lets you through the fortress gate and into the training ground.', 'The Gerudo give it to you once all four carpenters are free.'),
    ],
};
