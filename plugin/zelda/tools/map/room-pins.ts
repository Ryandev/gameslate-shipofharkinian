import type { MapLandmark } from '@mabelguide/sdk';
import type { ZeldaGame } from '../icons.js';
import {
    MM_CHEST_GI_LABELS,
    MM_ENEMY_ACTOR_LABELS,
    MM_NPC_ACTOR_LABELS,
    OOT_CHEST_GI_LABELS,
    OOT_ENEMY_ACTOR_LABELS,
    OOT_NPC_ACTOR_LABELS,
} from '../data/actor-labels.js';
import type { ChestLabel } from '../data/specs.js';
import { findMmNpcParamLabel } from '../../../2ship2harkinian/actors.js';
import { findOotNpcParamLabel } from '../../../ship-of-harkinian/actors.js';
import {
    cellId,
    gsCollectedBy,
    mmChestCollectedBy,
    MM_COMPASS_BIT,
    MM_DUNGEON_MAP_BIT,
    mmDungeonItemChestBy,
    mmLastingChestCollectedBy,
    MM_SAVED_COLLECT_FLAGS,
    mmKeeseLabel,
    ootChestCollectedBy,
    ootKeeseLabel,
} from '../../live.js';
import { roundTo } from './affine.js';
import { mmEnemyGoneWhen, ootEnemyGoneWhen } from './enemy-gone.js';
import { mmCollectible } from './mm-collectibles.js';
import type { MmCollectible } from './mm-collectibles.js';
import { MM_ACTOR_ID_MASK } from './scene-commands.js';
import type { ActorSpawn } from './scene-commands.js';

/* Map pins for the chests, Gold Skulltulas, enemies and NPCs spawned in a layer's rooms. */

interface ActorPin extends ChestLabel {
    spoilerFree: boolean;
    chestFlag?: number;
    gsFlag?: { index: number; mask: number };
    /** an MM fairy's or token's pin id and condition, in its scene */
    tracked?: MmCollectible['tracked'];
}

const OOT_EN_BOX = 0x000a;
const OOT_EN_SW = 0x0095;
const OOT_EN_FIREFLY = 0x0013;
const OOT_EN_ZF = 0x0025;
const OOT_EN_ZL3 = 0x0179;
const OOT_EN_RD = 0x0090;
const OOT_EN_WF = 0x01af;
const OOT_EN_AM = 0x0054;
const MM_OBJ_WARPSTONE = 0x0223;
const MM_EN_BOX = 0x0006;
const MM_EN_FIREFLY = 0x000c;
/** The scene whose two rupee chests get their own names. */
const MM_SOUTH_CLOCK_TOWN_SCENE = 'Z2_CLOCKTOWER';

/** Pins this close (px) to the canvas edge are left off. */
export const PIN_MARGIN = 22;
const CREATURE_DEDUP_DIST = 24;
const OBJECT_DEDUP_DIST = 16;

const enemy = (label: string): ActorPin => ({ label, kind: 'enemy', spoilerFree: false });
const npc = (label: string): ActorPin => ({ label, kind: 'npc', spoilerFree: true });

/* a chest whose item the table doesn't name (rupees, hearts, ammo) is still a check with a flag */
const UNNAMED_CHEST: ChestLabel = { label: 'Chest', kind: 'poi' };

function chest(labels: ReadonlyMap<number, ChestLabel>, params: number): ActorPin {
    const found = labels.get((params >> 5) & 0x7f) ?? UNNAMED_CHEST;
    return { ...found, spoilerFree: false, chestFlag: params & 0x1f };
}

function goldSkulltula(params: number): ActorPin {
    /* the token flag (EnSw): gsFlags byte ((params & 0x1F00) >> 8) - 1, bit params & 0xFF */
    const area = ((params & 0x1f00) >> 8) - 1;
    const pin: ActorPin = { label: 'Gold Skulltula', kind: 'poi', spoilerFree: false };
    if (area >= 0 && params & 0xff) pin.gsFlag = { index: area, mask: params & 0xff };
    return pin;
}

