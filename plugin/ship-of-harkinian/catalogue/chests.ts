import type { ChestItem } from '../../zelda/chests.js';
import { equipmentItems } from '../../zelda/chests.js';

/*
 * Chest pin labels → the item that chest gives in a vanilla seed. Only an item that stays owned
 * once found, and comes from nowhere else, counts: the Deku Shield, Hylian Shield, Magic Bean and
 * Odd Mushroom chests get no row, as shields are sold (and burn or get eaten), beans are sold and
 * planted, and the mushroom is traded on. Those pins take their status from the chest flag alone.
 * The Fire and Light Arrows come from no chest (an Item_Etcetera at Lake Hylia, Zelda's gift).
 */
export const CHEST_ITEMS: ChestItem[] = [
    { chest: 'Fairy Bow Chest', items: ['fairy_bow'] },
    { chest: 'Fairy Slingshot Chest', items: ['slingshot'] },
    { chest: 'Boomerang Chest', items: ['boomerang'] },
    { chest: 'Hookshot Chest', items: ['hookshot', 'longshot'] },
    { chest: 'Longshot Chest', items: ['longshot'] },
    { chest: 'Lens of Truth Chest', items: ['lens_of_truth'] },
    { chest: 'Megaton Hammer Chest', items: ['megaton_hammer'] },
    { chest: 'Kokiri Sword Chest', items: ['kokiri_sword'] },
    { chest: 'Mirror Shield Chest', items: ['mirror_shield'] },
    { chest: 'Iron Boots Chest', items: ['iron_boots'] },
    { chest: 'Hover Boots Chest', items: ['hover_boots'] },
    { chest: 'Silver Gauntlets Chest', items: ['silver_gauntlets', 'golden_gauntlets'] },
    { chest: 'Golden Gauntlets Chest', items: ['golden_gauntlets'] },
    { chest: 'Ice Arrow Chest', items: ['ice_arrows'] },
];

/* Mido asks for both by name before he lets Link by: neither is a find to keep back (OOT-99) */
const ASKED_FOR_BY_MIDO = ['kokiri_sword', 'deku_shield'];
/* the bird is all over Kakariko, and the lady who keeps them is named for it (OOT-172) */
const ANY_OLD_BIRD = 'cucco_child';

export const EQUIPMENT = equipmentItems({
    boss_key: 'Boss Key',
    dungeon_map: 'Dungeon Map',
    compass: 'Compass',
    deku_stick: 'Deku Stick',
    deku_nut: 'Deku Nut',
    bombs: 'Bombs',
    bombchu: 'Bombchu',
    magic_beans: 'Magic Beans',
    ocarina_fairy: 'Fairy Ocarina',
    ocarina_time: 'Ocarina of Time',
    bottle: 'Bottle',
    bottle_fish: 'Bottled Fish',
    rutos_letter: "Ruto's Letter",
    blue_fire: 'Blue Fire',
    weird_egg: 'Weird Egg',
    cucco_child: 'Cucco',
    zeldas_letter: "Zelda's Letter",
    fairy_bow: 'Fairy Bow',
    slingshot: 'Fairy Slingshot',
    boomerang: 'Boomerang',
    hookshot: 'Hookshot',
    longshot: 'Longshot',
    lens_of_truth: 'Lens of Truth',
    megaton_hammer: 'Megaton Hammer',
    kokiri_sword: 'Kokiri Sword',
    master_sword: 'Master Sword',
    deku_shield: 'Deku Shield',
    hylian_shield: 'Hylian Shield',
    mirror_shield: 'Mirror Shield',
    goron_tunic: 'Goron Tunic',
    zora_tunic: 'Zora Tunic',
    iron_boots: 'Iron Boots',
    hover_boots: 'Hover Boots',
    gorons_bracelet: "Goron's Bracelet",
    silver_gauntlets: 'Silver Gauntlets',
    golden_gauntlets: 'Golden Gauntlets',
    silver_scale: 'Silver Scale',
    golden_scale: 'Golden Scale',
    stone_of_agony: 'Stone of Agony',
    gerudo_card: "Gerudo's Card",
    fire_arrows: 'Fire Arrows',
    ice_arrows: 'Ice Arrows',
    light_arrows: 'Light Arrows',
}, [...ASKED_FOR_BY_MIDO, ANY_OLD_BIRD]);
