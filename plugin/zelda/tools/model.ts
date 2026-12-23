import type { ActorObject } from './data/actor-tables.js';
import type { O2rArchive } from './o2r.js';
import { Bytes } from '@gameslate/sdk';

/*
 * An actor's model in its idle pose, as triangles: render_actor_token_task's first half in
 * tools/extract-zelda-local-assets.py. The skeleton (OSKL) names its limbs (OSLB), the first idle
 * animation (OANM) poses them, and each limb's display list (ODLT, F3DEX2 words) loads vertices
 * (OVTX) and draws triangles. Matrices are single precision, as the Python's numpy float32 ones.
 */

/** A 4×4 matrix, row-major, every entry a float32. */
export type Mat4 = Float32Array;

const f32 = Math.fround;

export function identity(): Mat4 {
    return Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
}

/** a @ b in single precision (accumulated as float32, as numpy's float32 matmul does). */
export function mul(a: Mat4, b: Mat4): Mat4 {
    const out = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            let acc = 0;
            for (let k = 0; k < 4; k++)
                acc = f32(acc + f32((a[i * 4 + k] ?? 0) * (b[k * 4 + j] ?? 0)));
            out[i * 4 + j] = acc;
        }
    }
    return out;
}

/** m @ (x, y, z, 1) in single precision: the first three components. */
export function transform(m: Mat4, x: number, y: number, z: number): [number, number, number] {
    const v = [f32(x), f32(y), f32(z), 1];
    const row = (i: number) => {
        let acc = 0;
        for (let k = 0; k < 4; k++) acc = f32(acc + f32((m[i * 4 + k] ?? 0) * (v[k] ?? 0)));
        return acc;
    };
    return [row(0), row(1), row(2)];
}

/** _mat_translate_rotate_zyx: rotation from binary angles (s16) Z·Y·X, then translation. */
export function translateRotateZyx(
    [tx, ty, tz]: readonly [number, number, number],
    [rx, ry, rz]: readonly [number, number, number],
): Mat4 {
    const a = (s16: number) => (s16 * Math.PI) / 32768;
    const [cx, sx] = [Math.cos(a(rx)), Math.sin(a(rx))];
    const [cy, sy] = [Math.cos(a(ry)), Math.sin(a(ry))];
    const [cz, sz] = [Math.cos(a(rz)), Math.sin(a(rz))];
    return Float32Array.of(
        cz * cy,
        cz * sy * sx - sz * cx,
        cz * sy * cx + sz * sx,
        tx,
        sz * cy,
        sz * sy * sx + cz * cx,
        sz * sy * cx - cz * sx,
        ty,
        -sy,
        cy * sx,
        cy * cx,
        tz,
        0,
        0,
        0,
        1,
    );
}

/** A vertex after its matrix: position, texture coordinates and colour. */
export interface Vertex {
    x: number;
    y: number;
    z: number;
    s: number;
    t: number;
}

/** One triangle with the render state it was drawn in. */
export interface Triangle {
    v: [Vertex, Vertex, Vertex];
    tex: string | null;
    tlut: string | null;
    cms: number;
    cmt: number;
    scaleS: number;
    scaleT: number;
    uls: number;
    ult: number;
    prim: [number, number, number, number];
}

const HEADER = 64;
export const magicOf = (raw: Uint8Array | undefined) =>
    raw && raw.length >= 8 ? new Bytes(raw).toString('latin1', 4, 8) : '';

/* the ASCII paths in a resource matching `pattern` (the Python's re.findall over bytes) */
function asciiPaths(bytes: Uint8Array, pattern: RegExp): string[] {
    return [...new Bytes(bytes).toString('latin1').matchAll(pattern)].map(m => m[0]);
}

interface Limb {
    joint: [number, number, number];
    child: number;
    sibling: number;
    dl: string | null;
}

/* OSKL: limb count at +11, then length-prefixed paths; else any limb paths in the bytes */
function limbPaths(skel: Uint8Array): string[] {
    const view = new DataView(skel.buffer, skel.byteOffset, skel.byteLength);
    const out: string[] = [];
    if (skel.length >= 19) {
        const count = view.getUint32(11, true);
        let pos = 15;
        for (let n = 0; n < Math.min(count, 128); n++) {
            if (pos + 4 > skel.length) break;
            const len = view.getUint32(pos, true);
            pos += 4;
            if (len === 0 || pos + len > skel.length) break;
            out.push(new Bytes(skel).toString('latin1', pos, pos + len));
            pos += len;
        }
    }
    return out.length
        ? out
        : asciiPaths(skel, /objects\/[A-Za-z0-9_]+\/[A-Za-z0-9_]+[Ll]imb(?:_[0-9A-Fa-f]+)?/g);
}

