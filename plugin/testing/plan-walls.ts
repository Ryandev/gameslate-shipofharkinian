import { decodeHeights, type FloorplanDrawingOutput } from '@mabelguide/sdk';

/*
 * For a pack's tests, and to copy into another plugin: names nothing of a game.
 *
 * Where a plan has heights, the app draws only the walls near the player's height, on the Outline and
 * on Hybrid alike. It leaves out of the plan the strokes marked `walls` for that; one with no mark it
 * draws at every height, so a plan that marks none keeps every storey's lines on Hybrid. What it draws
 * instead comes from the heights file alone: a marked line the file doesn't hold is lost, so test that
 * too, on the pack's own drawing (heights.test.ts here does).
 */

/* The app's inks for fills: Hybrid takes a stroke in one for no line. A copy of the core's
 * (packages/web/src/map/floorplan.ts, PLAN_INKS less its lines), which no plugin can import. */
const FILL_INKS: ReadonlySet<string> = new Set(['#090d16', '#131c2e', '#0a192f', '#0e1624', '#1c2a42', '#13263e']);

/**
 * The strokes of a plan with heights that Hybrid would draw at every height: `[]` when each is marked
 * `walls` or `ground`, or is in a fill's ink. Strokes marked `walls` count too when the heights file holds
 * no wall to draw in their place. `meant` names the inks a pack draws so on purpose.
 */
export function unmarkedLines(drawing: FloorplanDrawingOutput, meant: readonly string[] = []): string[] {
    if (!drawing.heights) return [];
    const hasWalls = decodeHeights(drawing.heights.data).walls.length > 0;
    const isMeant = new Set([...FILL_INKS, ...meant.map(ink => ink.toLowerCase())]);
    return drawing.layers.flatMap(l => {
        const ink = l.stroke?.toLowerCase();
        if (ink === undefined || l.ground === true || (l.walls === true && hasWalls)) return [];
        return isMeant.has(ink) ? [] : [ink];
    });
}