function fromTables(
    aid: number,
    enemies: ReadonlyMap<number, string>,
    npcs: ReadonlyMap<number, string>,
): ActorPin | undefined {
    const e = enemies.get(aid);
    if (e !== undefined) return enemy(e);
    const n = npcs.get(aid);
    return n === undefined ? undefined : npc(n);
}

function classifyOotActor(aid: number, params: number): ActorPin | undefined {
    switch (aid) {
        case OOT_EN_BOX:
            return chest(OOT_CHEST_GI_LABELS, params);
        case OOT_EN_SW:
            return params & 0xe000 ? goldSkulltula(params) : enemy('Skullwalltula');
        case OOT_EN_FIREFLY:
            return enemy(ootKeeseLabel(params));
        case OOT_EN_ZF:
            return enemy((params & 0xff) === 0xfe ? 'Dinolfos' : 'Lizalfos');
        case OOT_EN_RD:
            return enemy((params & 0xff) >= 0xfe ? 'Gibdo' : 'ReDead');
        case OOT_EN_WF:
            return enemy((params & 0xff) === 1 ? 'White Wolfos' : 'Wolfos');
        case OOT_EN_AM:
            /* params 0 is the movable statue; anything else is a hostile Armos */
            return params !== 0 ? enemy('Armos') : undefined;
        case OOT_EN_ZL3:
            /* one in each room of the falling tower, for she runs with Link: she is where the live one is (OOT-203) */
            return undefined;
        default: {
            const byParams = findOotNpcParamLabel(aid, params);
            if (byParams !== undefined) return npc(byParams);
            return fromTables(aid, OOT_ENEMY_ACTOR_LABELS, OOT_NPC_ACTOR_LABELS);
        }
    }
}

/* South Clock Town's two rupee chests share item ids with others, so they get their own names */
const CLOCKTOWER_CHESTS = new Map<number, string>([
    [0x04, 'Red Rupee Chest (Straw Roof)'],
    [0x05, 'Purple Rupee Chest (Festival Tower)'],
]);

/* the items a chest gives once ever, their chest's lasting flag in its x rotation (EnBox_Init) */
const GI_HEART_PIECE = 0x0c;
const GI_BOTTLE = 0x5a;
const PLAIN_ROT_X = 0x4000;
const LASTING_FLAG_SHIFT = 7;

/* what a temple's chest gives that the Song of Time leaves: its bit among the temple's items */
const KEPT_DUNGEON_ITEMS = new Map([
    [0x3e, MM_DUNGEON_MAP_BIT],
    [0x3f, MM_COMPASS_BIT],
]);

function lastingChest({ id, rotX, params }: ActorSpawn): Pick<ActorPin, 'tracked'> {
    const item = (params >> 5) & 0x7f;
    const kept = KEPT_DUNGEON_ITEMS.get(item);
    if (kept !== undefined) {
        const chestFlag = params & 0x1f;
        return {
            tracked: scene => ({
                id: `chest_${chestFlag}`,
                collectedBy: mmDungeonItemChestBy(scene, chestFlag, kept),
            }),
        };
    }
    const lasting = (rotX >> LASTING_FLAG_SHIFT) & 0x7f;
    if (item !== GI_HEART_PIECE && item !== GI_BOTTLE) return {};
    if ((id & PLAIN_ROT_X) === 0 || lasting === 0 || lasting >= MM_SAVED_COLLECT_FLAGS) return {};
    const flag = params & 0x1f;
    return {
        tracked: scene => ({
            id: `chest_${flag}`,
            collectedBy: mmLastingChestCollectedBy(scene, flag, lasting),
        }),
    };
}

