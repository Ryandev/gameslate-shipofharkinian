/*
 * Where each button of the N64 pad is on a modern one, as both ports set a pad up before the player changes
 * anything (PAD-03; the ports' own table of default mappings, the same in the versions these packs read). "Usually":
 * a player can change it, and nothing here reads what they chose.
 */
const MODERN_PLACE = {
    stick: 'the left stick',
    A: 'the bottom face button',
    B: 'the right face button',
    Z: 'the left trigger',
    R: 'the right trigger',
    L: 'the left bumper',
    start: 'Start, or the button called Menu or Options',
    items: 'the right stick, pushed that way',
    cup: 'the right stick, pushed up',
} as const;

/** "Usually the left trigger." after what a button does. */
export const usually = (button: keyof typeof MODERN_PLACE): string => `Usually ${MODERN_PLACE[button]}.`;
