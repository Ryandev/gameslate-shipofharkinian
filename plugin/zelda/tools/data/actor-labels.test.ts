import { describe, expect, it } from 'vitest';
import {
    MM_CHEST_GI_LABELS,
    MM_NPC_ACTOR_LABELS,
    MM_ENEMY_ACTOR_LABELS,
    OOT_CHEST_GI_LABELS,
    OOT_ENEMY_ACTOR_LABELS,
    OOT_NPC_ACTOR_LABELS,
} from './actor-labels.js';
import type { ChestLabel } from './specs.js';
import { getMmNpcLabel } from '../../../2ship2harkinian/actors.js';
import { getOotEnemyLabel, getOotNpcLabel } from '../../../ship-of-harkinian/actors.js';
import { classifyActor } from '../map/room-pins.js';

/*
 * Each chest's get-item id, the decomp's `GetItemID` name for it, and the label that names that
 * item. Copied by hand from zeldaret/oot 62a67e2f `include/item.h` and zeldaret/mm c632c7af
 * `include/z64item.h`; the decomps aren't a dependency, so this table is the check.
 */
const OOT_CHEST_ITEMS: [number, string, string][] = [
    [0x03, 'GI_BOMBCHUS_10', 'Bombchu Chest'],
    [0x04, 'GI_BOW', 'Fairy Bow Chest'],
    [0x05, 'GI_SLINGSHOT', 'Fairy Slingshot Chest'],
    [0x06, 'GI_BOOMERANG', 'Boomerang Chest'],
    [0x08, 'GI_HOOKSHOT', 'Hookshot Chest'],
    [0x09, 'GI_LONGSHOT', 'Longshot Chest'],
    [0x0a, 'GI_LENS_OF_TRUTH', 'Lens of Truth Chest'],
    [0x0d, 'GI_HAMMER', 'Megaton Hammer Chest'],
    [0x16, 'GI_MAGIC_BEAN', 'Magic Bean Chest'],
    [0x1f, 'GI_ODD_MUSHROOM', 'Odd Mushroom Chest'],
    [0x27, 'GI_SWORD_KOKIRI', 'Kokiri Sword Chest'],
    [0x29, 'GI_SHIELD_DEKU', 'Deku Shield Chest'],
    [0x2a, 'GI_SHIELD_HYLIAN', 'Hylian Shield Chest'],
    [0x2b, 'GI_SHIELD_MIRROR', 'Mirror Shield Chest'],
    [0x2e, 'GI_BOOTS_IRON', 'Iron Boots Chest'],
    [0x2f, 'GI_BOOTS_HOVER', 'Hover Boots Chest'],
    [0x32, 'GI_BOMB_BAG_20', 'Bomb Bag Chest'],
    [0x35, 'GI_SILVER_GAUNTLETS', 'Silver Gauntlets Chest'],
    [0x36, 'GI_GOLD_GAUNTLETS', 'Golden Gauntlets Chest'],
    [0x3e, 'GI_HEART_PIECE', 'Piece of Heart Chest'],
    [0x3f, 'GI_BOSS_KEY', 'Boss Key Chest'],
    [0x40, 'GI_COMPASS', 'Compass Chest'],
    [0x41, 'GI_DUNGEON_MAP', 'Dungeon Map Chest'],
    [0x42, 'GI_SMALL_KEY', 'Small Key Chest'],
    [0x4d, 'GI_RUPEE_BLUE', 'Blue Rupee Chest (5)'],
    [0x4e, 'GI_RUPEE_RED', 'Red Rupee Chest (20)'],
    [0x55, 'GI_RUPEE_PURPLE', 'Purple Rupee Chest (50)'],
    [0x56, 'GI_RUPEE_GOLD', 'Gold Rupee Chest (200)'],
    [0x59, 'GI_ARROW_ICE', 'Ice Arrow Chest'],
    [0x65, 'GI_BOMBS_1', 'Bomb Chest'],
    [0x67, 'GI_BOMBS_20', 'Bomb Chest (20)'],
];

