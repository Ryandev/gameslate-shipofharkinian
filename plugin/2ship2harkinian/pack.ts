import type {
    GamePack,
    GameState,
    PackTheme,
    StatusStripView,
    TimelineView,
} from '@mabelguide/sdk';
import { readCounter } from '@mabelguide/sdk';
import { catalogue } from './catalogue.js';
import { isEntryKnown, veil } from './notebook.js';
import type { MmCyclePhase, MmOwnedCounts } from './schedule.js';
import { evaluateMmBomberSchedule, MM_PAUSE_MASK_GRID_24, whatIsLeft, whenOf } from './schedule.js';
import { NOTEBOOK_PICTURES } from './side-pictures.js';
import { NOTEBOOK_PINS } from './side-pins.js';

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

/* "masks" counts as Items' Masks grid does, the four forms included, so one word is one number (rule 7) */
const masksHeld = (owned: MmOwnedCounts) => owned.regularMasks + owned.transformationMasks;

function timelines(state: GameState): TimelineView[] {
    /* no cycle phase read (the title, the file select): every entry's timing would be a guess */
    if (state.difficulty === undefined) return [];
    /* an entry is what somebody gives and is ticked by holding it: neither is so where things are moved (MM-93) */
    if (state.flags?.['things_moved']) return [];
    const s = evaluateMmBomberSchedule(state);
    const known = s.entries.filter(e => isEntryKnown(e, state));
    const unmet = s.entries.length - known.length;
    /* the mask count only when the inventory is read: 0/24 would claim the masks are missing */
    const subtitle = [
        /* every entry turns on the day, and Missions draws no status strip that would say it (MM-185) */
        [PHASE_LABEL[s.currentPhase], s.clockText].filter(Boolean).join(', '),
        s.owned && `${masksHeld(s.owned)}/${MM_PAUSE_MASK_GRID_24.length} masks`,
        unmet > 0 && `${unmet} more as you meet people`,
    ]
        .filter(Boolean)
        .join(' · ');
    const held = new Set(state.inventory ?? []);
    const text = (t: string) => veil(t, held);
    return [
        {
            id: 'bombers_notebook',
            title: "Bombers' Notebook",
            ...(subtitle ? { subtitle } : {}),
            entries: known.map(e => {
                const status = e.reward === 'obtained' ? 'done' : e.timingStatus;
                const { needsText: needs, summary } = whatIsLeft(e, state);
                const pins = NOTEBOOK_PINS[e.id];
                const picture = NOTEBOOK_PICTURES[e.id];
                return {
                    id: e.id,
                    title: e.title,
                    /* missed is only until the days begin again (MM-96) */
                    when: status === 'missed' ? `${whenOf(e)} · again next cycle` : whenOf(e),
                    /* the place, the needs and the reward on their own labelled lines, never run
                     * into the title or the detail (MM-10, MM-13) */
                    where: e.locationLabel,
                    ...(needs ? { needsText: text(needs) } : {}),
                    reward: text(e.rewardLabel),
                    detail: text(summary),
                    status,
                    ...(pins ? { pins } : {}),
                    ...(picture ? { shows: [picture] } : {}),
                    ask: `How do I complete "${e.title}" (${whenOf(e)}, ${e.locationLabel})?`,
                };
            }),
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
            `${masksHeld(s.owned)}/${MM_PAUSE_MASK_GRID_24.length} masks (${s.owned.transformationMasks}/4 of them transformation masks), ${s.owned.bossRemains}/4 Boss Remains`,
        );
    }
    const hearts = readCounter(state, 'heartContainers');
    if (hearts !== undefined) facts.push(`${hearts} heart containers`);
    return facts;
}

/*
 * Termina's night: a deep violet app, the pause screen's gold pages as Ocarina of Time's, the
 * moon's amber as what's picked. Green still says done; the tabs in the game's own icons (the
 * app's stand in until the player's assets are built), and the title screen's ZELDA logo (its
 * archive path from 2Ship's object_mag.h, its pixels checked from the US cartridge).
 */
export const theme: PackTheme = {
    colors: {
        appBg: '#0d0b14',
        panelBg: '#110e1a',
        mapBg: '#14111d',
        surface: '#1d1724',
        surfaceSubtle: '#272030',
        border: '#3a3046',
        borderStrong: '#5a4a62',
        ink: '#f3ecdc',
        muted: '#c6bcc9',
        accent: '#d9a441',
        secondary: '#3fa35b',
        activeBg: '#d9a441',
        activeInk: '#1d1724',
        trim: '#d9a441',
        pageTop: '#dcc88c',
        pageBottom: '#947b43',
        pageRim: '#8a7444',
        cursor: '#ffe14a',
        highlight: '#ff7a6b',
    },
    headingFont: 'cinzel',
    frame: 'page',
    tabTitles: { inventory: 'Items', reference: 'Manual' },
    logo: 'game_logo',
    tabIcons: {
        map: 'dungeon_map',
        inventory: 'deku_mask',
        missions: 'bombers_notebook',
        reference: 'song_note',
        chat: 'bottle',
    },
};

const pack: GamePack = {
    id: '2ship2harkinian',
    title: "The Legend of Zelda: Majora's Mask (2 Ship 2 Harkinian)",
    catalogue,
    /* the N64 engines use roughly 20 world units per metre */
    world: { unitsPerMeter: 20 },
    describeState,
    ui: { statusStrip, timelines },
    theme,
};

export default pack;
