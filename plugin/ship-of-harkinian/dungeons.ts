/*
 * Ocarina of Time's dungeons by scene number, which is also where the save keeps each one's Small
 * Keys, Boss Key, Map and Compass.
 */
const LAST_DUNGEON_SCENE = 0x0d;
/* the eight bosses' rooms, in the order of the dungeons they end */
const FIRST_LAIR_SCENE = 0x11;
const LAST_LAIR_SCENE = 0x18;

export const lairScene = (dungeon: number): number => FIRST_LAIR_SCENE + dungeon;
export const BOSS_DUNGEONS = LAST_LAIR_SCENE - FIRST_LAIR_SCENE + 1;

/* what the 20 hearts are made of: the rest are the bosses' containers, each its room's last collectible flag */
export const HEARTS_AT_THE_START = 3;
export const HEARTS_FROM_PIECES = 9;
export const HEART_CONTAINER_FLAG = 0x1f;

/* the tower's boss waits in a room numbered apart from the eight */
const GANONS_TOWER = 0x0a;
const GANONDORF_LAIR = 0x19;

/** The scenes a dungeon's boss is fought in: one, or none. */
export function lairsOf(dungeon: number): number[] {
    if (dungeon === GANONS_TOWER) return [GANONDORF_LAIR];
    return dungeon < BOSS_DUNGEONS ? [lairScene(dungeon)] : [];
}

/** The dungeon a scene belongs to: itself, or the one whose boss's room it is, where the save's keys
 * are still the dungeon's. */
export function findDungeonScene(scene: number): number | undefined {
    if (scene >= 0 && scene <= LAST_DUNGEON_SCENE) return scene;
    if (scene === GANONDORF_LAIR) return GANONS_TOWER;
    return scene >= FIRST_LAIR_SCENE && scene <= LAST_LAIR_SCENE ? scene - FIRST_LAIR_SCENE : undefined;
}
