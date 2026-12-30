import { guard } from '@mabelguide/sdk';
import { Reader } from './reader.js';

/* A Majora's Mask scene's walks, which its people follow by the clock (the ports' SOH_Path resource: PathData). */

export interface Walk {
    /** the walk its next part of the day is on */
    next: number | undefined;
    points: ReadonlyArray<readonly [number, number, number]>;
}

const RESOURCE_HEADER_BYTES = 64;
const NO_NEXT = 0xff;

export function readWalks(bytes: Uint8Array): Walk[] {
    const r = new Reader(bytes, RESOURCE_HEADER_BYTES);
    const walks = Array.from({ length: r.u32() }, (): Walk => {
        const steps = r.u32();
        const next = r.u8();
        r.skip(2);
        const points = Array.from({ length: steps }, (): [number, number, number] => [r.i16(), r.i16(), r.i16()]);
        return { next: next === NO_NEXT ? undefined : next, points };
    });
    guard(r.done, () => `walks end at ${r.at} of ${bytes.length} bytes`);
    return walks;
}
