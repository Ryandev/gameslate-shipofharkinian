import type { ObjectNotesLayout } from './enemy-health.js';

/*
 * A port's notes of each actor's full health, for tests, laid out in memory as the ports' C++ map
 * does (libstdc++'s unordered_map): every node on one list, each bucket pointing at the node before
 * its first, and the list's head standing in for a node.
 */
export interface FakeNote {
    object: bigint;
    value: number;
    /** another kind of note than the full health */
    noteId?: number;
}

const FULL_HEALTH_ID = 7;

export function fakeNotes(layout: ObjectNotesLayout, notes: readonly FakeNote[], bucketCount = 13) {
    const moduleBase = 0x55_0000_0000n;
    const table = 0x7000_0000n;
    const nodeAt = (i: number) => 0x7100_0000n + BigInt(i) * 0x40n;
    const instance = moduleBase + BigInt(layout.instance);
    const count = BigInt(bucketCount);

    const hashed = notes.map(n => ({ ...n, id: n.noteId ?? FULL_HEALTH_ID })).map(n => ({
        ...n,
        hash: n.object ^ (BigInt(n.id) << 1n),
    }));
    /* a bucket's nodes are next to each other on the list */
    const list = hashed.sort((a, b) => Number((a.hash % count) - (b.hash % count)));

    const blocks = new Map<bigint, Uint8Array>();
    const block = (at: bigint, bytes: number) => {
        const mem = new Uint8Array(bytes);
        blocks.set(at, mem);
        return new DataView(mem.buffer);
    };
    block(moduleBase + BigInt(layout.maximumHealthId), 4).setUint32(0, FULL_HEALTH_ID, true);
    const head = block(instance, 0x28);
    head.setBigUint64(0x08, table, true);
    head.setBigUint64(0x10, count, true);
    if (list.length) head.setBigUint64(0x18, nodeAt(0), true);
    head.setBigUint64(0x20, BigInt(list.length), true);
    const buckets = block(table, bucketCount * 8);
    for (const [i, n] of list.entries()) {
        const node = block(nodeAt(i), 0x30);
        node.setBigUint64(0x00, i + 1 < list.length ? nodeAt(i + 1) : 0n, true);
        node.setBigUint64(0x08, n.object, true);
        node.setUint32(0x10, n.id, true);
        node.setBigUint64(0x18, 0xc0de_c0den, true);
        node.setUint8(0x20, n.value);
        node.setBigUint64(0x28, n.hash, true);
        const bucket = n.hash % count;
        if (i === 0 || (list[i - 1]?.hash ?? 0n) % count !== bucket)
            buckets.setBigUint64(Number(bucket) * 8, i === 0 ? instance + 0x18n : nodeAt(i - 1), true);
    }
    const read = (at: bigint, bytes: number): Uint8Array | null => {
        for (const [start, mem] of blocks)
            if (at >= start && at + BigInt(bytes) <= start + BigInt(mem.length))
                return mem.slice(Number(at - start), Number(at - start) + bytes);
        return null;
    };
    return { moduleBase, read };
}
