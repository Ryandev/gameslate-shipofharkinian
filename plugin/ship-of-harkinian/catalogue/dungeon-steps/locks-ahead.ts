import type { CatalogueItem, CatalogueLayout, GameState, Walkthrough } from '@mabelguide/sdk';
import { NEVER } from '../../../zelda/in-hand.js';
import { ootSwitchSetBy } from '../../../zelda/live.js';
import { FIRE_LOCKS, FIRE_TEMPLE } from './fire-temple.js';
import { FOREST_LOCKS, FOREST_TEMPLE } from './forest-temple.js';
import { SHADOW_LOCKS, SHADOW_TEMPLE } from './shadow-temple.js';
import { SPIRIT_LOCKS, SPIRIT_TEMPLE } from './spirit-temple.js';
import { WATER_LOCKS, WATER_TEMPLE } from './water-temple.js';

/*
 * A locked way takes a Small Key, so the step that goes by it names one in its needs (OOT-209). A key is spent at its
 * door, so counting keys alone would say one is missing from then on: the need is met with a key for each of the
 * step's doors still shut, and stays met once they are open. The label is true of both, for the chat reads it as a thing held.
 *
 * One key opens one door, so it counts for the first door shut in the walkthrough's order: a later step's need is unread
 * while the keys may go on the doors before it, neither ticked nor missing. So one key found ticks one need at most,
 * and the chat is told of one thing gained, not one for each step ahead.
 */

interface LocksAhead {
    scene: number;
    locks: readonly number[];
}

/** The locks each step opens with keys the steps before it found, each temple's in the walkthrough's order. One opened with a key found on the way there is no need. */
export const LOCKS_AHEAD: Readonly<Record<string, LocksAhead>> = {
    forest_blocks: { scene: FOREST_TEMPLE, locks: [FOREST_LOCKS.hallWest, FOREST_LOCKS.blocksTop] },
    fairy_bow: { scene: FOREST_TEMPLE, locks: [FOREST_LOCKS.twistEast] },
    forest_twist: { scene: FOREST_TEMPLE, locks: [FOREST_LOCKS.eastStairsTop, FOREST_LOCKS.eastTwistSouth] },
    fire_boulder_keys: { scene: FIRE_TEMPLE, locks: [FIRE_LOCKS.lavaRoomEast, FIRE_LOCKS.risenRoom] },
    fire_high_keys: { scene: FIRE_TEMPLE, locks: [FIRE_LOCKS.bouldersWest, FIRE_LOCKS.ledgeSouth] },
    fire_maze: { scene: FIRE_TEMPLE, locks: [FIRE_LOCKS.gratesWest, FIRE_LOCKS.mazeBlock] },
    fire_boss_key: { scene: FIRE_TEMPLE, locks: [FIRE_LOCKS.besideStairs] },
    water_middle_keys: { scene: WATER_TEMPLE, locks: [WATER_LOCKS.towerFoot] },
    water_high: { scene: WATER_TEMPLE, locks: [WATER_LOCKS.hallWestMiddle] },
    longshot: { scene: WATER_TEMPLE, locks: [WATER_LOCKS.hallWestTop, WATER_LOCKS.fallingBlocks] },
    water_boss_key: { scene: WATER_TEMPLE, locks: [WATER_LOCKS.hallNorth, WATER_LOCKS.besideBossKey] },
    shadow_spikes_key: { scene: SHADOW_TEMPLE, locks: [SHADOW_LOCKS.behindBones] },
    shadow_pot_key: { scene: SHADOW_TEMPLE, locks: [SHADOW_LOCKS.cavernNorth] },
    shadow_ship_key: { scene: SHADOW_TEMPLE, locks: [SHADOW_LOCKS.toTheShip] },
    shadow_statue: { scene: SHADOW_TEMPLE, locks: [SHADOW_LOCKS.acrossTheStatue] },
    spirit_sun_key: { scene: SPIRIT_TEMPLE, locks: [SPIRIT_LOCKS.childClimb] },
    silver_gauntlets: { scene: SPIRIT_TEMPLE, locks: [SPIRIT_LOCKS.childThrone] },
    spirit_hand_key: { scene: SPIRIT_TEMPLE, locks: [SPIRIT_LOCKS.adultClimb] },
    mirror_shield: { scene: SPIRIT_TEMPLE, locks: [SPIRIT_LOCKS.adultUpper] },
    spirit_boss_key: { scene: SPIRIT_TEMPLE, locks: [SPIRIT_LOCKS.adultWall] },
};

