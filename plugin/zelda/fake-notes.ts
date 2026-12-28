import type { ObjectNotesLayout } from './enemy-health.js';

/*
 * A port's notes of each actor's full health, for tests, laid out in memory as its C++ library's
 * unordered_map does, written apart from the reader.
 */
export interface FakeNote {
    object: bigint;
    value: number;
    /** another kind of note than the full health */
    noteId?: number;
}

const FULL_HEALTH_ID = 7;

const MODULE_BASE = 0x55_0000_0000n;
const TABLE = 0x7000_0000n;
const nodeAt = (i: number) => 0x7100_0000n + BigInt(i) * 0x100n;

type Listed = FakeNote & { id: number; slot: number };
type Block = (at: bigint, bytes: number) => DataView;

/** libstdc++: every node on one list, each bucket pointing at the node before its first, and the list's
 * head standing in for a node. */
function writeGnu(block: Block, instance: bigint, list: readonly Listed[], bucketCount: number) {
    const hashOf = (n: Listed) => n.object ^ (BigInt(n.id) << 1n);
    const head = block(instance, 0x28);
    head.setBigUint64(0x08, TABLE, true);
    head.setBigUint64(0x10, BigInt(bucketCount), true);
    if (list.length) head.setBigUint64(0x18, nodeAt(0), true);
    head.setBigUint64(0x20, BigInt(list.length), true);
    const buckets = block(TABLE, bucketCount * 8);
    for (const [i, n] of list.entries()) {
        const node = block(nodeAt(i), 0x30);
        node.setBigUint64(0x00, i + 1 < list.length ? nodeAt(i + 1) : 0n, true);
        node.setBigUint64(0x08, n.object, true);
        node.setUint32(0x10, n.id, true);
        node.setBigUint64(0x18, 0xc0de_c0den, true);
        node.setUint8(0x20, n.value);
        node.setBigUint64(0x28, hashOf(n), true);
        if (list[i - 1]?.slot !== n.slot)
            buckets.setBigUint64(n.slot * 8, i === 0 ? instance + 0x18n : nodeAt(i - 1), true);
    }
}

/** MSVC: a ring of nodes closed by one that holds nothing, each bucket naming its first and last, and an
 * empty one that closing node twice. */
function writeMsvc(block: Block, instance: bigint, list: readonly Listed[], bucketCount: number) {
    const end = 0x7200_0000n;
    const at = (i: number) => (i < 0 || i >= list.length ? end : nodeAt(i));
    const head = block(instance, 0x48);
    head.setFloat32(0x08, 1, true);
    head.setBigUint64(0x10, end, true);
    head.setBigUint64(0x18, BigInt(list.length), true);
    head.setBigUint64(0x20, TABLE, true);
    head.setBigUint64(0x28, TABLE + BigInt(bucketCount * 16), true);
    head.setBigUint64(0x30, TABLE + BigInt(bucketCount * 16), true);
    head.setBigUint64(0x38, BigInt(bucketCount - 1), true);
    head.setBigUint64(0x40, BigInt(bucketCount), true);
    const ring = block(end, 0x60);
    ring.setBigUint64(0x00, at(0), true);
    ring.setBigUint64(0x08, at(list.length - 1), true);
    const buckets = block(TABLE, bucketCount * 16);
    for (let i = 0; i < bucketCount * 2; i++) buckets.setBigUint64(i * 8, end, true);
    for (const [i, n] of list.entries()) {
        const node = block(nodeAt(i), 0x60);
        node.setBigUint64(0x00, at(i + 1), true);
        node.setBigUint64(0x08, at(i - 1), true);
        node.setBigUint64(0x10, n.object, true);
        node.setUint32(0x18, n.id, true);
        node.setUint8(0x20, n.value);
        node.setBigUint64(0x58, 0xc0de_c0den, true);
        if (list[i - 1]?.slot !== n.slot) buckets.setBigUint64(n.slot * 16, nodeAt(i), true);
        if (list[i + 1]?.slot !== n.slot) buckets.setBigUint64(n.slot * 16 + 8, nodeAt(i), true);
    }
}

/** 64-bit FNV-1a of the little-endian bytes, as MSVC's std::hash takes a pointer or a number */
function fnv(write: (v: DataView) => void, size: number): bigint {
    const bytes = new Uint8Array(size);
    write(new DataView(bytes.buffer));
    return bytes.reduce((h, b) => ((h ^ BigInt(b)) * 1099511628211n) % 2n ** 64n, 14695981039346656037n);
}

/** `bucketCount` is a power of two for MSVC's */
export function fakeNotes(layout: ObjectNotesLayout, notes: readonly FakeNote[], bucketCount = layout.library === 'msvc' ? 16 : 13) {
    const isMsvc = layout.library === 'msvc';
    const slotOf = (object: bigint, id: number) =>
        isMsvc
            ? (fnv(v => v.setBigUint64(0, object, true), 8) ^ (fnv(v => v.setUint32(0, id, true), 4) * 2n)) % BigInt(bucketCount)
            : (object ^ (BigInt(id) << 1n)) % BigInt(bucketCount);
    /* a bucket's nodes are next to each other on the list */
    const list = notes
        .map(n => ({ ...n, id: n.noteId ?? FULL_HEALTH_ID }))
        .map(n => ({ ...n, slot: Number(slotOf(n.object, n.id)) }))
        .sort((a, b) => a.slot - b.slot);

    const blocks = new Map<bigint, Uint8Array>();
    const block: Block = (at, bytes) => {
        const mem = new Uint8Array(bytes);
        blocks.set(at, mem);
        return new DataView(mem.buffer);
    };
    block(MODULE_BASE + BigInt(layout.maximumHealthId), 4).setUint32(0, FULL_HEALTH_ID, true);
    (isMsvc ? writeMsvc : writeGnu)(block, MODULE_BASE + BigInt(layout.instance), list, bucketCount);
    const read = (at: bigint, bytes: number): Uint8Array | null => {
        for (const [start, mem] of blocks)
            if (at >= start && at + BigInt(bytes) <= start + BigInt(mem.length))
                return mem.slice(Number(at - start), Number(at - start) + bytes);
        return null;
    };
    return { moduleBase: MODULE_BASE, read };
}
