import { Bytes } from '@mabelguide/sdk';

/* A cursor over a resource's little-endian fields; reading past the end throws (RangeError). */
export class Reader {
    private readonly view: DataView;

    constructor(
        readonly bytes: Uint8Array,
        public at = 0,
    ) {
        this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }

    get done(): boolean {
        return this.at === this.bytes.length;
    }

    skip(n: number): void {
        if (this.at + n > this.bytes.length) throw new RangeError(`skip past the end (${n})`);
        this.at += n;
    }

    u8(): number {
        return this.step(1, this.view.getUint8(this.at));
    }

    i8(): number {
        return this.step(1, this.view.getInt8(this.at));
    }

    u16(): number {
        return this.step(2, this.view.getUint16(this.at, true));
    }

    i16(): number {
        return this.step(2, this.view.getInt16(this.at, true));
    }

    u32(): number {
        return this.step(4, this.view.getUint32(this.at, true));
    }

    i32(): number {
        return this.step(4, this.view.getInt32(this.at, true));
    }

    /** An i32 length, then that many bytes as Latin-1 (resource names are ASCII). */
    str(): string {
        const n = this.i32();
        if (n < 0 || this.at + n > this.bytes.length) throw new RangeError(`string of ${n} bytes`);
        const s = new Bytes(this.bytes).toString('latin1', this.at, this.at + n);
        this.at += n;
        return s;
    }

    private step(n: number, value: number): number {
        this.at += n;
        return value;
    }
}
