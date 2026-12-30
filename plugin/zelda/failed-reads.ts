import type { GameMemory, GamePlugin } from '@mabelguide/sdk/plugin';
import type { GameState } from '@mabelguide/sdk';

/*
 * For tests: every address one sample reads, and which of them, unreadable for that one sample,
 * don't drop it. One session throughout, as in play: whole, then blocked, then whole again.
 */
export function failReadsInTurn(plugin: GamePlugin, memory: GameMemory) {
    let blocked: bigint | null = null;
    const read = new Set<bigint>();
    const session = plugin.createSession({
        ...memory,
        read: (at, bytes) => {
            read.add(at);
            return at === blocked ? null : memory.read(at, bytes);
        },
    });
    const poll = () => session?.poll() ?? null;
    /* the clock moves between samples, and outside gameplay the frame is a count of them */
    const timeless = (state: GameState | null) =>
        state && JSON.stringify({ ...state, timestamp: 0, provenance: null });

    const whole = poll();
    if (!whole) throw new Error('no state with every address readable');
    const addresses = [...read];
    const notDropped: string[] = [];
    const notWholeAfter: string[] = [];
    for (const at of addresses) {
        blocked = at;
        if (poll() !== null) notDropped.push(`0x${at.toString(16)}`);
        blocked = null;
        if (timeless(poll()) !== timeless(whole)) notWholeAfter.push(`0x${at.toString(16)}`);
    }
    return { whole, addresses, notDropped, notWholeAfter };
}
