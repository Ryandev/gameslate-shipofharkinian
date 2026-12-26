import { describe, expect, it } from 'vitest';
import { catalogueOf } from './testing/file-kinds.js';
import { MM_ON_SCREEN } from './2ship2harkinian/data/on-screen.js';
import { OOT_ON_SCREEN } from './ship-of-harkinian/catalogue/on-screen.js';
import { ON_SCREEN_PICTURE, WIDE } from './zelda/on-screen-page.js';
import { ON_SCREEN_PICTURES } from './zelda/tools/data/on-screen.js';

/* the core's disc is 28 px across, and its picture this wide on a phone of 390 (measured on the page) */
const PHONE_PX = 314;
const DISC = (14 * WIDE.width) / PHONE_PX;

const pageOf = (game: 'oot' | 'mm') => {
    const page = catalogueOf(game).manual?.sections.find(s => s.kind === 'onScreen');
    if (page?.kind !== 'onScreen') throw new Error('no On screen page');
    return page;
};

/* a piece's middle where it lands, and its half sizes */
function landed(p: (typeof ON_SCREEN_PICTURES)['oot']['pieces'][number]) {
    const [x, y, w, h] = p.box;
    const [mx, my] = [x + w / 2, y + h / 2];
    const { by, about: [cx, cy] } = p.turned ?? { by: 0, about: [mx, my] };
    const [dx, dy] = [mx - cx, my - cy];
    return { x: cx + dx * Math.cos(by) - dy * Math.sin(by), y: cy + dx * Math.sin(by) + dy * Math.cos(by), w: w / 2, h: h / 2 };
}
/* how far a place is from a piece's box, 0 inside it */
const farFrom = ([x, y]: readonly [number, number], p: ReturnType<typeof landed>) =>
    Math.hypot(Math.max(0, Math.abs(x - p.x) - p.w), Math.max(0, Math.abs(y - p.y) - p.h));

/* what is read: digits, the hour, the day and the words on the buttons */
const READ = /Digit|DoAction|CUp|gClockDay|ClockHour\d/;
/* the thing each number is beside */
const BESIDE: Record<string, RegExp> = {
    Hearts: /gHeartFull/,
    B: /gButtonBackground/,
    A: /DoAction/,
    'C buttons': /gEmptyC/,
    Rupees: /Digit0/,
    'Small map': /Minimap/,
    'Time of day': /ClockHour\d/,
    'Which day': /gClockDay/,
};

describe.each([
    ['oot', OOT_ON_SCREEN, ['Hearts', 'B', 'A', 'C buttons', 'Rupees', 'Small map']],
    ['mm', MM_ON_SCREEN, ['Hearts', 'B', 'A', 'C buttons', 'Rupees', 'Time of day', 'Which day']],
] as const)('OOT-143, MM-143: the On screen page, %s', (game, things, numbered) => {
    const pieces = ON_SCREEN_PICTURES[game].pieces.map(p => ({ name: typeof p.texture === 'string' ? p.texture : '', at: landed(p) }));
    const marks = things.flatMap(t => (t.mark ? [{ label: t.label, mark: t.mark }] : []));

    it('is on the picture the build makes, and says it is the player’s own game', () => {
        const page = pageOf(game);
        expect(page.picture).toBe(ON_SCREEN_PICTURE);
        expect(page.callouts.filter(c => c.at).map(c => c.label)).toEqual(numbered);
        const last = page.callouts.at(-1);
        expect(last?.label).toBe('Where this picture comes from');
        expect(last?.text).toContain('your own copy of the game');
        /* one build never makes it, so the page may not promise one */
        expect(last?.text).toContain('a cartridge alone');
        expect(last?.at).toBeUndefined();
    });

    it('puts each number beside its own thing, inside the picture', () => {
        for (const { label, mark } of marks) {
            const own = pieces.filter(p => BESIDE[label]?.test(p.name));
            expect(own.length, label).toBeGreaterThan(0);
            expect(Math.min(...own.map(p => farFrom(mark, p.at))), label).toBeLessThan(DISC + 8);
            expect(farFrom(mark, { x: WIDE.width / 2, y: 120, w: WIDE.width / 2 - DISC, h: 120 - DISC }), label).toBe(0);
        }
    });

    it('covers no word or digit with one, nor another number, on a phone', () => {
        const read = pieces.filter(p => READ.test(p.name));
        expect(read.length).toBeGreaterThan(3);
        for (const [i, { label, mark }] of marks.entries()) {
            for (const p of read) expect(farFrom(mark, p.at), `${label} over ${p.name}`).toBeGreaterThanOrEqual(DISC);
            for (const other of marks.slice(i + 1))
                expect(Math.hypot(mark[0] - other.mark[0], mark[1] - other.mark[1]), `${label} and ${other.label}`).toBeGreaterThan(2 * DISC);
        }
    });
});
