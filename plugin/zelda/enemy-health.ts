/*
 * Live enemies' health in the two Zelda ports. The actor struct holds only what is left
 * (colChkInfo.health); the full amount is the port's own note of it. Both ports keep one per actor
 * (ActorMaximumHealth, for their own health bars), written straight after the actor's Init, so
 * it is right for an enemy already hurt when the app connects, and wrong (the default 8) for one
 * whose code sets its health later: that one's rule gives the number itself.
 *
 * The notes sit in ObjectExtension's std::unordered_map<pair<object, note id>, any>. Its layout is
 * the compiler's library's, read from the supported programs' own code (the packs' READMEs, Builds).
 */
import type { EnemyActor } from '@mabelguide/sdk';
import type { GameMemory } from '@mabelguide/sdk/plugin';
import { MIN_HEAP_POINTER, type ListedActor } from './live.js';

/** Where one program keeps its notes: from the start of the program in memory. */
export interface ObjectNotesLayout {
    /** ObjectExtension's one instance */
    instance: number;
    /** the id ActorMaximumHealth was given as the program started */
    maximumHealthId: number;
    /** the C++ library it was built with, whose map this is */
    library: 'libstdc++' | 'msvc';
}

/* past this many nodes in one bucket the read is garbage: the map grows before one holds more than a few */
const MAX_CHAIN = 64;

/** A read that failed: the sample is dropped. */
export const UNREAD = Symbol('unread');

/** What these reads need of the game's memory; a `SampleMemory` is one too */
type HealthMemory = Pick<GameMemory, 'moduleBase' | 'read'>;

type FullHealthOf = (actorAt: bigint) => number | undefined | typeof UNREAD;
/** Opens a program's map of notes, to find those of one id; null when it can't be read. */
type OpenNotes = (reader: HealthMemory, instanceAt: bigint, id: number) => FullHealthOf | null;

/* ObjectExtension: a counter, then the map's table, table length and first node */
const GNU_MAP = { buckets: 0x08, bucketCount: 0x10, bytes: 0x18 };
/* a node: the next one, the object, the note's id, then the note (the std::any's own manager is at
 * 0x18) and the key's hash */
const GNU_NODE = { next: 0x00, object: 0x08, noteId: 0x10, value: 0x20, hash: 0x28, bytes: 0x30 };

const openGnuNotes: OpenNotes = (reader, instanceAt, id) => {
    const header = reader.read(instanceAt, GNU_MAP.bytes);
    if (!header) return null;
    const buckets = header.readBigUInt64LE(GNU_MAP.buckets);
    const bucketCount = header.readBigUInt64LE(GNU_MAP.bucketCount);
    /* a map always has a table, if only of one bucket */
    if (buckets <= MIN_HEAP_POINTER || bucketCount === 0n) return null;

    const pointerAt = (at: bigint) => reader.read(at, 8)?.readBigUInt64LE(0);
    return actorAt => {
        const bucket = (actorAt ^ (BigInt(id) << 1n)) % bucketCount;
        /* a bucket points at the node before its first */
        const before = pointerAt(buckets + bucket * 8n);
        if (before === undefined) return UNREAD;
        if (before === 0n) return undefined;
        let at = pointerAt(before + BigInt(GNU_NODE.next));
        for (let step = 0; step < MAX_CHAIN; step++) {
            if (at === undefined) return UNREAD;
            if (at === 0n) return undefined;
            const node = reader.read(at, GNU_NODE.bytes);
            if (!node) return UNREAD;
            /* the bucket ends where the next one's nodes begin */
            if (node.readBigUInt64LE(GNU_NODE.hash) % bucketCount !== bucket) return undefined;
            if (node.readBigUInt64LE(GNU_NODE.object) === actorAt && node.readUInt32LE(GNU_NODE.noteId) === id)
                return node.readUInt8(GNU_NODE.value);
            at = node.readBigUInt64LE(GNU_NODE.next);
        }
        return UNREAD;
    };
};

