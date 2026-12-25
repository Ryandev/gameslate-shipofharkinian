import type { TwoShipRawSnapshot } from '../decode.js';

/* Deku Link on the first cycle's first night in South Clock Town: a base for decoder tests. */
export const mmSnapshot = (): TwoShipRawSnapshot => ({
    timestamp: 0,
    frame: 1200,
    gameMode: 0,
    hasValidSave: true,
    saveType: 0,
    isFirstCycle: 1,
    day: 1,
    isNight: 1,
    playerForm: 3, // Deku Link
    equippedMask: 0,
    sceneId: 0x6f, // South Clock Town
    roomId: 0,
    pauseState: 0,
    csState: 0,
    health: 0x30,
    healthCapacity: 0x30,
    magicLevel: 1,
    magic: 0x30,
    magicCapacity: 0x30,
    rupees: 45,
    equipsMask: 0x11,
    equippedBtn0: 0x32,
    invItems: [0xff, ...Array<number>(23).fill(0xff), 0x32, ...Array<number>(23).fill(0xff)],
    questItems: 0,
    dungeonItemsByte: 0,
    smallKeys: 0,
    strayFairies: 1,
    doubleDefense: 0,
    weekEventReg: Array<number>(100).fill(0),
    pos: { x: -12, y: 0, z: 240 },
    yawU16: 0x4000, // East
});

/* Human Link in Woodfall after learning the Sonata of Awakening. */
export const woodfallSnapshot = (): TwoShipRawSnapshot => ({
    ...mmSnapshot(),
    isFirstCycle: 0,
    day: 1,
    isNight: 0,
    playerForm: 4, // Human
    sceneId: 0x46, // Woodfall
    invItems: [0x00, 0x32, ...Array<number>(46).fill(0xff)],
    questItems: (1 << 6) | (1 << 12) | (1 << 13) | (1 << 15), // Sonata + Time + Healing + Soaring
});