const MM_CHEST_ITEMS: [number, string, string][] = [
    [0x02, 'GI_RUPEE_BLUE', 'Blue Rupee Chest (5)'],
    [0x04, 'GI_RUPEE_RED', 'Red Rupee Chest (20)'],
    [0x05, 'GI_RUPEE_PURPLE', 'Purple Rupee Chest (50)'],
    [0x06, 'GI_RUPEE_SILVER', 'Silver Rupee Chest (100)'],
    [0x0c, 'GI_HEART_PIECE', 'Piece of Heart Chest'],
    [0x11, 'GI_STRAY_FAIRY', 'Stray Fairy Chest'],
    [0x14, 'GI_BOMBS_1', 'Bomb Chest'],
    [0x1a, 'GI_BOMBCHUS_10', 'Bombchu Chest'],
    /* MM's get-item table gives ITEM_BOW for GI_QUIVER_30 (z_player.c): this chest is the bow. */
    [0x22, 'GI_QUIVER_30', "Hero's Bow Chest"],
    [0x25, 'GI_ARROW_FIRE', 'Fire Arrow Chest'],
    [0x26, 'GI_ARROW_ICE', 'Ice Arrow Chest'],
    [0x27, 'GI_ARROW_LIGHT', 'Light Arrow Chest'],
    [0x33, 'GI_SHIELD_MIRROR', 'Mirror Shield Chest'],
    [0x35, 'GI_MAGIC_BEANS', 'Magic Bean Chest'],
    [0x36, 'GI_BOMBCHUS_1', 'Bombchu Chest (1)'],
    [0x3a, 'GI_BOMBCHUS_5', 'Bombchu Chest (5)'],
    [0x3c, 'GI_KEY_SMALL', 'Small Key Chest'],
    [0x3d, 'GI_KEY_BOSS', 'Boss Key Chest'],
    [0x3e, 'GI_MAP', 'Dungeon Map Chest'],
    [0x3f, 'GI_COMPASS', 'Compass Chest'],
    [0x41, 'GI_HOOKSHOT', 'Hookshot Chest'],
    [0x42, 'GI_LENS_OF_TRUTH', 'Lens of Truth Chest'],
    [0x5a, 'GI_BOTTLE', 'Empty Bottle Chest'],
    [0x7c, 'GI_MASK_CAPTAIN', "Captain's Hat Chest"],
    [0x7d, 'GI_MASK_GIANT', "Giant's Mask Chest"],
];

const GAMES: [string, ReadonlyMap<number, ChestLabel>, [number, string, string][]][] = [
    ['oot', OOT_CHEST_GI_LABELS, OOT_CHEST_ITEMS],
    ['mm', MM_CHEST_GI_LABELS, MM_CHEST_ITEMS],
];

describe.each(GAMES)('%s chest labels', (_game, labels, items) => {
    it.each(items)('get-item %d (%s) is labelled %s', (id, _gi, label) => {
        expect(labels.get(id)?.label).toBe(label);
    });

    it('every labelled chest id has a decomp row', () => {
        expect([...labels.keys()].sort((a, b) => a - b)).toEqual(items.map(([id]) => id));
    });
});

/* Labels that once named the wrong character, checked against each overlay's Description or code
 * (or, with neither naming it, the character's Zelda Wiki page). */
describe('actor labels name the decomp actor', () => {
    const rows: [number, string, ReadonlyMap<number, string>][] = [
        [0x00b6, 'Muscle Block', OOT_ENEMY_ACTOR_LABELS], // En_Brob
        [0x013f, "Carpenter's Son", OOT_NPC_ACTOR_LABELS], // En_Hs
        [0x01a6, "Carpenter's Son", OOT_NPC_ACTOR_LABELS], // En_Hs2
        [0x019a, 'Cucco Chaser', OOT_NPC_ACTOR_LABELS], // En_Niw_Girl
        [0x01ac, 'Dancing Couple', OOT_NPC_ACTOR_LABELS], // En_Tg
        [0x0197, 'Gerudo Thief', OOT_ENEMY_ACTOR_LABELS], // En_GeldB, NAVI_ENEMY_GERUDO_THIEF
        [0x0178, 'Hylian Soldier', OOT_NPC_ACTOR_LABELS], // En_Heishi4, Kakariko and Market
        [0x0065, 'Mad Jelly & Gekko', MM_ENEMY_ACTOR_LABELS], // En_Bigslime
        [0x0201, "Goron Elder's Son", MM_NPC_ACTOR_LABELS], // En_Gk
        [0x0244, 'Juggler', MM_NPC_ACTOR_LABELS], // En_Ja
        [0x00c1, 'Shooting-Gallery Operator', OOT_NPC_ACTOR_LABELS], // En_Syateki_Man, Zelda Wiki
    ];
    it.each(rows)('actor %d is %s', (id, label, labels) => {
        expect(labels.get(id)).toBe(label);
    });
});