function classifyMmChest(sceneKey: string, a: ActorSpawn): ActorPin {
    const { params } = a;
    const special =
        sceneKey === MM_SOUTH_CLOCK_TOWN_SCENE
            ? CLOCKTOWER_CHESTS.get((params >> 5) & 0x7f)
            : undefined;
    if (special === undefined) return { ...chest(MM_CHEST_GI_LABELS, params), ...lastingChest(a) };
    return { label: special, kind: 'poi', spoilerFree: false, chestFlag: params & 0x1f };
}

function classifyMmActor(sceneKey: string, a: ActorSpawn): ActorPin | undefined {
    const aid = a.id & MM_ACTOR_ID_MASK;
    const { params } = a;
    const collectible = mmCollectible(aid, a);
    if (collectible) return { ...collectible, kind: 'poi', spoilerFree: false };
    switch (aid) {
        case MM_OBJ_WARPSTONE:
            return { label: 'Owl Statue', kind: 'entry', spoilerFree: true };
        case MM_EN_BOX:
            return classifyMmChest(sceneKey, a);
        case MM_EN_FIREFLY:
            return enemy(mmKeeseLabel(params));
        default: {
            const byParams = findMmNpcParamLabel(aid, params);
            if (byParams !== undefined) return npc(byParams);
            return fromTables(aid, MM_ENEMY_ACTOR_LABELS, MM_NPC_ACTOR_LABELS);
        }
    }
}

export function classifyActor(
    game: ZeldaGame,
    sceneKey: string,
    actor: ActorSpawn,
): ActorPin | undefined {
    return game === 'oot'
        ? classifyOotActor(actor.id, actor.params)
        : classifyMmActor(sceneKey, actor);
}

/** A pin and the rooms whose actor lists hold it: an actor by a door is often in both rooms' lists. */
interface RoomPin {
    pin: MapLandmark;
    rooms: Set<number>;
}

export interface RoomPinsInput {
    game: ZeldaGame;
    sceneKey: string;
    /** the scene number its chest flags belong to (`getSceneNumber`) */
    sceneNum: number;
    /** each room's actor list */
    actors: ReadonlyMap<number, readonly ActorSpawn[]>;
    /** each room's actors in its other setups (`SceneData.otherSetupActors`) */
    otherSetupActors: ReadonlyMap<number, readonly ActorSpawn[]>;
    rooms: readonly number[];
    /** the map hides rooms, so an enemy above another of its kind, maybe in another room, is its own */
    hidesRooms: boolean;
    inBounds: (wx: number, wz: number, margin: number) => boolean;
}

/** The pin already placed with this label within `dist` (pins hold rounded positions), at any height unless told. */
const findDuplicate = (
    pins: readonly RoomPin[],
    label: string,
    a: ActorSpawn,
    { dist, byHeight }: { dist: number; byHeight: boolean },
) =>
    pins.find(({ pin }) => {
        const dy = byHeight ? a.y - pin.world[1] : 0;
        return pin.label === label && Math.hypot(a.x - pin.world[0], dy, a.z - pin.world[2]) < dist;
    });

/*
 * A chest's or token's pin is known by its flag, so the check notes (built from Ship of
 * Harkinian's own source, which knows flags, not actor lists) can name it; a second actor with
 * the same flag on one map keeps a unique id.
 */
function trackedPin(
    { game, sceneNum }: Pick<RoomPinsInput, 'game' | 'sceneNum'>,
    { chestFlag, gsFlag, tracked }: ActorPin,
): Pick<MapLandmark, 'id' | 'collectedBy'> | undefined {
    if (tracked !== undefined) return tracked(sceneNum);
    if (chestFlag !== undefined) {
        const collectedBy =
            game === 'oot'
                ? ootChestCollectedBy(sceneNum, chestFlag)
                : mmChestCollectedBy(sceneNum, chestFlag);
        return { id: `chest_${chestFlag}`, collectedBy };
    }
    if (gsFlag !== undefined) {
        return {
            id: `gs_${gsFlag.index}_${gsFlag.mask}`,
            collectedBy: gsCollectedBy(gsFlag.index, gsFlag.mask),
        };
    }
    return undefined;
}

