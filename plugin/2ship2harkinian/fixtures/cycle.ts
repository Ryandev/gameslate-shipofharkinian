import type { TwoShipRawSnapshot } from '../decode.js';

/*
 * What the Song of Time leaves of what the walkthrough reads in a hand-made save:
 * Sram_SaveEndOfCycle in zeldaret/mm's z_sram_NES.c (c632c7af). Every place's count goes to 0 (but the
 * Pictograph Box's), and the place stays. Hot spring water goes, bottles being emptied; what else it takes from the bottles and the trade items
 * stays here: no step reads it. The week events it keeps are `sPersistentCycleWeekEventRegs`, one mask a byte; a
 * byte not listed is cleared whole.
 */
const KEPT_WEEK_EVENTS: Readonly<Record<number, number>> = {
    0: 0xfe,
    1: 0xff,
    2: 0xff,
    3: 0xff,
    7: 0x80,
    8: 0x20,
    10: 0x08,
    12: 0x10,
    13: 0x40,
    14: 0x80,
    15: 0x20,
    22: 0x82,
    23: 0x82,
    24: 0x82,
    25: 0x01,
    26: 0x40,
    30: 0xf0,
    31: 0x27,
    32: 0x07,
    35: 0xbf,
    38: 0x20,
    39: 0x20,
    41: 0x08,
    50: 0x06,
    51: 0x04,
    53: 0x42,
    54: 0x40,
    56: 0x02,
    57: 0x08,
    59: 0x3c,
    60: 0x10,
    63: 0x20,
    66: 0xff,
    67: 0xff,
    68: 0xff,
    69: 0xff,
    70: 0xff,
    71: 0xff,
    72: 0xff,
    73: 0x08,
    75: 0x80,
    77: 0x01,
    79: 0x80,
    81: 0x08,
    82: 0x10,
    86: 0x80,
    87: 0xfc,
    90: 0x10,
    92: 0x80,
    93: 0x0c,
};
const BOSS_KEY = 0x01;
const SOUTH_CLOCK_TOWN = 0x6f;
const HOT_SPRING_WATER = 0x20;
const EMPTY_BOTTLE = 0x12;

export const afterSongOfTime = (snap: TwoShipRawSnapshot): TwoShipRawSnapshot => ({
    ...snap,
    isFirstCycle: 0,
    /* the new cycle, before the Dawn of the First Day */
    day: 0,
    isNight: 0,
    sceneId: SOUTH_CLOCK_TOWN,
    roomId: 0,
    rupees: 0,
    ...(snap.invItems ? { invItems: snap.invItems.map(i => (i === HOT_SPRING_WATER ? EMPTY_BOTTLE : i)) } : {}),
    ...(snap.ammo ? { ammo: snap.ammo.map(() => 0) } : {}),
    smallKeys: 0,
    strayFairies: 0,
    dungeonItemsByte: snap.dungeonItemsByte & ~BOSS_KEY,
    ...(snap.dungeonItems ? { dungeonItems: snap.dungeonItems.map(b => b & ~BOSS_KEY) } : {}),
    /* the few flags a scene keeps (scene_table.h) are none the walkthrough reads */
    ...(snap.sceneFlags
        ? { sceneFlags: { ...snap.sceneFlags, switches: snap.sceneFlags.switches.map(() => 0) } }
        : {}),
    weekEventReg: snap.weekEventReg.map((b, i) => b & (KEPT_WEEK_EVENTS[i] ?? 0)),
});
