import type { ManualSection } from '@mabelguide/sdk';

/*
 * Ref's On screen page, for both games (OOT-143, MM-143): what the game draws over play, numbered on a picture the
 * asset code puts together from the player's own archive (tools/on-screen.ts).
 */

/** The picture among the built icons: absent from maps built before there was one, where the page has a plain frame. */
export const ON_SCREEN_PICTURE = 'on_screen';

/** The picture's screen in the units both games place things in: the console's 240 lines, at 16:9. */
export const WIDE = { width: (240 * 16) / 9, height: 240 } as const;

/** One thing on the screen, or one the picture can't show (no `mark`: listed below, without a number). */
export interface OnScreenThing {
    label: string;
    text: string;
    /** the middle of its number, in `WIDE`'s units: beside the thing, over none of its words */
    mark?: readonly [number, number];
}

/* the maintainer asked where Castlevania's picture comes from; the core has no line of its own for it */
const WHERE_FROM: OnScreenThing = {
    label: 'Where this picture comes from',
    text: 'It is drawn on your PC from your own copy of the game as its maps are built. The frame is empty on maps built before there was one, and on a build from a cartridge alone.',
};

const placeOf = ([x, y]: readonly [number, number]): [number, number] => [x / WIDE.width, y / WIDE.height];

export const onScreenPage = (things: readonly OnScreenThing[]): Extract<ManualSection, { kind: 'onScreen' }> => ({
    id: 'on_screen',
    title: 'On screen',
    kind: 'onScreen',
    picture: ON_SCREEN_PICTURE,
    callouts: [...things, WHERE_FROM].map(({ label, text, mark }) => (mark ? { label, text, at: placeOf(mark) } : { label, text })),
});