/* OSLB: its display list is the first DL path in it; joint and links are its last 8 bytes */
function readLimb(raw: Uint8Array): Limb {
    const body = raw.subarray(HEADER);
    const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
    const at = body.length - 8;
    const dl = asciiPaths(body, /objects\/[A-Za-z0-9_]+\/[A-Za-z0-9_]+DL[A-Za-z0-9_]*/g)[0] ?? null;
    return {
        joint: [view.getInt16(at, true), view.getInt16(at + 2, true), view.getInt16(at + 4, true)],
        child: body[at + 6] ?? 255,
        sibling: body[at + 7] ?? 255,
        dl,
    };
}

interface Pose {
    root: [number, number, number];
    rots: Array<[number, number, number]>;
}

const bindPose = (limbs: number): Pose => ({
    root: [0, 0, 0],
    rots: Array.from({ length: limbs }, () => [0, 0, 0]),
});

/* OANM's types: an object's own animation, and one of Link's (AnimationFactory.cpp) */
const ANIM_NORMAL = 0;
const ANIM_LINK = 1;
/* one frame of Link's: the root's position, 21 limbs' rotations and a word for his face
 * (AnimTaskQueue_AddLoadPlayerFrame, zeldaret/oot z_skelanime.c) */
const LINK_LIMBS = 21;
const LINK_FRAME_VALUES = (1 + LINK_LIMBS) * 3 + 1;

/*
 * One of Link's animations: its OANM names the OPAM file holding the frames (a count of values,
 * then the values, as SoH's PlayerAnimationFactory.cpp reads it); frame 0 as `idlePose` gives it.
 * Dark Link, Kafei and Kamaro are posed with them.
 */
function linkPose(base: O2rArchive, animPath: string, body: Uint8Array, limbs: number): Pose {
    const dataPath = asciiPaths(body, /misc\/link_animetion\/\w+/g)[0];
    if (!dataPath) throw new Error(`${animPath} names no frames`);
    const frames = getFile(base, dataPath).subarray(HEADER);
    const view = new DataView(frames.buffer, frames.byteOffset, frames.byteLength);
    if (frames.length < 4 + LINK_FRAME_VALUES * 2 || view.getUint32(0, true) < LINK_FRAME_VALUES)
        throw new Error(`${dataPath}: damaged animation (${frames.length} bytes)`);
    const triple = (joint: number): [number, number, number] => {
        const at = 4 + joint * 6;
        return [view.getInt16(at, true), view.getInt16(at + 2, true), view.getInt16(at + 4, true)];
    };
    const { rots } = bindPose(limbs);
    for (let k = 0; k < Math.min(limbs, LINK_LIMBS); k++) rots[k] = triple(k + 1);
    return { root: triple(0), rots };
}

/*
 * OANM: frame 0's root translation and each limb's rotation. With no animation, or a curve (not
 * read here), the skeleton keeps its bind pose, which is real.
 */
function idlePose(
    base: O2rArchive,
    anim: { path: string; raw: Uint8Array } | undefined,
    limbs: number,
): Pose {
    const { rots } = bindPose(limbs);
    let root: Pose['root'] = [0, 0, 0];
    if (!anim) return { root, rots };
    const body = anim.raw.subarray(HEADER);
    const damaged = (what: string) => new Error(`${anim.path}: damaged animation (${what})`);
    if (body.length < 4) throw damaged(`${body.length} bytes`);
    const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
    const type = view.getUint32(0, true);
    if (type === ANIM_LINK) return linkPose(base, anim.path, body, limbs);
    if (type !== ANIM_NORMAL) return { root, rots };
    if (body.length < 16) throw damaged(`${body.length} bytes`);
    const dataCount = view.getUint32(6, true);
    if (14 + dataCount * 2 > body.length) throw damaged(`${dataCount} values`);
    const data = (i: number) => view.getInt16(10 + i * 2, true);
    const jointCount = view.getUint32(10 + dataCount * 2, true);
    if (jointCount < 1 || 14 + dataCount * 2 + jointCount * 6 > body.length)
        throw damaged(`${jointCount} joints`);
    /* the root joint, then one per limb: a stray index in a joint past those changes nothing */
    const posed = Math.min(limbs, jointCount - 1);
    const idx = Array.from({ length: (posed + 1) * 3 }, (_, i) =>
        view.getUint16(14 + dataCount * 2 + i * 2, true),
    );
    for (const i of idx) if (i >= dataCount) throw damaged(`index ${i} of ${dataCount} values`);
    const at = (i: number) => data(idx[i] ?? 0);
    root = [at(0), at(1), at(2)];
    for (let k = 0; k < posed; k++) {
        rots[k] = [at((k + 1) * 3), at((k + 1) * 3 + 1), at((k + 1) * 3 + 2)];
    }
    return { root, rots };
}

