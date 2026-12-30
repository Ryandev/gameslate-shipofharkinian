import { guardNotNull, type MapLandmark } from '@mabelguide/sdk';
import { MM_BOSS_LAIRS, mmBossStatus } from '../../../2ship2harkinian/boss-pins.js';
import { getMmEnemyLabel } from '../../../2ship2harkinian/actors.js';
import { getOotEnemyLabel } from '../../../ship-of-harkinian/actors.js';
import { OOT_BOSS_LAIRS, ootBossStatus } from '../../../ship-of-harkinian/boss-pins.js';
import { cellId } from '../../live.js';
import type { ZeldaGame } from '../icons.js';
import { roundTo } from './affine.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';

/** A boss's own room, a scene of its own in both games: the actor that stands in it. */
export interface BossLair {
    actorId: number;
}

export interface LairScene {
    game: ZeldaGame;
    locationId: string;
    sceneNum: number;
    actors: ReadonlyMap<number, readonly ActorSpawn[]>;
}

const labelIn = (game: ZeldaGame) => (game === 'oot' ? getOotEnemyLabel : getMmEnemyLabel);

/** The name of every boss with a lair, as its pin and its live dot carry it. */
export function bossNames(game: ZeldaGame): ReadonlySet<string> {
    const lairs: readonly BossLair[] = Object.values(game === 'oot' ? OOT_BOSS_LAIRS : MM_BOSS_LAIRS);
    const name = ({ actorId }: BossLair): string => {
        const label = labelIn(game)(actorId, 0);
        guardNotNull(label, `boss ${actorId} has no name`);
        return label;
    };
    return new Set(lairs.map(name));
}

/** The boss's pin where the lair's own actor list puts it; none anywhere but in a lair. */
export function bossPins({ game, locationId, sceneNum, actors }: LairScene): MapLandmark[] {
    const lairs: Readonly<Record<string, BossLair>> = game === 'oot' ? OOT_BOSS_LAIRS : MM_BOSS_LAIRS;
    const lair = Object.hasOwn(lairs, locationId) ? lairs[locationId] : undefined;
    if (!lair) return [];
    const idOf = (a: ActorSpawn) => (game === 'mm' ? a.id & MM_ACTOR_ID_MASK : a.id);
    const placed = [...actors].flatMap(([room, list]) =>
        list.filter(a => idOf(a) === lair.actorId).map(a => ({ room, a })),
    );
    const [one] = placed;
    if (!one || placed.length > 1) throw new Error(`${locationId} lists its boss ${placed.length} times`);
    const { room, a } = one;
    const label = labelIn(game)(lair.actorId, a.params);
    if (label === null) throw new Error(`${locationId}'s boss has no name`);
    const status = game === 'oot' ? ootBossStatus(locationId, { scene: sceneNum, room }) : mmBossStatus(locationId);
    return [
        {
            id: 'boss',
            label,
            world: [roundTo(a.x, 1), roundTo(a.y, 1), roundTo(a.z, 1)],
            kind: 'poi',
            cell: cellId([room]),
            ...status,
        },
    ];
}
