import type { GamePack, GameState, StatusStripView, TimelineView } from '@gameslate/sdk';
import { readCounter } from '@gameslate/sdk';
import { catalogue } from './catalogue.js';
import type { EvaluatedMmScheduleEntry, MmCyclePhase } from './schedule.js';
import { evaluateMmBomberSchedule } from './schedule.js';

/*
 * 2 Ship 2 Harkinian (Majora's Mask). The 3-day cycle is pack-computed: a status strip
 * (clock + Moonfall countdown) and the Bombers' Notebook timeline, both rendered by
 * generic widgets.
 */
const PHASE_LABEL: Record<MmCyclePhase, string> = {
    day_1: 'Day 1',
    night_1: 'Night 1',
    day_2: 'Day 2',
    night_2: 'Night 2',
    day_3: 'Final Day',
    night_3: 'Final Night',
};

function statusStrip(state: GameState): StatusStripView | null {
    /* On the title and file-select screens there is no cycle yet: a clock there would be noise. */
    if (state.phase === 'title' || state.phase === 'menu') return null;
    /* no day of the cycle read (the moon crash, the credits): a phase here would be a guess */
    if (state.difficulty === undefined) return null;
    const s = evaluateMmBomberSchedule(state);
    return {
        label: PHASE_LABEL[s.currentPhase],
        ...(s.clockText ? { detail: s.clockText } : {}),
        right: `${s.hoursUntilMoonfall.toFixed(1)}h to Moonfall`,
        progressPct: s.cycleProgressPct,
        tone: s.currentDayNum === 3 ? 'warning' : 'normal',
        icon: s.isNightNow ? 'night' : 'day',
    };
}

const TIMING: Record<
    EvaluatedMmScheduleEntry['timingStatus'],
    TimelineView['entries'][number]['status']
> = {
    active_now: 'now',
    upcoming: 'soon',
    active_phase: 'soon',
    tonight: 'soon',
    passed: 'missed',
    other_day: 'later',
};

function timelines(state: GameState): TimelineView[] {
    /* no cycle phase read (the title, the file select): every entry's timing would be a guess */
    if (state.difficulty === undefined) return [];
    const s = evaluateMmBomberSchedule(state);
    /* the mask count only when the inventory is read: 0/20 would claim the masks are missing */
    const subtitle = [s.clockText, s.owned && `${s.owned.regularMasks}/20 masks`]
        .filter(Boolean)
        .join(' · ');
    return [
        {
            id: 'bombers_notebook',
            title: "Bombers' Notebook",
            ...(subtitle ? { subtitle } : {}),
            entries: s.entries.map(e => ({
                id: e.id,
                title: e.title,
                when: `${e.timeLabel} · ${e.locationLabel}`,
                detail: `${e.rewardLabel}. ${e.summary}`,
                status: e.reward === 'obtained' ? 'done' : TIMING[e.timingStatus],
                ask: `How do I complete "${e.title}" (${e.timeLabel}, ${e.locationLabel}) for the ${e.rewardLabel}?`,
            })),
        },
    ];
}

function describeState(state: GameState): string[] {
    const facts: string[] = [];
    const s = evaluateMmBomberSchedule(state);
    if (state.difficulty !== undefined)
        facts.push(
            `it is ${PHASE_LABEL[s.currentPhase]}${s.clockText ? ` at ${s.clockText}` : ''}, ${s.hoursUntilMoonfall.toFixed(1)} hours until the moon falls`,
        );
    if (s.owned) {
        facts.push(
            `${s.owned.regularMasks}/20 masks, ${s.owned.transformationMasks}/4 transformation masks, ${s.owned.bossRemains}/4 Giants freed`,
        );
    }
    const hearts = readCounter(state, 'heartContainers');
    if (hearts !== undefined) facts.push(`${hearts} heart containers`);
    return facts;
}

const pack: GamePack = {
    id: '2ship2harkinian',
    title: "The Legend of Zelda: Majora's Mask (2 Ship 2 Harkinian)",
    catalogue,
    /* the N64 engines use roughly 20 world units per metre */
    world: { unitsPerMeter: 20 },
    describeState,
    ui: { statusStrip, timelines },
};

export default pack;