export interface ActorModel {
    calls: Array<{ dl: string; matrix: Mat4 }>;
    /** the limb matrices, in draw order, for segment-0x0D matrix loads */
    flex: Mat4[];
    eyeTex: string | null;
    mouthTex: string | null;
    anyTex: string | null;
    tlut: string | null;
}

/* a file the archive lists (its magic was read from it) */
function getFile(base: O2rArchive, path: string): Uint8Array {
    const raw = base.read(path);
    if (!raw) throw new Error(`${path} is listed but can't be read`);
    return raw;
}

/** The object's files (sorted, as the Python lists them), with each one's resource magic. */
function objectFiles(base: O2rArchive, objectDir: string) {
    const prefix = `objects/${objectDir}/`;
    const files = [...base.paths()].filter(p => p.startsWith(prefix)).sort();
    const magic = new Map(files.map(f => [f, magicOf(base.read(f))]));
    return { files, magic };
}

/* MM's treasure chest: gBoxChestSkel's base limb and closed lid, as fixed matrices */
function mmChest(base: O2rArchive, variant: string | null): ActorModel['calls'] {
    const suffix = variant === 'ornate' ? 'OrnateDL' : variant === 'gilded' ? 'GildedDL' : 'DL';
    const lid = mul(
        translateRotateZyx([0, 2733, 1982], [0, -16384, 0]),
        translateRotateZyx([0, 0, 0], [0, 0, -32768]),
    );
    return [
        {
            dl: `objects/object_box/gBoxChestBase${suffix}`,
            matrix: translateRotateZyx([0, 2700, 0], [0, 0, 0]),
        },
        { dl: `objects/object_box/gBoxChestLid${suffix}`, matrix: lid },
    ].filter(c => base.has(c.dl));
}

/** Where an actor's model is drawn from, and with which matrices. */
export function actorModel(
    base: O2rArchive,
    [objectDir, variant, pick = {}]: ActorObject,
    game: 'oot' | 'mm',
): ActorModel | null {
    return objectModel(base, { objectDir, variant, game, pick });
}

/**
 * Which of an object's files draw it, by name (a portrait's, or a token's in `ActorObject`), where
 * the guess picks the wrong one: MM's
 * object_osn lists the Deku Mask's skeleton before the Happy Mask Salesman's, and object_in2 names
 * no texture "Eye", so Gorman's eyes (segment 8, EnGm_Draw) took its first texture; OoT's Ingo
 * puts his head's shading in segment 9 (EnIn_Draw), which the guess gives a mouth or the eyes.
 * Absent: the first skeleton, the first idle-like animation, the first "Eye" and "Mouth" textures.
 */
export interface ModelPick {
    skel?: string;
    anim?: string;
    /** the object holding `anim`, when it isn't the model's own (the Kokiri's object_os_anime,
     * Link's animations in gameplay_keep) */
    animObject?: string;
    /** the display lists the actor draws, for an object with no skeleton: every list in it is
     * drawn otherwise, broken pieces and other actors' too (object_trap's landmine) */
    lists?: readonly string[];
    /** segment 8's texture */
    eyes?: string;
    /** segment 9's texture */
    mouth?: string;
}

/** A character's model with its skeleton and animation picked by name (`ModelPick`). */
export function pickedModel(
    base: O2rArchive,
    actor: { objectDir: string; pick: ModelPick },
    game: 'oot' | 'mm',
): ActorModel | null {
    return objectModel(base, { ...actor, variant: null, game });
}

interface ModelSource {
    objectDir: string;
    variant: string | null;
    game: 'oot' | 'mm';
    pick: ModelPick;
}

function objectModel(base: O2rArchive, actor: ModelSource): ActorModel | null {
    const { objectDir, variant, game } = actor;
    const { files, magic } = objectFiles(base, objectDir);
    if (!files.length) return null;
    const isTex = (f: string) => magic.get(f) === 'XETO';
    const model: ActorModel = {
        calls: [],
        flex: [],
        eyeTex:
            pickedFile({ objectDir, magic }, actor.pick.eyes, 'XETO') ??
            files.find(f => /Eye.*(Open|0|Tex)/i.test(f) && isTex(f)) ??
            null,
        mouthTex:
            pickedFile({ objectDir, magic }, actor.pick.mouth, 'XETO') ??
            files.find(f => /Mouth.*Tex/i.test(f) && isTex(f)) ??
            null,
        anyTex: files.find(isTex) ?? null,
        tlut: files.find(f => f.includes('TLUT') && isTex(f)) ?? null,
    };
    if (objectDir === 'object_box' && game === 'mm') {
        model.calls = mmChest(base, variant);
        return model;
    }
    if (actor.pick.lists) {
        const { skel, anim, animObject } = actor.pick;
        if (skel ?? anim ?? animObject)
            throw new Error(`objects/${objectDir}: a pick names display lists and a skeleton or animation`);
        model.calls = actor.pick.lists.flatMap(name => {
            const dl = pickedFile({ objectDir, magic }, name, 'TLDO');
            return dl === undefined ? [] : [{ dl, matrix: identity() }];
        });
        return model;
    }
    poseSkeleton(base, { files, magic }, actor, model);
    if (actor.pick.skel !== undefined && !model.calls.length)
        throw new Error(`objects/${objectDir}/${actor.pick.skel} poses no limbs`);
    if (!model.calls.length) {
        for (const f of files) {
            if (magic.get(f) === 'TLDO') model.calls.push({ dl: f, matrix: identity() });
        }
    }
    return model;
}

