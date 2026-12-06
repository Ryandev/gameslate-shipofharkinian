import { describe, expect, it } from 'vitest';
import { actorModel, transform } from './model.js';
import type { O2rArchive } from './o2r.js';

/* more than the sandbox's 65535 call arguments: a spread over these would fail there */
const MANY = 300_000;
const HEADER = 64;
const DIR = 'objects/object_big';
const DL = `${DIR}/gBodyDL`;

/* a resource: a 64-byte header with its magic at +4, then the body */
function resource(magic: string, body: Uint8Array): Uint8Array {
    const raw = new Uint8Array(HEADER + body.length);
    raw.set(Buffer.from(magic, 'latin1'), 4);
    raw.set(body, HEADER);
    return raw;
}

/* OSKL: a limb count at +11, then each limb path behind a u32 length */
function skeleton(limbPath: string): Uint8Array {
    const body = new Uint8Array(19 + limbPath.length);
    const view = new DataView(body.buffer);
    view.setUint32(11, 1, true);
    view.setUint32(15, limbPath.length, true);
    body.set(Buffer.from(limbPath, 'latin1'), 19);
    return resource('LKSO', body);
}

/* OSLB: the display list's path, then joint xyz and child/sibling (none) in the last 8 bytes */
function limb(): Uint8Array {
    const body = new Uint8Array(DL.length + 8);
    body.set(Buffer.from(DL, 'latin1'));
    body.fill(255, DL.length + 6);
    return resource('BLSO', body);
}

/* OANM type 0: one datum, then `joints` joints whose three indices all point at it, or past it
 * at index `badIndex` */
function animation(joints: number, datum: number, badIndex?: number): Uint8Array {
    const body = new Uint8Array(16 + joints * 6);
    const view = new DataView(body.buffer);
    view.setUint32(6, 1, true);
    view.setInt16(10, datum, true);
    view.setUint32(12, joints, true);
    if (badIndex !== undefined) view.setUint16(16 + badIndex * 2, 1, true);
    return resource('MNAO', body);
}

/* `raw` with the u32 at body offset `at` set to `value` */
function withU32(raw: Uint8Array, at: number, value: number): Uint8Array {
    const out = raw.slice();
    new DataView(out.buffer).setUint32(HEADER + at, value, true);
    return out;
}

function archive(files: Record<string, Uint8Array>): O2rArchive {
    const fake = {
        paths: () => Object.keys(files),
        has: (p: string) => p in files,
        read: (p: string) => files[p],
    };
    return fake as unknown as O2rArchive;
}

describe('actorModel', () => {
    it(`reads a limb path of ${MANY} bytes`, () => {
        const limbPath = `${DIR}/${'L'.repeat(MANY)}Limb`;
        const base = archive({
            [`${DIR}/gSkel`]: skeleton(limbPath),
            [limbPath]: limb(),
            [DL]: resource('TLDO', new Uint8Array()),
        });
        expect(actorModel(base, 'object_big', null, 'oot')?.calls.map(c => c.dl)).toEqual([DL]);
    });

    const LIMB = `${DIR}/gBodyLimb`;
    const posedBy = (anim: Uint8Array | undefined) => {
        const files: Record<string, Uint8Array> = {
            [`${DIR}/gSkel`]: skeleton(LIMB),
            [LIMB]: limb(),
            [DL]: resource('TLDO', new Uint8Array()),
        };
        if (anim) files[`${DIR}/gIdleAnim`] = anim;
        const calls = actorModel(archive(files), 'object_big', null, 'oot')?.calls ?? [];
        expect(calls.map(c => c.dl)).toEqual([DL]);
        /* the root limb sits at the pose's root translation (all three read from the one datum) */
        return calls.map(c => transform(c.matrix, 0, 0, 0));
    };

    it(`poses from an idle animation of ${MANY} joint indices`, () => {
        expect(posedBy(animation(MANY / 3, 100))).toEqual([[100, 100, 100]]);
    });

    it.each([
        ['the last joint', MANY - 1],
        /* joint 2's x: the first index past the one limb's pose */
        ['the first unposed joint', 6],
    ])('poses past a stray index in %s, which the pose never reads', (_, badIndex) => {
        expect(posedBy(animation(MANY / 3, 100, badIndex))).toEqual([[100, 100, 100]]);
    });

    it.each<[string, Uint8Array | undefined]>([
        ['no animation', undefined],
        ["another type's animation (Link's)", resource('MNAO', Uint8Array.of(1, 0, 0, 0))],
    ])('keeps the bind pose with %s', (_, anim) => {
        expect(posedBy(anim)).toEqual([[0, 0, 0]]);
    });

    it.each<[string, Uint8Array, string]>([
        ["an index past its values in the root's joint", animation(3, 100, 0), 'index 1 of 1 values'],
        /* joint 1's z: the last index the one limb's pose reads */
        ['an index past its values in the last posed joint', animation(3, 100, 5), 'index 1 of 1 values'],
        ['values past its end', withU32(animation(1, 100), 6, 1000), '1000 values'],
        ['no joints', animation(0, 100), '0 joints'],
        ['joints past its end', animation(1, 100).subarray(0, HEADER + 18), '1 joints'],
        ['too short for its fields', resource('MNAO', new Uint8Array(8)), '8 bytes'],
        ['too short for its type', resource('MNAO', new Uint8Array(2)), '2 bytes'],
    ])('refuses a damaged animation: %s', (_, anim, what) => {
        expect(() => posedBy(anim)).toThrow(`${DIR}/gIdleAnim: damaged animation (${what})`);
    });

    it("refuses an animation it listed but can't read", () => {
        const files: Record<string, Uint8Array> = {
            [`${DIR}/gIdleAnim`]: animation(1, 100),
            [`${DIR}/gSkel`]: skeleton(LIMB),
            [LIMB]: limb(),
        };
        let animReads = 0;
        const flaky = {
            paths: () => Object.keys(files),
            has: (p: string) => p in files,
            /* the first read (for its magic) works, the next one fails */
            read: (p: string) =>
                p === `${DIR}/gIdleAnim` && animReads++ > 0 ? undefined : files[p],
        };
        expect(() =>
            actorModel(flaky as unknown as O2rArchive, 'object_big', null, 'oot'),
        ).toThrow(`${DIR}/gIdleAnim is listed but can't be read`);
    });
});