/** The locks opened with a key the same step finds first, after its own above. */
export const LOCKS_ON_THE_WAY: ReadonlyArray<LocksAhead & { step: string }> = [
    { step: 'fire_ground_keys', scene: FIRE_TEMPLE, locks: [FIRE_LOCKS.entranceEast] },
    { step: 'shadow_pot_key', scene: SHADOW_TEMPLE, locks: [SHADOW_LOCKS.spikesLedge] },
];

export const keysForStep = (step: string): string => `small_keys_for_${step}`;
const steps = Object.keys(LOCKS_AHEAD);

/* not "Small Key" alone: an unfound item's name is kept back wherever it is written, the steps' words included */
const labelOf = ({ locks }: LocksAhead) =>
    locks.length === 1 ? 'Locked door open, or a Small Key for it' : `${locks.length} locked doors open, or a Small Key for each`;

export const LOCK_ITEMS: CatalogueItem[] = Object.entries(LOCKS_AHEAD).map(([step, ahead]) => ({
    id: keysForStep(step),
    label: labelOf(ahead),
    icon: 'small_key',
}));

/** Never drawn, as `inHandGrid`: the Items page has its own card for the keys. */
export const LOCKS_GRID: CatalogueLayout = {
    kind: 'slotGrid',
    id: 'locks_ahead',
    title: 'Keys for the way on',
    columns: 6,
    count: false,
    slots: steps.map(step => ({ id: keysForStep(step), when: NEVER })),
};

/** Each step's needs, with the keys its doors take. */
export const needsKeys = (walkthrough: Walkthrough): Walkthrough => ({
    ...walkthrough,
    chapters: walkthrough.chapters.map(c => ({
        ...c,
        steps: c.steps.map(s => (Object.hasOwn(LOCKS_AHEAD, s.id) ? { ...s, needs: [...(s.needs ?? []), keysForStep(s.id)] } : s)),
    })),
});

/** What the game holds of it: `keys` in hand in the dungeon Link is in, and the save's `switches` where they are read. */
interface KeysRead {
    scene: number;
    keys: number;
    switches: readonly number[] | undefined;
}

/** The locks a player comes to before `step`'s own, in its temple. */
function locksBefore(step: string, scene: number): number[] {
    const order = steps.filter(s => LOCKS_AHEAD[s]?.scene === scene);
    const earlier = order.slice(0, order.indexOf(step));
    const onTheWay = LOCKS_ON_THE_WAY.filter(l => l.scene === scene && (earlier.includes(l.step) || !order.includes(l.step)));
    return [...earlier.flatMap(s => LOCKS_AHEAD[s]?.locks ?? []), ...onTheWay.flatMap(l => l.locks)];
}

/** The steps whose doors can be passed. The keys in hand are read in their own dungeon only: elsewhere a door still shut is unread. */
export function keysAhead({ scene, keys, switches }: KeysRead): Required<Pick<GameState, 'inventory' | 'inventoryUnread'>> {
    if (switches === undefined) return { inventory: [], inventoryUnread: steps.map(keysForStep) };
    const isShut = (at: number, lock: number) => {
        const { index, mask } = ootSwitchSetBy(at, lock).bit;
        return ((switches[index] ?? 0) & mask) === 0;
    };
    const met = (step: string): boolean | undefined => {
        const ahead = LOCKS_AHEAD[step];
        const shut = ahead?.locks.filter(lock => isShut(ahead.scene, lock)).length ?? 0;
        if (!ahead || shut === 0) return true;
        if (ahead.scene !== scene) return undefined;
        if (keys < shut) return false;
        const shutBefore = locksBefore(step, scene).filter(lock => isShut(scene, lock)).length;
        return keys >= shutBefore + shut ? true : undefined;
    };
    return {
        inventory: steps.filter(step => met(step) === true).map(keysForStep),
        inventoryUnread: steps.filter(step => met(step) === undefined).map(keysForStep),
    };
}
