/*
 * What a see-through surface looks like: the console's colour combiner (gDPSetCombineLERP) as a
 * display list sets it, two cycles of (a - b) * c + d, for the colour and for the alpha.
 */

type Cycle = readonly [a: number, b: number, c: number, d: number];

export type Rgba = readonly [r: number, g: number, b: number, a: number];

/** The combiner's inputs, by the command's own numbers. */
export interface CombinerCycles {
    colour: readonly [Cycle, Cycle];
    alpha: readonly [Cycle, Cycle];
}

/** A surface's combiner, and the colours its list set beside it, each from 0 to 1. */
export interface Mix {
    cycles: CombinerCycles;
    prim: Rgba;
    /** how far between the two textures (the primitive colour's LOD fraction) */
    lod: number;
    /** null when no list sets it: the game's own code does, frame by frame */
    env: Rgba | null;
}

/** The cycles' inputs, from the command's two words. */
export const combinerCycles = (w0: number, w1: number): CombinerCycles => ({
    colour: [
        [(w0 >>> 20) & 15, (w1 >>> 28) & 15, (w0 >>> 15) & 31, (w1 >>> 15) & 7],
        [(w0 >>> 5) & 15, (w1 >>> 24) & 15, w0 & 31, (w1 >>> 6) & 7],
    ],
    alpha: [
        [(w0 >>> 12) & 7, (w1 >>> 12) & 7, (w0 >>> 9) & 7, (w1 >>> 9) & 7],
        [(w1 >>> 21) & 7, (w1 >>> 3) & 7, (w1 >>> 18) & 7, w1 & 7],
    ],
});

const [COMBINED, TEXEL0, TEXEL1, PRIMITIVE, SHADE, ENVIRONMENT, ONE] = [0, 1, 2, 3, 4, 5, 6];
/* the third input's own numbers: alphas for colours, and the LOD fraction (the alpha's is its seventh) */
const [COMBINED_ALPHA, ENV_ALPHA, PRIM_LOD, ALPHA_PRIM_LOD] = [7, 12, 14, 6];

/* unset, the environment mostly drifts one texture into the other: halfway */
const UNSET_ENV_ALPHA = 0.5;

/* where each input sits in a surface's own table, four channels each; then one of zeros, and the LOD fraction */
const CHANNELS = 4;
const ALPHA = 3;
const CYCLES = [0, 1] as const;
const slot = (input: number): number => input * CHANNELS;
const NOTHING = slot(7);
const LOD = slot(8);
/** Where a caller puts a pixel's texels and shade before `run`. */
export const [TEXEL_AT, SECOND_AT, SHADE_AT] = [slot(TEXEL0), slot(TEXEL1), slot(SHADE)];

/** A combiner ready to run pixel by pixel without allocating (the sandbox's interpreter is slow at it). */
export interface Combiner {
    inputs: Float64Array;
    /** for each cycle, each channel's four places in `inputs` */
    slots: Uint8Array;
    /** false when its colour needs an environment colour no list sets: it can only be drawn as its texture, shaded */
    ownColour: boolean;
    /** whether it takes the second texture */
    second: boolean;
}

const plain = (input: number, k: number): number => (input < 7 ? slot(input) + k : NOTHING);
function times(input: number, k: number): number {
    if (k === ALPHA) return input === COMBINED ? NOTHING : input === ALPHA_PRIM_LOD ? LOD : plain(input, ALPHA);
    if (input < ONE) return plain(input, k);
    if (input >= COMBINED_ALPHA && input <= ENV_ALPHA) return plain(input - COMBINED_ALPHA, ALPHA);
    return input === PRIM_LOD ? LOD : NOTHING;
}

export function combinerOf({ cycles, prim, lod, env }: Mix): Combiner {
    const inputs = new Float64Array(LOD + 1);
    inputs.fill(1, slot(TEXEL0), slot(TEXEL1) + CHANNELS);
    inputs.set(prim, slot(PRIMITIVE));
    inputs.fill(1, slot(SHADE), slot(SHADE) + CHANNELS);
    inputs.set(env ?? [0, 0, 0, UNSET_ENV_ALPHA], slot(ENVIRONMENT));
    inputs.fill(1, slot(ONE), slot(ONE) + CHANNELS);
    inputs[LOD] = lod;
    const slots = Uint8Array.from(
        CYCLES.flatMap(n =>
            [0, 1, 2, ALPHA].flatMap(k => {
                const [a, b, c, d] = (k === ALPHA ? cycles.alpha : cycles.colour)[n];
                /* the colour's second input has no "one" */
                return [plain(a, k), b === ONE && k !== ALPHA ? NOTHING : plain(b, k), times(c, k), plain(d, k)];
            }),
        ),
    );
    return {
        inputs,
        slots,
        ownColour: env !== null || !cycles.colour.some(c => c.includes(ENVIRONMENT)),
        second: slots.some(at => at >= SECOND_AT && at < SECOND_AT + CHANNELS),
    };
}

/** The colour and alpha a pixel comes out with, into `out`, from the texels and shade in `inputs`. */
export function run({ inputs, slots }: Combiner, out: Float64Array): void {
    inputs.fill(0, 0, CHANNELS);
    for (let at = 0; at < slots.length;) {
        for (let k = 0; k < CHANNELS; k++, at += 4) {
            const from = inputs[slots[at] ?? 0] ?? 0;
            const to = inputs[slots[at + 1] ?? 0] ?? 0;
            out[k] = (from - to) * (inputs[slots[at + 2] ?? 0] ?? 0) + (inputs[slots[at + 3] ?? 0] ?? 0);
        }
        inputs.set(out);
    }
    for (let k = 0; k < CHANNELS; k++) out[k] = Math.min(1, Math.max(0, out[k] ?? 0));
}
