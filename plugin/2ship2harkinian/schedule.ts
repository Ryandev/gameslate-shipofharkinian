import type { GameState } from '@mabelguide/sdk';
import { evaluate, guardNotNull, readCounter } from '@mabelguide/sdk';
import type {
    EvaluatedMmScheduleEntry,
    MmCyclePhase,
    MmRewardStatus,
    MmScheduleEntry,
    MmTimingStatus,
    MmWindow,
} from './data/bombers.js';
import { MM_BOMBER_SCHEDULE } from './data/bombers.js';
import { MM_BOSS_REMAINS, MM_REGULAR_MASKS, MM_TRANSFORMATION_MASKS } from './data/masks.js';

export * from './data/bombers.js';
export * from './data/masks.js';
export * from './data/songs.js';

const MINUTES_PER_DAY = 1440;
const CYCLE_MINUTES = 3 * MINUTES_PER_DAY;
const PHASES: readonly MmCyclePhase[] = [
    'day_1',
    'night_1',
    'day_2',
    'night_2',
    'day_3',
    'night_3',
];
const HALF_DAY_MINUTES = 720;
const DAWN_CLOCK_MINUTES = 360;
const STATUS_RANK: Record<MmTimingStatus, number> = { now: 0, soon: 1, later: 2, missed: 3 };

function isPhase(value: string | undefined): value is MmCyclePhase {
    return PHASES.some(p => p === value);
}

