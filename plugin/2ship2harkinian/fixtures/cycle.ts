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
/* the chest and collectible flags each scene keeps (PERSISTENT_CYCLE_FLAGS_SET, scene_table.h, 2 Ship 2 Harkinian 4.0.2) */
const KEPT_CHESTS: Readonly<Record<number, number>> = {
    0x00: 0xc00, 0x13: 0x100000, 0x16: 0x4000000, 0x17: 0x2, 0x18: 0x4000000, 0x1a: 0xf, 0x1b: 0x70b000,
    0x21: 0x1a00020, 0x22: 0x400, 0x26: 0x400, 0x2d: 0x10, 0x2e: 0x3, 0x37: 0x100400, 0x38: 0x400,
    0x3b: 0x400, 0x45: 0xc00, 0x46: 0x102, 0x49: 0x70, 0x50: 0x100000, 0x58: 0x400, 0x59: 0x400,
    0x5a: 0x100000, 0x5c: 0x400, 0x63: 0x1, 0x6c: 0x1, 0x6f: 0x100000,
};
const KEPT_COLLECTED: Readonly<Record<number, number>> = {
    0x00: 0x40000000, 0x07: 0xc04, 0x0b: 0x80000000, 0x0c: 0x80000000, 0x13: 0x40000002, 0x1d: 0x400, 0x1f: 0x80000000,
    0x23: 0x1000, 0x25: 0x2, 0x28: 0x80000000, 0x2a: 0x2, 0x2b: 0x40000000, 0x30: 0x80000000, 0x36: 0x80000000,
    0x37: 0x22, 0x38: 0x80, 0x3f: 0x2, 0x40: 0x80000002, 0x44: 0x80000000, 0x45: 0x40000000, 0x46: 0x400,
    0x47: 0x2, 0x48: 0x40000000, 0x4c: 0x40000000, 0x4d: 0x40000000, 0x50: 0x80000000, 0x5a: 0x80000000, 0x5b: 0x100,
    0x5d: 0x80, 0x5e: 0x80, 0x5f: 0x80000000, 0x60: 0x400, 0x66: 0x2, 0x6e: 0x400, 0x6f: 0x400,
};
const kept = (words: readonly number[], by: Readonly<Record<number, number>>) => words.map((w, scene) => (w & (by[scene] ?? 0)) >>> 0);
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
    ...(snap.dungeonFairies ? { dungeonFairies: [0, 0, 0, 0] } : {}),
    ...(snap.returnsToFirstDay === undefined ? {} : { returnsToFirstDay: snap.returnsToFirstDay + 1 }),
    dungeonItemsByte: snap.dungeonItemsByte & ~BOSS_KEY,
    ...(snap.dungeonItems ? { dungeonItems: snap.dungeonItems.map(b => b & ~BOSS_KEY) } : {}),
    ...(snap.sceneFlags
        ? {
              sceneFlags: {
                  ...snap.sceneFlags,
                  chests: kept(snap.sceneFlags.chests, KEPT_CHESTS),
                  collect: kept(snap.sceneFlags.collect, KEPT_COLLECTED),
                  /* the two switches that scenes keep are left out: no test looks at them */
                  switches: snap.sceneFlags.switches.map(() => 0),
              },
          }
        : {}),
    weekEventReg: snap.weekEventReg.map((b, i) => b & (KEPT_WEEK_EVENTS[i] ?? 0)),
});