/* ObjectExtension: a counter, then the map: its list, its table, and the table's length less one (the
 * length is a power of two) */
const MSVC_MAP = { buckets: 0x20, mask: 0x38, bytes: 0x40 };
/* a bucket: its first and last nodes; an empty one names the node that closes the list, twice */
const MSVC_BUCKET = { first: 0x00, last: 0x08, bytes: 0x10 };
/* a node: the next and the one before, the object, the note's id, then the note */
const MSVC_NODE = { previous: 0x08, object: 0x10, noteId: 0x18, value: 0x20, bytes: 0x28 };

/** std::hash as MSVC's library has it, 64-bit FNV-1a over a value's bytes, lowest first: its low 32 bits,
 * which come from the low 32 bits of each step alone, and pick the bucket (numbers: a BigInt step is slow
 * in the sandbox). */
function fnv1aLow(value: bigint, bytes: number): number {
    let hash = 0x8422_2325;
    for (let at = 0; at < bytes; at += 4) {
        const word = Number((value >> BigInt(at * 8)) & 0xffff_ffffn);
        for (let bit = 0; bit < 32; bit += 8) hash = Math.imul(hash ^ ((word >>> bit) & 0xff), 0x1b3);
    }
    return hash;
}

const openMsvcNotes: OpenNotes = (reader, instanceAt, id) => {
    const header = reader.read(instanceAt, MSVC_MAP.bytes);
    if (!header) return null;
    const buckets = header.readBigUInt64LE(MSVC_MAP.buckets);
    /* never 0: the table starts at eight buckets, and only grows */
    const mask = header.readUInt32LE(MSVC_MAP.mask);
    if (buckets <= MIN_HEAP_POINTER || mask === 0) return null;
    const idHash = fnv1aLow(BigInt(id), 4) << 1;

    return actorAt => {
        const slot = ((fnv1aLow(actorAt, 8) ^ idHash) & mask) >>> 0;
        const bucket = reader.read(buckets + BigInt(slot * MSVC_BUCKET.bytes), MSVC_BUCKET.bytes);
        if (!bucket) return UNREAD;
        const first = bucket.readBigUInt64LE(MSVC_BUCKET.first);
        let at = bucket.readBigUInt64LE(MSVC_BUCKET.last);
        for (let step = 0; step < MAX_CHAIN; step++) {
            const node = reader.read(at, MSVC_NODE.bytes);
            if (!node) return UNREAD;
            if (node.readBigUInt64LE(MSVC_NODE.object) === actorAt && node.readUInt32LE(MSVC_NODE.noteId) === id)
                return node.readUInt8(MSVC_NODE.value);
            if (at === first) return undefined;
            at = node.readBigUInt64LE(MSVC_NODE.previous);
        }
        return UNREAD;
    };
};

const OPEN: Record<ObjectNotesLayout['library'], OpenNotes> = { 'libstdc++': openGnuNotes, msvc: openMsvcNotes };

/** The full health the port noted for an actor; undefined when it noted none. */
export function recordedHealthReader(reader: HealthMemory, layout: ObjectNotesLayout): FullHealthOf | null {
    const id = reader.read(reader.moduleBase + BigInt(layout.maximumHealthId), 4)?.readUInt32LE(0);
    if (id === undefined) return null;
    return OPEN[layout.library](reader, reader.moduleBase + BigInt(layout.instance), id);
}

/** What a pack says of one enemy's health. */
export interface HealthRule {
    /** the full amount: the port's own note, or a number the actor's code sets every time */
    full: 'recorded' | number;
    /** the number its code sets, where the port notes some of these enemies only */
    ifUnrecorded?: number;
    /** a boss, marked as one until beaten */
    boss?: true;
    /** the fight ends with this much left, not at 0 */
    beatenAt?: number;
    /** where the actor keeps its own s16 count, when it isn't colChkInfo.health */
    ownCountAt?: number;
    /** its actor stays in the room once it is beaten: at 0, or no longer drawn, it isn't listed */
    leavesActor?: true;
}

