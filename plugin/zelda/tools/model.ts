import type { ActorObject } from './data/actor-tables.js';
import type { O2rArchive } from './o2r.js';
import { Bytes } from '@mabelguide/sdk';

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
    /** the tile's size in texels, where its list sets one: a mirrored texture may fill more than its own */
    tile: readonly [width: number, height: number] | null;
    prim: [number, number, number, number];
    tint: Tint | null;
    /** the colours its texture is drawn between, channel by channel (`DrawState.env`) */
    ramp: { dark: Rgb; bright: Rgb } | null;
    /** why the environment colour its list asks for isn't in it: nothing set one, or the list mixes it
     * in a way not followed */
    missed: 'colour' | 'combiner' | null;
}

export type Rgb = readonly [number, number, number];

/**
 * The colours an actor's code gives a grey texture as it draws: the game mixes from `dark` (the
 * environment colour) to `bright` (the primitive colour) by each texel's brightness.
 */
export interface Tint {
    dark: Rgb;
    bright: Rgb;
    /** the texel's brightness is its opacity too: a Boe is a round puff on a flat triangle */
    puff?: true;
}

/** The colours an actor's code sets as it draws: the environment's, the primitive's, or both. */
export type Colour = { env: Rgb; prim?: Rgb } | { env?: undefined; prim: Rgb };

/** A list moved as an actor's code moves it: scaled, turned (binary angles, Z·Y·X), then moved. */
export interface Placed {
    scale: number;
    turn: readonly [number, number, number];
    by: readonly [number, number, number];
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
    return {
        joint: [view.getInt16(at, true), view.getInt16(at + 2, true), view.getInt16(at + 4, true)],
        child: body[at + 6] ?? 255,
        sibling: body[at + 7] ?? 255,
        dl: limbList(body, view),
    };
}

/* the first display list a limb names, as long as the length before it says: another path's length may
 * follow it, and 48 to 57 of them reads as a digit of the name (Link's, whose limbs have a list for afar too) */
