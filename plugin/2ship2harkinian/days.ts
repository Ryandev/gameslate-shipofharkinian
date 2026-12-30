import type { Condition } from '@mabelguide/sdk';

/** One of the three days. */
export type Day = 1 | 2 | 3;

/** A day's two halves, as the state names them. */
export const DAY_PHASES = (day: Day): Condition[] => [{ difficulty: `day_${day}` }, { difficulty: `night_${day}` }];