/** An actor the player doesn't fight, though a fought one's id is on it: a tail, a trail, a shot, a
 * hand of a boss marked at its head, or what runs the fight. It isn't on the Map. */
export const NOT_FOUGHT = Symbol('not fought');

/** What one actor of an id that is several things is: its rule, null for one fought with no count of
 * its health to show, or not fought at all. */
export type FormRule = (enemy: FormOf) => HealthRule | null | typeof NOT_FOUGHT;
export type FormOf = Pick<ListedActor, 'params' | 'flags'> & { actor: Pick<ListedActor['actor'], 'y'> };

/** The live actors the player fights, by the same forms that decide their bars. */
export const foughtOnly = (
    enemies: readonly ListedActor[],
    forms: ReadonlyMap<number, FormRule>,
): ListedActor[] => enemies.filter(enemy => forms.get(enemy.id)?.(enemy) !== NOT_FOUGHT);

export interface EnemyHealthReader {
    /** colChkInfo.health in the actor */
    healthAt: number;
    /** the actor's init function, which the game clears once it has run: until then the actor holds
     * a default health, not its own */
    initAt: number;
    /** the actor's draw function, null while it isn't drawn */
    drawAt: number;
    notes: ObjectNotesLayout;
    /** null: this enemy's health isn't shown */
    ruleFor(enemy: ListedActor): HealthRule | null;
}

type EnemyHealth = Pick<EnemyActor, 'health' | 'boss'>;

/*
 * Nothing at 0: a beaten enemy, or one whose code never set an amount. No full amount when more
 * is left than it says (the rule doesn't fit this one), so no bar is drawn rather than a wrong one.
 * One never touched is at full, a full bar. A boss is marked as one from the moment the game has set him
 * up: he stands only in his own lair, where his fixed pin names him as Link comes in (`bossFaced`,
 * `mmBossStatus`), so the mark tells nothing that pin doesn't.
 */
export function enemyHealth(left: number, full: number | undefined, isBoss: boolean): EnemyHealth {
    if (left <= 0) return {};
    const health = full === undefined || full < left ? { left } : { left, full };
    return { health, ...(isBoss ? { boss: true } : {}) };
}

/** The enemies with their health, or null when a read of it failed. */
export function withHealth(
    reader: HealthMemory,
    enemies: readonly ListedActor[],
    how: EnemyHealthReader,
): EnemyActor[] | null {
    const recorded = recordedHealthReader(reader, how.notes);
    if (!recorded) return null;
    const out: EnemyActor[] = [];
    for (const enemy of enemies) {
        const { actor, at, bytes } = enemy;
        const isSetUp = bytes.readBigUInt64LE(how.initAt) === 0n;
        const rule = isSetUp ? how.ruleFor(enemy) : null;
        /* the parts of an enemy that joined up again stay in the room
         * undrawn with what they had left; a boss out of sight is still being fought */
        const isDrawn = bytes.readBigUInt64LE(how.drawAt) !== 0n;
        const isParked = !isDrawn && !rule?.boss;
        if (rule?.leavesActor && !isDrawn) continue;
        if (!rule || isParked) {
            out.push(actor);
            continue;
        }
        const left =
            rule.ownCountAt === undefined
                ? bytes.readInt8(how.healthAt)
                : reader.read(at + BigInt(rule.ownCountAt), 2)?.readInt16LE(0);
        const full = rule.full === 'recorded' ? recorded(at) : rule.full;
        if (left === undefined || full === UNREAD) return null;
        const isBeaten = left <= (rule.beatenAt ?? 0);
        if (isBeaten && rule.leavesActor) continue;
        const health = enemyHealth(left, full ?? rule.ifUnrecorded, rule.boss === true);
        out.push(isBeaten ? actor : { ...actor, ...health });
    }
    return out;
}