function mainSetupPins(input: RoomPinsInput): RoomPin[] {
    const { game, sceneKey, actors, rooms, inBounds } = input;
    const enemyGoneWhen = game === 'oot' ? ootEnemyGoneWhen : mmEnemyGoneWhen;
    const pins: RoomPin[] = [];
    for (const r of rooms) {
        (actors.get(r) ?? []).forEach((a, idx) => {
            if (!inBounds(a.x, a.z, PIN_MARGIN)) return;
            const actor = classifyActor(game, sceneKey, a);
            if (!actor) return;
            const { label, kind } = actor;
            const dist =
                kind === 'enemy' || kind === 'npc' ? CREATURE_DEDUP_DIST : OBJECT_DEDUP_DIST;
            const actorId = `act_r${r}_${idx}`;
            const tracked = trackedPin(input, actor);
            const taken = tracked !== undefined && pins.some(p => p.pin.id === tracked.id);
            /* a flag of its own is a find of its own, however near the last one */
            const same = tracked === undefined || taken ? findDuplicate(pins, label, a, { dist, byHeight: input.hidesRooms }) : undefined;
            if (same) {
                same.rooms.add(r);
                return;
            }
            const goneWhen = kind === 'enemy' ? enemyGoneWhen(input.sceneNum, r, a) : undefined;
            const pin: MapLandmark = {
                id: tracked === undefined ? actorId : taken ? `${tracked.id}_${actorId}` : tracked.id,
                ...pinBody(actor, a),
                ...(tracked ? { collectedBy: tracked.collectedBy } : {}),
                ...(goneWhen ? { hiddenWhen: goneWhen } : {}),
            };
            pins.push({ pin, rooms: new Set([r]) });
        });
    }
    return pins;
}

const pinBody = ({ label, kind, spoilerFree }: ActorPin, a: ActorSpawn) => ({
    label,
    world: [roundTo(a.x, 1), roundTo(a.y, 1), roundTo(a.z, 1)] satisfies MapLandmark['world'],
    kind,
    spoilerFree,
});

/*
 * Only the chests and tokens of the other setups (OoT's night and adult ones) are pinned: they
 * are checks the player can still find, known by their flag. Their enemies and NPCs belong to
 * another age or time of day, so they stay off. A flag already pinned is the same check, seen from
 * this room too.
 */
function otherSetupPins(input: RoomPinsInput, pins: readonly RoomPin[]): RoomPin[] {
    const { game, sceneKey, otherSetupActors, rooms, inBounds } = input;
    const byId = new Map(pins.map(p => [p.pin.id, p]));
    const out: RoomPin[] = [];
    for (const r of rooms) {
        for (const a of otherSetupActors.get(r) ?? []) {
            const actor = inBounds(a.x, a.z, PIN_MARGIN) && classifyActor(game, sceneKey, a);
            const tracked = actor ? trackedPin(input, actor) : undefined;
            if (!actor || !tracked) continue;
            const same = byId.get(tracked.id);
            if (same) {
                same.rooms.add(r);
                /* Gerudo's Fortress, as the child has it, holds something else in the Piece of Heart's chest */
                if (actor.kind === 'objective' && same.pin.kind === 'poi') Object.assign(same.pin, pinBody(actor, a));
                continue;
            }
            const pin = { id: tracked.id, ...pinBody(actor, a), collectedBy: tracked.collectedBy };
            const placed: RoomPin = { pin, rooms: new Set([r]) };
            byId.set(tracked.id, placed);
            out.push(placed);
        }
    }
    return out;
}

/** Each pin names the cell of the rooms that list it; `pinOnLayer` keeps it where the map hides rooms. */
export function roomPins(input: RoomPinsInput): MapLandmark[] {
    const pins = mainSetupPins(input);
    return [...pins, ...otherSetupPins(input, pins)].map(({ pin, rooms }) => ({
        ...pin,
        cell: cellId([...rooms].sort((a, b) => a - b)),
    }));
}
