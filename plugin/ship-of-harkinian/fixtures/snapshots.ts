import type { SohRawSnapshot } from '../decode.js';

/* Child Link with an empty inventory, a few upgrades and 3 Pieces of Heart: a base for decoder tests. */
export const sohSnapshot = (): SohRawSnapshot => ({
    timestamp: 0,
    frame: 1,
    gameMode: 0,
    hasValidSave: true,
    questId: 0,
    linkAge: 1,
    sceneNum: 0x55,
    roomId: 0,
    pauseState: 0,
    csState: 0,
    sceneSetupIndex: 0,
    health: 48,
    healthCapacity: 48,
    magicLevel: 0,
    magic: 0,
    magicCapacity: 0,
    rupees: 0,
    gsTokens: 0,
    equippedButton0: 0xff,
    invItems: Array<number>(24).fill(0xff),
    invEquipment: 0,
    invUpgrades: (2 << 0) | (1 << 3) | (2 << 12) | (1 << 14),
    questItems: (3 << 28) >>> 0,
    dungeonItemsByte: 0,
    smallKeys: 0,
    eventChkInf: Array<number>(14).fill(0),
    pos: null,
    yawU16: 0,
});

/* Adult Link in the Water Temple with Iron Boots, facing north. */
export const waterTempleSnapshot = (): SohRawSnapshot => ({
    timestamp: 0,
    frame: 900,
    gameMode: 0,
    hasValidSave: true,
    questId: 0,
    linkAge: 0, // Adult
    sceneNum: 0x05, // Water Temple
    roomId: 0,
    pauseState: 0,
    csState: 0,
    sceneSetupIndex: 0,
    health: 0x80,
    healthCapacity: 0xa0,
    magicLevel: 1,
    magic: 0x30,
    magicCapacity: 0x30,
    rupees: 150,
    gsTokens: 24,
    equippedButton0: 0x3c, // Master Sword
    invItems: [0x0a, 0x03, 0x08, ...Array<number>(21).fill(0xff)],
    invEquipment: 0x2422, // Master Sword + Hylian Shield + Zora Tunic + Iron Boots
    invUpgrades: 1 << 6,
    questItems: (1 << 0) | (1 << 1) | (1 << 18) | (1 << 19) | (1 << 20), // Forest+Fire+3 Stones
    dungeonItemsByte: 0x06, // Compass + Map
    smallKeys: 2,
    /* the Water Temple's (scene 5) chest flag 5 opened */
    sceneChest: Array.from({ length: 101 }, (_, scene) => (scene === 5 ? 1 << 5 : 0)),
    eventChkInf: Array<number>(14).fill(0),
    pos: { x: 120, y: 460, z: -80 },
    yawU16: 0x8000, // North
});