/* a file a pick names: it must be in the object, of the kind named (a resource's magic) */
function pickedFile(
    object: { objectDir: string; magic: ReadonlyMap<string, string> },
    name: string | undefined,
    kind: string,
): string | undefined {
    if (name === undefined) return undefined;
    const path = `objects/${object.objectDir}/${name}`;
    if (object.magic.get(path) !== kind) throw new Error(`${path} is no ${kind} in this archive`);
    return path;
}

/* the animation a pick names, in the model's own object or in the one the pick names */
function pickedAnimation(
    base: O2rArchive,
    { anim, animObject }: ModelPick,
    named: (name: string | undefined, kind: string) => string | undefined,
): string | undefined {
    if (animObject === undefined) return named(anim, 'MNAO');
    if (anim === undefined) throw new Error(`a pick names ${animObject} and no animation in it`);
    const path = `objects/${animObject}/${anim}`;
    if (magicOf(base.read(path)) !== 'MNAO') throw new Error(`${path} is no MNAO in this archive`);
    return path;
}

function poseSkeleton(
    base: O2rArchive,
    { files, magic }: { files: string[]; magic: Map<string, string> },
    actor: ModelSource,
    model: ActorModel,
): void {
    const named = (name: string | undefined, kind: string) =>
        pickedFile({ objectDir: actor.objectDir, magic }, name, kind);
    const skel = named(actor.pick.skel, 'LKSO') ?? files.find(f => magic.get(f) === 'LKSO');
    const pickedAnim = pickedAnimation(base, actor.pick, named);
    if (!skel) {
        if (pickedAnim) throw new Error(`objects/${actor.objectDir} has no skeleton to pose with ${pickedAnim}`);
        return;
    }
    const anims = files.filter(f => magic.get(f) === 'MNAO');
    const animPath =
        pickedAnim ??
        anims.find(a => /(Idle|Wait|Stand|Float|Hover|Fly|Walk)/i.test(a)) ??
        anims[0];
    const limbs = limbPaths(getFile(base, skel).subarray(HEADER))
        .filter(p => base.has(p))
        .map(p => readLimb(getFile(base, p)));
    if (actor.game === 'oot' && actor.objectDir === 'object_box')
        ootChestLimbs(files, actor.variant, limbs);
    const anim =
        animPath === undefined ? undefined : { path: animPath, raw: getFile(base, animPath) };
    const { root, rots } = idlePose(base, anim, limbs.length);
    const visited = new Set<number>();
    const walk = (idx: number, parent: Mat4): void => {
        const limb = limbs[idx];
        if (idx === 255 || !limb || visited.has(idx)) return;
        visited.add(idx);
        const m = mul(
            parent,
            translateRotateZyx(idx === 0 ? root : limb.joint, rots[idx] ?? [0, 0, 0]),
        );
        if (limb.dl && base.has(limb.dl)) {
            model.flex.push(m);
            model.calls.push({ dl: limb.dl, matrix: m });
        }
        walk(limb.child, m);
        walk(limb.sibling, parent);
    };
    if (limbs.length) walk(0, identity());
}

/* OoT's EnBox_PostLimbDraw puts the chest's display lists on limbs 0 and 2 at run time */
function ootChestLimbs(files: string[], variant: string | null, limbs: Limb[]): void {
    const isBoss = variant === 'ornate';
    const pick = (token: string) =>
        files
            .filter(f => f.endsWith('DL') && f.includes(token) && f.includes('BossKey') === isBoss)
            .sort()[0];
    const front = pick('ChestFront');
    const lid = pick('ChestSideAndLid') ?? pick('ChestSideAndTop');
    for (const [i, dl] of [
        [0, front],
        [2, lid],
    ] as const) {
        const limb = limbs[i];
        if (dl && limb) limbs[i] = { ...limb, dl };
    }
}