/* One actor playing several people: the shops of zeldaret/mm's scenes, by the params they spawn
 * with. A name shared by all of them put one man's picture on every counter (#5). */
describe('MM-22: names the people one actor plays, on the map and live', () => {
    it.each([
        ['En_Ossan, the Trading Post by day', 0x002a, 0, 'Trading Post Shopkeeper'],
        ['En_Ossan, its part-timer', 0x002a, 1, 'Shopkeeper'],
        ['En_Sob1, Zora Hall', 0x0135, 0x3e0, 'Zora Shopkeeper'],
        ['En_Sob1, Goron Village', 0x0135, 0x3e1, 'Goron Shopkeeper'],
        ['En_Sob1, the Bomb Shop', 0x0135, 0x2, 'Bomb Shop Owner'],
        ['En_Sob1 live, Zora Hall', 0x002a, 0x3e0, 'Zora Shopkeeper'],
        ['En_Sob1 live, Goron Village', 0x002a, 0x3e1, 'Goron Shopkeeper'],
        ['En_Sob1 live, the Bomb Shop', 0x002a, 0x2, 'Bomb Shop Owner'],
        ['En_Sob1, a shop no scene has', 0x0135, 0x1f, 'Shopkeeper'],
        ['En_Syateki_Man, Clock Town', 0x011d, 0xff01, 'Shooting Gallery Owner'],
        ['En_Syateki_Man, the swamp', 0x011d, 0x000f, 'Swamp Shooting Gallery Owner'],
        ['En_Syateki_Man, the Milk Bar', 0x011d, 0xff0f, 'Swamp Shooting Gallery Owner'],
    ])('%s', (_, id, params, label) => {
        expect(getMmNpcLabel(id, params)).toBe(label);
        expect(classifyActor('mm', 'S', { id, x: 0, y: 0, z: 0, rotX: 0, rotZ: 0, params })).toEqual({
            label,
            kind: 'npc',
            spoilerFree: true,
        });
    });

    it.each([...MM_NPC_ACTOR_LABELS.keys()])('NPC %d is named alike on the map and live', id => {
        for (const params of [0, 1, 2]) {
            const pin = classifyActor('mm', 'S', { id, x: 0, y: 0, z: 0, rotX: 0, rotZ: 0, params });
            expect(getMmNpcLabel(id, params)).toBe(pin?.label ?? null);
        }
    });
});

/* The map's labels and the live table's must name an actor alike. */
describe('OoT map and live labels agree', () => {
    it.each([...OOT_NPC_ACTOR_LABELS])('NPC %d is %s live too', (id, label) => {
        expect(getOotNpcLabel(id, 0)).toBe(label);
    });

    /* what the map pins for an actor (its params-reading branches included) against the live label */
    const mapLabel = (id: number, params: number) =>
        classifyActor('oot', 'S', { id, x: 0, y: 0, z: 0, rotX: 0, rotZ: 0, params })?.label ?? null;

    /* the table plus the enemies room-pins labels in their own params-reading branches */
    const BRANCHED = [0x0013, 0x0025, 0x0054, 0x0090, 0x01af];
    const enemies = [...OOT_ENEMY_ACTOR_LABELS.keys(), ...BRANCHED];

    it.each(enemies)('enemy %d is named alike on the map and live', id => {
        for (const params of [0, 1, 2]) {
            expect(getOotEnemyLabel(id, params)).toBe(mapLabel(id, params));
        }
    });

    it("tells the cursed rich man from his sons (En_Ssh params)", () => {
        expect(getOotNpcLabel(0x0188, 0)).toBe('Cursed Rich Man');
        expect(getOotNpcLabel(0x0188, 3)).toBe('Cursed Son');
    });

    it('tells Biggoron from the other Gorons (En_Go2 GoronType)', () => {
        expect(getOotNpcLabel(0x01ae, (5 << 10) | 2)).toBe('Biggoron');
        expect(getOotNpcLabel(0x01ae, 0)).toBe('Goron');
    });
});