function limbList(body: Uint8Array, view: DataView): string | null {
    const text = new Bytes(body).toString('latin1');
    const found = /objects\/[A-Za-z0-9_]+\/[A-Za-z0-9_]+DL[A-Za-z0-9_]*/.exec(text);
    if (!found) return null;
    const length = found.index < 4 ? 0 : view.getUint32(found.index - 4, true);
    return length > 0 && length < found[0].length ? found[0].slice(0, length) : found[0];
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
    calls: Array<{ dl: string; matrix: Mat4; tint?: Tint; colour?: Colour }>;
    /** what the actor puts on a segment for its lists to call: colours, or a list of its object */
    materials?: Readonly<Record<number, Colour | string | undefined>>;
    /** each call draws with the state the one before it left (textures, colours) */
    oneRun?: boolean;
    /** the limb matrices, in draw order, for segment-0x0D matrix loads (0x0C: `tentacleLinks`) */
    flex: Mat4[];
    eyeTex: string | null;
    mouthTex: string | null;
    /** the textures on other segments (`ModelPick.segments`) */
    segments?: Readonly<Record<number, string | undefined>>;
    /** the texture drawn in place of one the lists name (`ModelPick.instead`), by path */
    instead?: Readonly<Record<string, string | undefined>>;
    anyTex: string | null;
    tlut: string | null;
    /** a tall figure is framed from its lower end, not its head (`ModelPick.hangs`) */
    hangs?: boolean;
    /** how it is seen where its head alone, from above, doesn't show what it is (`ModelPick.seen`) */
    seen?: 'whole' | 'from_below';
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

/*
 * OoT's Parasitic Tentacle: 14 links hanging from the ceiling, in no skeleton. EnBa_Init hangs
 * each 32 units under the last, turned a quarter to point down, and EnBa_Draw loads them from
 * segment 0x0C, the seventh at half width (zeldaret/oot, z_en_ba.c; a model unit is 0.01 units).
 */
function tentacleLinks(): Mat4[] {
    const halfWidth = Float32Array.of(0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    return Array.from({ length: 14 }, (_, i) => {
        const link = translateRotateZyx([0, -3200 * (i + 1), 0], [-0x4000, 0, 0]);
        return i === 6 ? mul(link, halfWidth) : link;
    });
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
 * Absent: the first skeleton, the first idle-like animation, the open eyes (`guessEyes`) and the
 * first "Mouth" texture.
 */
export interface ModelPick {
    skel?: string;
    anim?: string;
    /** the object holding `anim`, when it isn't the model's own (the Kokiri's object_os_anime,
     * Link's animations in gameplay_keep), or an actor's own files (`overlays/ovl_En_Sth`) */
    animObject?: string;
    /** what the actor's Draw puts on a texture segment, by its number, where 8 isn't the eyes or 9
     * the mouth: Saria's 9 is her other eye and 0x0a her mouth */
    segments?: Readonly<Record<number, string>>;
    /** textures drawn in place of others, by name: a list mixes two by a colour the actor's code sets, all of one or
     * all of the other (a Keese's own and its flames), and the walk draws the first it loads */
    instead?: Readonly<Record<string, string>>;
    /** the limbs' display lists the actor's Draw changes, by name: the paths drawn instead (another
     * sort's head; the limb's own and the hair PostLimbDraw adds), none for one it hides (a sword) */
    limbs?: Readonly<Record<string, readonly string[]>>;
    /** it hangs with its head lowest (the Real Bombchu), so a tall figure is framed from below */
    hangs?: true;
    /** a tall figure drawn whole, where its upper half reads as cut off (a Freezard); `from_below` whole and from
     * under it, for one whose face looks down (Bongo Bongo) */
    seen?: 'whole' | 'from_below';
    /** the display lists the actor draws, for an object with no skeleton: every list in it is
     * drawn otherwise, broken pieces and other actors' too (object_trap's landmine) */
    lists?: readonly string[];
    /** the colours the actor's code gives a list in `lists`, by its name */
    tints?: Readonly<Record<string, Tint>>;
    /** where a list drawn for a limb goes in that limb's space, by the list's name: a mask on a head */
    placed?: Readonly<Record<string, Placed>>;
    /** the colours the actor's code sets, which its lists colour the clothes with */
    colours?: {
        /** before each limb: set once before the skeleton, or put back after a limb's own */
        base?: Colour;
        /** in place of `base` for one limb (OverrideLimbDraw), by its own list's name or one drawn with it */
        limbs?: Readonly<Record<string, Colour>>;
        /** in a list on a segment (Gfx_EnvColor), or the object's own list it puts there, by name */
        segments?: Readonly<Record<number, Colour | string>>;
    };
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

/* Segment 8's texture by its name: open eyes before any other, as the names sort "Closed" and
 * "Angry" first (Malon and Ruto slept until 0.8.15); a texture not named for open eyes is the
 * object's only pair, or a pick names the right one. */
function guessEyes(textures: readonly string[]): string | undefined {
    const first = (name: RegExp) => textures.find(f => name.test(f));
    return first(/Eyes?OpenTex$/) ?? first(/Eyes?Open/) ?? first(/Eye.*(Open|0|Tex)/i);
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
            guessEyes(files.filter(isTex)) ??
            null,
        mouthTex:
            pickedFile({ objectDir, magic }, actor.pick.mouth, 'XETO') ??
            files.find(f => /Mouth.*Tex/i.test(f) && isTex(f)) ??
            null,
        anyTex: files.find(isTex) ?? null,
        tlut: files.find(f => f.includes('TLUT') && isTex(f)) ?? null,
        segments: Object.fromEntries(
            Object.entries(actor.pick.segments ?? {}).map(([segment, name]) => [
                segment,
                pickedFile({ objectDir, magic }, name, 'XETO'),
            ]),
        ),
        instead: texturesInstead({ objectDir, magic }, actor.pick.instead),
        materials: Object.fromEntries(
            Object.entries(actor.pick.colours?.segments ?? {}).map(([segment, set]) => [
                segment,
                typeof set === 'string' ? pickedFile({ objectDir, magic }, set, 'TLDO') : set,
            ]),
        ),
        ...(actor.pick.hangs ? { hangs: true } : {}),
        ...(actor.pick.seen ? { seen: actor.pick.seen } : {}),
    };
    if (objectDir === 'object_box' && game === 'mm') {
        model.calls = mmChest(base, variant);
        return model;
    }
    if (actor.pick.lists) {
        const { skel, anim, animObject, limbs, placed, colours, tints = {} } = actor.pick;
        if (skel ?? anim ?? animObject ?? limbs ?? placed ?? colours?.base ?? colours?.limbs)
            throw new Error(`objects/${objectDir}: a pick names display lists and a skeleton or animation`);
        model.oneRun = true;
        model.calls = actor.pick.lists.flatMap(name => {
            const dl = pickedFile({ objectDir, magic }, name, 'TLDO');
            const tint = tints[name];
            return dl === undefined ? [] : [{ dl, matrix: identity(), ...(tint ? { tint } : {}) }];
        });
        const stray = Object.keys(tints).find(name => !actor.pick.lists?.includes(name));
        if (stray) throw new Error(`objects/${objectDir}: a pick tints ${stray}, which it doesn't draw`);
        if (objectDir === 'object_bxa' && game === 'oot') model.flex = tentacleLinks();
        return model;
    }
    if (actor.pick.tints) throw new Error(`objects/${objectDir}: a pick tints lists it doesn't name`);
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

function texturesInstead(object: Parameters<typeof pickedFile>[0], names: ModelPick['instead'] = {}): Record<string, string | undefined> {
    const paths: Record<string, string | undefined> = {};
    for (const [drawn, name] of Object.entries(names)) {
        const path = pickedFile(object, drawn, 'XETO');
        if (path !== undefined) paths[path] = pickedFile(object, name, 'XETO');
    }
    return paths;
}

/* the animation a pick names, in the model's own object or in the one the pick names */
function pickedAnimation(
    base: O2rArchive,
    { anim, animObject }: ModelPick,
    named: (name: string | undefined, kind: string) => string | undefined,
): string | undefined {
    if (animObject === undefined) return named(anim, 'MNAO');
    if (anim === undefined) throw new Error(`a pick names ${animObject} and no animation in it`);
    const path = `${animObject.includes('/') ? '' : 'objects/'}${animObject}/${anim}`;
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
    const changed = changedLimbs(base, limbs, actor.pick.limbs ?? {});
    const drawn = [...limbs.flatMap(l => l.dl ?? []), ...[...changed.values()].flat()];
    const colours = limbColours(drawn, actor.pick.colours);
    const placed = placedLists(drawn, actor.pick.placed ?? {});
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
            /* a hidden limb keeps its place among them (SkelAnime_DrawFlexLimbOpa) */
            model.flex.push(m);
            for (const dl of changed.get(limb.dl) ?? [limb.dl]) {
                const colour = colours(dl, limb.dl);
                const place = placed(dl);
                model.calls.push({
                    dl,
                    matrix: place ? mul(m, place) : m,
                    ...(colour ? { colour } : {}),
                });
            }
        }
        walk(limb.child, m);
        walk(limb.sibling, parent);
    };
    if (limbs.length) walk(0, identity());
}

const nameOf = (dl: string) => dl.split('/').pop() ?? '';

/* what a pick says of lists by name, each of which some limb must draw */
function byList<T>(drawn: readonly string[], said: Readonly<Record<string, T>>): Map<string, T> {
    const stray = Object.keys(said).find(name => !drawn.some(dl => nameOf(dl) === name));
    if (stray !== undefined) throw new Error(`no limb draws ${stray}, which a pick colours or moves`);
    return new Map(Object.entries(said));
}

/* where a pick moves each list within its limb (`ModelPick.placed`) */
function placedLists(drawn: readonly string[], moves: Readonly<Record<string, Placed>>) {
    const own = byList(drawn, moves);
    return (dl: string): Mat4 | null => {
        const move = own.get(nameOf(dl));
        if (!move) return null;
        const { scale: s, turn, by } = move;
        const scaled = Float32Array.of(s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1);
        return mul(mul(scaled, translateRotateZyx([0, 0, 0], turn)), translateRotateZyx(by, [0, 0, 0]));
    };
}

/* the colours set as each list is drawn (`ModelPick.colours`): its own, its limb's, or the base */
function limbColours(drawn: readonly string[], colours: ModelPick['colours']) {
    const own = byList(drawn, colours?.limbs ?? {});
    return (dl: string, limb: string) => own.get(nameOf(dl)) ?? own.get(nameOf(limb)) ?? colours?.base;
}

/* what each limb a pick changes draws (`ModelPick.limbs`), by its own list, which must be one of
 * the skeleton's */
function changedLimbs(base: O2rArchive, limbs: readonly Limb[], changes: NonNullable<ModelPick['limbs']>) {
    return new Map(
        Object.entries(changes).map(([name, lists]): [string, readonly string[]] => {
            const own = limbs.find(l => l.dl?.split('/').pop() === name)?.dl;
            if (!own) throw new Error(`no limb draws ${name}`);
            const stray = lists.find(dl => magicOf(base.read(dl)) !== 'TLDO');
            if (stray !== undefined) throw new Error(`${stray} is no TLDO in this archive`);
            return [own, lists];
        }),
    );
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
