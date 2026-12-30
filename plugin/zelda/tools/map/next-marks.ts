import type { MapLandmark } from '@mabelguide/sdk';

/*
 * What a map marks for a step that names another pin than its own. A step names one pin in one place, and the app
 * rings that pin there and, on every other map, only the ways that open that very place. So the rest is said here:
 * the pins that stand for the step's, and the way on for Link one door further out.
 */

/** The pin a step names, and its place. */
export type Goal = NonNullable<MapLandmark['goal']>;

/** The pins a map has anyway that a step means as well as the one it names: by place, then by pin. */
export type AlsoMeant = Readonly<Record<string, Readonly<Record<string, Goal>>>>;

/** Those pins, marked with the step and drawn as they always are. */
export function meantByStep(table: AlsoMeant, placeId: string, pins: readonly MapLandmark[]): MapLandmark[] {
    const also = Object.hasOwn(table, placeId) ? table[placeId] : undefined;
    return pins.map(pin => {
        const goal = also && Object.hasOwn(also, pin.id) ? also[pin.id] : undefined;
        return goal ? { ...pin, goal: { ...goal, always: true } } : pin;
    });
}

/** A step in a place with one way in, and the place Link comes to it through. */
export interface StepInside {
    goal: Goal;
    through: string;
}

/**
 * The app marks the door into a step's place, but on the maps beyond it nothing: there the ways to the place Link goes
 * through are marked with the step.
 */
export function wayThrough(table: readonly StepInside[], placeId: string, pins: readonly MapLandmark[]): MapLandmark[] {
    return pins.map(pin => {
        const step = table.find(({ goal, through }) => pin.opensPlace === through && goal.locationId !== placeId);
        return step && !pin.goal ? { ...pin, goal: { ...step.goal, always: true } } : pin;
    });
}