export function formatTerminaClock(clockMinutes?: number): string | null {
    if (clockMinutes === undefined || !Number.isFinite(clockMinutes)) return null;
    const clamped =
        ((Math.floor(clockMinutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    const h24 = Math.floor(clamped / 60);
    const m = clamped % 60;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

/*
 * Minutes elapsed within the current half-day: day runs 6:00 AM → 6:00 PM, night runs
 * 6:00 PM → 6:00 AM across midnight.
 */
function toHalfDayOffset(clockMin: number, isNight: boolean): number {
    if (!isNight) {
        return Math.max(0, Math.min(719, clockMin - 360));
    }
    return clockMin >= 1080 ? clockMin - 1080 : clockMin + 360;
}

interface CycleClock {
    currentPhase: MmCyclePhase;
    currentDayNum: 1 | 2 | 3;
    isNightNow: boolean;
    /** undefined when the clock isn't streamed (old wrappers, menus). */
    clockMin: number | undefined;
}

function readCycleClock(state: GameState): CycleClock {
    const currentPhase = isPhase(state.difficulty) ? state.difficulty : 'day_1';
    const currentDayNum = currentPhase.endsWith('2') ? 2 : currentPhase.endsWith('3') ? 3 : 1;
    const raw = readCounter(state, 'clockMinutes');
    return {
        currentPhase,
        currentDayNum,
        isNightNow: currentPhase.startsWith('night_'),
        clockMin: raw !== undefined && Number.isFinite(raw) ? raw : undefined,
    };
}

/** Where the cycle is: one minute, or the whole half-day when the clock isn't read. */
function cycleSpan(clock: CycleClock): MmWindow {
    const { currentDayNum, isNightNow, clockMin } = clock;
    const half = (currentDayNum - 1) * MINUTES_PER_DAY + (isNightNow ? HALF_DAY_MINUTES : 0);
    if (clockMin === undefined) return { from: half, to: half + HALF_DAY_MINUTES };
    const from = half + toHalfDayOffset(clockMin, isNightNow);
    return { from, to: from + 1 };
}

/* What the clock says, whatever it takes: past every window it is missed until the next cycle. */
function timeOf(ev: MmScheduleEntry, clock: CycleClock): MmTimingStatus {
    const span = cycleSpan(clock);
    const next = ev.windows.find(w => w.to > span.from);
    if (!next) return 'missed';
    if (next.from <= span.from) return clock.clockMin === undefined ? 'soon' : 'now';
    return next.from < clock.currentDayNum * MINUTES_PER_DAY ? 'soon' : 'later';
}

/* It is past a deadline of its own, and nothing brings it back this cycle. */
function isPastItsLastChance(ev: MmScheduleEntry, state: GameState): boolean {
    const { from } = cycleSpan(readCycleClock(state));
    return (ev.lostFrom ?? []).some(
        last => last.minute <= from && evaluate(last.unless, state) === 'unmet',
    );
}

/* The event it follows from is over, and was not done this cycle: there is no doing this one. */
function isLostWithTheOneBefore(ev: MmScheduleEntry, state: GameState): boolean {
    const before = MM_BOMBER_SCHEDULE.find(e => e.id === ev.after);
    if (!before || (before.doneWhen && evaluate(before.doneWhen, state) === 'met')) return false;
    return timingFor(before, state) === 'missed';
}

/** The days and hours it can be done, as its windows have them: "Day 1 or Day 2, 10:00 AM – 8:00 PM". */
export function whenOf(ev: MmScheduleEntry): string {
    if (ev.inWords !== undefined) return ev.inWords;
    const [first] = ev.windows;
    guardNotNull(first, () => `${ev.id} has no window`);
    const half = first.from % MINUTES_PER_DAY < HALF_DAY_MINUTES ? 'Day' : 'Night';
    const days = ev.windows.map(w => `${half} ${Math.floor(w.from / MINUTES_PER_DAY) + 1}`);
    const clock = (minute: number) => formatTerminaClock(minute + DAWN_CLOCK_MINUTES);
    const which = days.length === CYCLE_MINUTES / MINUTES_PER_DAY ? `Any ${half.toLowerCase()}` : days.join(' or ');
    return `${which}, ${clock(first.from)} – ${clock(first.to)}`;
}

/** What it takes still, and what there is to do: less, once part of it is done or lost. */
export function whatIsLeft(ev: MmScheduleEntry, state: GameState): Pick<MmScheduleEntry, 'needsText' | 'summary'> {
    const left = ev.needsLeft?.find(l => evaluate(l.when, state) === 'met');
    return { needsText: left?.text ?? ev.needsText, summary: left?.summary ?? ev.summary };
}

/** The time, but nothing is on now or soon that Link hasn't what it takes for (MM-55). */
export function timingFor(ev: MmScheduleEntry, state: GameState): MmTimingStatus {
    const time = timeOf(ev, readCycleClock(state));
    const isLost = isPastItsLastChance(ev, state) || isLostWithTheOneBefore(ev, state);
    if (time === 'missed' || isLost) return 'missed';
    if (time === 'later') return time;
    return evaluate(ev.doable, state) === 'met' ? time : 'later';
}

function compareEntries(a: EvaluatedMmScheduleEntry, b: EvaluatedMmScheduleEntry): number {
    const aDone = a.reward === 'obtained';
    if (aDone !== (b.reward === 'obtained')) return aDone ? 1 : -1;
    const rank = STATUS_RANK[a.timingStatus] - STATUS_RANK[b.timingStatus];
    if (rank !== 0) return rank;
    if (a.isHere !== b.isHere) return a.isHere ? -1 : 1;
    return 0;
}

export interface MmBomberScheduleView {
    currentPhase: MmCyclePhase;
    currentDayNum: 1 | 2 | 3;
    isNightNow: boolean;
    clockText: string | null;
    hoursUntilMoonfall: number;
    cycleProgressPct: number;
    /** the counts the inventory gives, or null when it isn't read (unknown, not zero) */
    owned: MmOwnedCounts | null;
    entries: EvaluatedMmScheduleEntry[];
}

export interface MmOwnedCounts {
    regularMasks: number;
    transformationMasks: number;
    bossRemains: number;
}

function rewardFor(ev: MmScheduleEntry, held: ReadonlySet<string> | null, state: GameState): MmRewardStatus {
    if (!held) return 'untracked';
    if (ev.doneWhen && evaluate(ev.doneWhen, state) === 'met') return 'obtained';
    return ev.completedByItems.some(id => held.has(id)) ? 'obtained' : 'missing';
}

function ownedCounts(held: ReadonlySet<string>): MmOwnedCounts {
    return {
        regularMasks: MM_REGULAR_MASKS.filter(m => held.has(m)).length,
        transformationMasks: MM_TRANSFORMATION_MASKS.filter(m => held.has(m)).length,
        bossRemains: MM_BOSS_REMAINS.filter(r => held.has(r.id)).length,
    };
}

export function evaluateMmBomberSchedule(state: GameState): MmBomberScheduleView {
    const clock = readCycleClock(state);
    const { currentDayNum, isNightNow, clockMin } = clock;
    const held = state.inventory ? new Set(state.inventory) : null;

    const elapsedTotalMin = cycleSpan(clock).from;
    const remainingMin = Math.max(0, CYCLE_MINUTES - elapsedTotalMin);

    const entries = MM_BOMBER_SCHEDULE.map(ev => ({
        ...ev,
        reward: rewardFor(ev, held, state),
        isHere: state.locationId === ev.locationId,
        timingStatus: timingFor(ev, state),
    })).sort(compareEntries);

    return {
        currentPhase: clock.currentPhase,
        currentDayNum,
        isNightNow,
        clockText: formatTerminaClock(clockMin),
        hoursUntilMoonfall: Math.round((remainingMin / 60) * 10) / 10,
        cycleProgressPct: Math.min(
            100,
            Math.max(0, Math.round((elapsedTotalMin / CYCLE_MINUTES) * 100)),
        ),
        owned: held ? ownedCounts(held) : null,
        entries,
    };
}
