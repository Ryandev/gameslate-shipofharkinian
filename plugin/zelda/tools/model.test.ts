import { describe, expect, it } from 'vitest';
import { actorModel } from './model.js';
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

/* OANM type 0: one datum (0), then `joints` joints whose three indices all point at it */
function animation(joints: number): Uint8Array {
    const body = new Uint8Array(16 + joints * 6);
    const view = new DataView(body.buffer);
    view.setUint32(6, 1, true);
    view.setUint32(12, joints, true);
    return resource('MNAO', body);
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

    it(`poses from an idle animation of ${MANY} joint indices`, () => {
        const limbPath = `${DIR}/gBodyLimb`;
        const base = archive({
            [`${DIR}/gIdleAnim`]: animation(MANY / 3),
            [`${DIR}/gSkel`]: skeleton(limbPath),
            [limbPath]: limb(),
            [DL]: resource('TLDO', new Uint8Array()),
        });
        expect(actorModel(base, 'object_big', null, 'oot')?.calls.map(c => c.dl)).toEqual([DL]);
    });
});
