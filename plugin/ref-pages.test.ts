import {
    buttonSummary,
    createEvaluationContext,
    evaluate,
    manualProblems,
    manualReachProblems,
    padSets,
    padUses,
    referenceFound,
    referenceNow,
    spoilerView,
    type GameState,
    type ReferenceEntry,
} from '@mabelguide/sdk';
import { describe, expect, it } from 'vitest';
import { catalogueOf, holdingEverything, inPlay, MOVED_FILES, packOf, PLAIN_FILES, type FileKind } from './testing/file-kinds.js';
import { SOH_BEATEN_KINDS } from './ship-of-harkinian/offsets.js';
import { drawnText, linesNaming, offeredPages, sectionsOn } from './zelda/drawn-text.js';

/* Ref page by page, in both games, on saves decoded from hand-made snapshots. */

const SOMEWHERE = { oot: 0x51, mm: 0x6f };
const plain = (game: 'oot' | 'mm'): FileKind => {
    const file = PLAIN_FILES.find(f => f.game === game);
    if (!file) throw new Error(`no plain file of ${game}`);
    return file;
};
const nothing = (game: 'oot' | 'mm', more: object = {}) => inPlay(plain(game), SOMEWHERE[game], more);
const everything = (game: 'oot' | 'mm') => holdingEverything(plain(game), SOMEWHERE[game]);
const pageTitles = (game: 'oot' | 'mm', s: GameState | null, level: 'left' | 'all' = 'left') =>
    offeredPages(catalogueOf(game), s, level).map(p => p.title);

const OOT_PAGES = ['Story', 'Characters', 'Controls', 'On screen', 'Songs', 'Items', 'Quest status', 'Enemies', 'The way on', 'In dungeons', 'Secrets', 'Child and adult'];
const MM_PAGES = ['Story', 'Characters', 'Controls', 'On screen', 'The three days', 'Songs', 'Masks', 'Items', 'Enemies', 'The way on', 'In temples', 'Bank and smithy'];

describe.each([['oot', OOT_PAGES], ['mm', MM_PAGES]] as const)('OOT-140, MM-140: the pages of Ref, %s', (game, all) => {
    const cat = catalogueOf(game);

    it('holds every section on a page, and no page without one', () => {
        expect(cat.manual).toBeDefined();
        expect(manualProblems(cat)).toEqual([]);
        expect(manualReachProblems(cat)).toEqual([]);
        expect(new Set(sectionsOn(cat.manual?.sections ?? []))).toEqual(
            new Set([...cat.reference.map(s => s.id), cat.actorNotes?.reference?.id]),
        );
        expect(cat.manual?.logo).toBe('game_logo');
    });

    it('are all there once everything is held, and in this order', () => expect(pageTitles(game, everything(game))).toEqual(all));

    it('at the middle spoiler level leave out what names the later game or waits for a find, with no save too', () => {
        const waiting = ['Songs', 'Masks', 'Items', 'Quest status', 'Enemies', 'Child and adult'];
        const early = all.filter(t => !waiting.includes(t));
        expect(pageTitles(game, null)).toEqual(early);
        /* the title screen reads no inventory: its pages are as with no save */
        expect(pageTitles(game, inPlay(plain(game), SOMEWHERE[game], { gameMode: 1, hasValidSave: false }))).toEqual(early);
        expect(pageTitles(game, null, 'all')).toEqual(all);
    });
});

/* the ids of what a page of found things lists on a save */
const listed = (game: 'oot' | 'mm', section: string, s: GameState) =>
    referenceNow(catalogueOf(game).reference, s, createEvaluationContext(catalogueOf(game), s))
        .find(r => r.id === section)?.entries.map(e => e.item) ?? [];

describe.each(['oot', 'mm'] as const)('OOT-140, MM-140: a page reads as a manual\'s, %s', game => {
    it('under a tab called Manual', () => expect(packOf(game).theme?.tabTitles?.reference).toBe('Manual'));

    it('opens with a line on what it holds, but for Story, whose first words are the story', () => {
        const cat = catalogueOf(game);
        const intros = new Map([...cat.reference, ...(cat.actorNotes?.reference ? [cat.actorNotes.reference] : [])].map(s => [s.id, s.intro]));
        const refs = (cat.manual?.sections ?? []).flatMap(s => (s.kind === 'story' ? [] : [...sectionsOn([s])]));
        expect(refs.length).toBeGreaterThan(8);
        expect(refs.filter(id => !intros.get(id))).toEqual([]);
    });
});

describe('OOT-140, MM-140: Characters', () => {
    it.each(['oot', 'mm'] as const)('%s: says where each is and what more there is to know on a line of its own', game => {
        const people = catalogueOf(game).reference.find(s => s.id === 'people')?.entries ?? [];
        expect(people.length).toBeGreaterThan(15);
        for (const p of people) {
            expect(p.rows?.[0]?.label, p.id).toBe('Where');
            expect([p.where, p.notes], p.id).toEqual([undefined, undefined]);
        }
    });
});

describe('OOT-140: Quest status', () => {
    it('is there from the first thing it can name, or one held, and no column of "?" before it', () => {
        expect(pageTitles('oot', { ...nothing('oot'), inventory: [] })).not.toContain('Quest status');
        expect(pageTitles('oot', { ...nothing('oot'), inventory: ['kokiri_emerald'] })).toContain('Quest status');
        expect(pageTitles('oot', { ...nothing('oot'), inventory: ['slingshot'] })).toContain('Quest status');
    });

    it('does not name the Gerudo’s card to a child who has never drawn the Master Sword', () => {
        const views = (inventory: string[]) => {
            const s = { ...nothing('oot'), inventory };
            const cat = catalogueOf('oot');
            const card = cat.reference.find(r => r.id === 'quest_status')?.entries.find(e => e.id === 'gerudo_card');
            if (!card?.revealWhen) throw new Error('the card has no gate');
            return evaluate(card.revealWhen, s, createEvaluationContext(cat, s));
        };
        expect([views([]), views(['master_sword']), views(['gerudo_card'])]).toEqual(['unmet', 'met', 'met']);
    });
});

describe('OOT-140, MM-140: Enemies has a page once there is one to show', () => {
    const LAIR = { oot: 'deku_tree_boss', mm: 'odolwas_lair' } as const;
    it.each(['oot', 'mm'] as const)('%s: from the first boss stood before, and not before anything is met', game => {
        const s = nothing(game);
        const unmet = { ...s, locationId: 'nowhere' };
        expect(pageTitles(game, unmet)).not.toContain('Enemies');
        expect(pageTitles(game, { ...s, locationId: LAIR[game] })).toContain('Enemies');
    });

    it('oot: from the first enemy beaten', () => {
        const s = nothing('oot');
        expect(pageTitles('oot', s)).not.toContain('Enemies');
        const counted = { ...s, flags: { ...s.flags, foes_counted: true } };
        const none = SOH_BEATEN_KINDS.flatMap((_, i) => (i % 8 === 0 ? [0] : []));
        const one = none.map((_, i) => (i === SOH_BEATEN_KINDS.indexOf('DEKU_BABA') >> 3 ? 1 << (SOH_BEATEN_KINDS.indexOf('DEKU_BABA') & 7) : 0));
        expect(pageTitles('oot', { ...counted, flagSets: { ...s.flagSets, beaten: none } })).not.toContain('Enemies');
        expect(pageTitles('oot', { ...counted, flagSets: { ...s.flagSets, beaten: one } })).toContain('Enemies');
    });

    it('mm: from the first day in Clock Town', () =>
        expect(pageTitles('mm', { ...nothing('mm'), locationId: 'south_clock_town' })).toContain('Enemies'));
});

describe('OOT-140, MM-140: Songs', () => {
    it.each([['oot', 'song_sun'], ['mm', 'song_time']] as const)('%s: is there from the first song, and no column of "?" before it', (game, song) => {
        expect(pageTitles(game, { ...nothing(game), inventory: [] })).not.toContain('Songs');
        expect(pageTitles(game, { ...nothing(game), inventory: [song] })).toContain('Songs');
    });
});

describe('OOT-141, MM-141: Items and Masks have only what has been found', () => {
    it.each([['oot', 'found_items'], ['mm', 'found_masks'], ['mm', 'found_items']] as const)('%s, %s: just what is held, and all of it', (game, section) => {
        const cat = catalogueOf(game);
        const all = cat.reference.find(s => s.id === section)?.entries.map(e => e.item) ?? [];
        expect(all.length).toBeGreaterThan(20);
        const full = everything(game);
        const fullInventory = full.inventory ?? [];
        expect(fullInventory.length).toBeGreaterThan(20);
        for (const id of all) {
            if (!id) throw new Error('an entry with no item');
            const one = { ...nothing(game), inventory: [id] };
            expect(listed(game, section, one), id).toContain(id);
            /* one thing held brings only itself, and what it was traded up from */
            expect(listed(game, section, one).length, id).toBeLessThan(4);
        }
        expect(listed(game, section, { ...nothing(game), inventory: [] })).toEqual([]);
    });

    it('a Longshot tells of the Hookshot it was', () =>
        expect(listed('oot', 'found_items', { ...nothing('oot'), inventory: ['longshot'] })).toEqual(['hookshot', 'longshot']));

    it.each(MOVED_FILES)('$game, $kind: nothing where the game’s things are moved', file => {
        const s = holdingEverything(file, SOMEWHERE[file.game]);
        for (const section of ['found_items', 'found_masks']) expect(listed(file.game, section, s)).toEqual([]);
    });

    it('shows a thing held at every spoiler level, whatever its words name', () => {
        for (const game of ['oot', 'mm'] as const) {
            const s = everything(game);
            const cat = catalogueOf(game);
            const ctx = createEvaluationContext(cat, s);
            const found = referenceNow(cat.reference, s, ctx).filter(r => r.id.startsWith('found_')).flatMap(r => r.entries);
            for (const e of found)
                expect(spoilerView('found', { found: referenceFound(e, s, ctx), kind: 'title', namesUnseen: true }), e.id).toBe('shown');
        }
    });

    it('names nothing of either page before it is held, below "Everything"', () => {
        for (const game of ['oot', 'mm'] as const)
            for (const level of ['found', 'left'] as const)
                expect(linesNaming(drawnText(catalogueOf(game), { ...nothing(game), inventory: [] }, level), /^reference (section )?found_/)).toEqual([]);
    });
});

const howTo = (game: 'oot' | 'mm') => {
    const s = catalogueOf(game).reference.find(r => r.id === 'how_to_play');
    if (!s) throw new Error('no How to Play');
    return s;
};
const revealed = (e: ReferenceEntry, s: GameState) =>
    e.revealWhen === undefined || evaluate(e.revealWhen, s, createEvaluationContext(catalogueOf('mm'), s)) === 'met';

describe('MM-142: a pad for Link, and one for each form', () => {
    const FORMS = [
        ['deku_mask', 'how_deku'],
        ['goron_mask', 'how_goron'],
        ['zora_mask', 'how_zora'],
        ['fierce_deity_mask', 'how_fierce_deity'],
    ] as const;
    /* Link as himself, with these held */
    const withHeld = (...inventory: string[]) => ({ ...nothing('mm', { playerForm: 4 }), inventory });
    const pads = (s: GameState) => padSets(howTo('mm')).filter(p => p.entries.every(e => revealed(e, s))).map(p => p.id);

    it('has Link’s alone before a mask', () => expect(pads(withHeld())).toEqual(['how_link']));

    it.each(FORMS)('with %s, its form’s beside his', (mask, id) => expect(pads(withHeld(mask))).toEqual(['how_link', id]));

    it('has the Deku Scrub’s while Link is one, before the mask', () => {
        const scrub = { ...nothing('mm', { playerForm: 3 }), inventory: [] };
        expect(scrub.flags['form_deku']).toBe(true);
        expect(pads(scrub)).toEqual(['how_link', 'how_deku']);
    });

    it('draws each form with its mask', () =>
        expect(howTo('mm').entries.flatMap(e => (e.item ? [[e.item, e.id]] : []))).toEqual(FORMS));
});

/*
 * What each row says a button does, and the game's own function that does it: Ship of Harkinian 9.1.2 and 2 Ship 2
 * Harkinian 4.0.2, z_player.c unless another file is named. Facts read there, none of its words.
 */
const DONE_BY: Record<string, string> = {
    'oot how_controls/Control stick': 'Player_GetMovementSpeedAndYaw',
    'oot how_controls/A': 'Player_ActionHandler_Talk, _2, _5: the prompt’s own actions',
    'oot how_controls/B': 'Player_ActionHandler_13',
    'oot how_controls/Z': 'Player_UpdateZTargeting',
    'oot how_controls/R': 'Player_ActionHandler_11',
    'oot how_controls/C-Left, C-Down and C-Right': 'Player_ProcessItemButtons',
    'oot how_controls/C-Up': 'func_8083B8F4, and the talk handler for Navi',
    'oot how_controls/Start': 'z_kaleido_setup.c KaleidoSetup_Update',
    'oot how_controls/L': 'z_map_exp.c Minimap_Draw',
    'oot how_moves/Roll': 'Player_SetupRoll',
    'oot how_moves/Jump attack': 'Player_ActionHandler_10, PLAYER_MWA_JUMPSLASH_START',
    'oot how_moves/Backflip': 'Player_ActionHandler_10, func_8083BCD0 direction 2',
    'oot how_moves/Side-hop': 'Player_ActionHandler_10, func_8083BCD0 directions 1 and 3',
    'oot how_moves/Spin attack': 'the held-swing charge',
    'oot how_moves/Stab from cover': 'func_808428D8; not a child under the Hylian Shield',
    'oot how_moves/Put your sword away': 'the put-away action with no stick',
    'oot how_moves/Climb': 'func_8083FBC0',
    'oot how_moves/Swim': 'func_8083D12C, Player_Action_8084DC48',
    'oot how_moves/Push and pull': 'Player_ActionHandler_5, func_8083F9D0',
    'oot how_ocarina/Play it': 'code_800EC960.c, the note map',
    'oot how_ocarina/Raise a note': 'code_800EC960.c, BTN_R adds one',
    'oot how_ocarina/Lower a note': 'code_800EC960.c, BTN_Z takes one',
    'mm how_controls/Control stick': 'Player_GetMovementSpeedAndYaw',
    'mm how_controls/A': 'the prompt’s own actions',
    'mm how_controls/Z': 'Player_UpdateZTargeting',
    'mm how_controls/C-Left, C-Down and C-Right': 'Player_ProcessItemButtons',
    'mm how_controls/C-Up': 'the first-person and fairy handlers',
    'mm how_controls/Start': 'z_kaleido_setup.c KaleidoSetup_Update',
    'mm how_controls/L': 'z_map_exp.c, BTN_L flips R_MINIMAP_DISABLED',
    'mm how_link/Sword': 'Player_ActionHandler_13',
    'mm how_link/Shield': 'Player_ActionHandler_11, the human with a shield',
    'mm how_link/Roll': 'func_80836B3C',
    'mm how_link/Side-hop': 'Player_ActionHandler_10, func_80839860',
    'mm how_link/Back-flip': 'Player_ActionHandler_10, func_80839860',
    'mm how_link/Jump attack': 'Player_ActionHandler_10, func_808395F0',
    'mm how_link/Spin attack': 'the held-swing charge',
    'mm how_link/Quick spin': 'Player_CanSpinAttack',
    'mm how_link/Put your sword away': 'the put-away action with no stick',
    'mm how_deku/Magic bubble': 'ARROW_TYPE_DEKU_BUBBLE, MAGIC_CONSUME_NOW',
    'mm how_deku/Guard': 'Player_ActionHandler_11, gPlayerAnim_pn_gurd',
    'mm how_deku/Spin': 'Player_Action_95',
    'mm how_deku/Deku Flower': 'func_80836DC0, Player_Action_93',
    'mm how_deku/Stop flying': 'Player_Action_94, gPlayerAnim_pn_kakkufinish',
    'mm how_deku/Drop a Deku Nut': 'Player_Action_94, AMMO(ITEM_DEKU_NUT)',
    'mm how_goron/Punch': 'PLAYER_MWA_GORON_PUNCH_LEFT, _RIGHT, _BUTT',
    'mm how_goron/Guard': 'Player_ActionHandler_11, Player_Action_18',
    'mm how_goron/Roll': 'Player_Action_96, ended by func_80857950',
    'mm how_goron/Goron Pound': 'func_80857640',
    'mm how_zora/Fight': 'the Zora’s three-swing combo',
    'mm how_zora/Guard': 'Player_ActionHandler_11, the Zora',
    'mm how_zora/Throw your fins': 'Player_UpperAction_13 and 14',
    'mm how_zora/Jump kick': 'PLAYER_MWA_ZORA_JUMPKICK_START',
    'mm how_zora/Swim fast': 'func_80850734',
    'mm how_zora/Sink': 'func_8083A04C, PLAYER_BOOTS_ZORA_UNDERWATER',
    'mm how_zora/Swim up': 'func_8083A04C, PLAYER_BOOTS_ZORA_LAND',
    'mm how_zora/Electric barrier': 'func_8082F164 with BTN_R',
    'mm how_zora/Barrier on land': 'func_8082F164 with BTN_R | BTN_B',
    'mm how_fierce_deity/Great sword': 'Player_ActionHandler_13',
    'mm how_fierce_deity/Sword beams': 'MAGIC_CONSUME_DEITY_BEAM',
    'mm how_fierce_deity/Roll': 'func_80836B3C',
    'mm how_fierce_deity/Jump attack': 'Player_ActionHandler_10, func_808395F0',
};

describe('OOT-142, MM-142: every button is what the game’s code does with it', () => {
    it('names the function for each row that has a button, and no row has gone', () => {
        const rows = (['oot', 'mm'] as const).flatMap(game =>
            howTo(game).entries.flatMap(e => (e.rows ?? []).filter(r => r.buttons).map(r => `${game} ${e.id}/${r.label}`)));
        expect(rows).toEqual(Object.keys(DONE_BY));
    });

    /* the D-pad does nothing in either game as the ports set it up; the Fierce Deity has no guard */
    it.each(['oot', 'mm'] as const)('%s: says something of every button but the D-pad', game => {
        for (const set of padSets(howTo(game))) {
            const { byButton } = padUses(set.pad, set.entries, () => 'shown');
            const all = ['A', 'B', 'L', 'R', 'Z', 'cdown', 'cleft', 'cright', 'cup', 'start', 'stick'];
            expect([...byButton.keys()].sort(), set.id).toEqual(set.id === 'how_fierce_deity' ? all.filter(b => b !== 'R') : all);
        }
    });

    it('MM-142: writes what a button mostly does beside it on every pad, not a move', () => {
        const plainly = padSets(howTo('mm')).map(p => {
            const { byButton } = padUses(p.pad, p.entries, () => 'shown');
            return ['stick', 'Z', 'B'].map(b => buttonSummary(byButton.get(b) ?? []).plain?.text);
        });
        expect(plainly).toEqual(
            ['Swing your sword', 'Magic bubble', 'Punch', 'Punch and kick', 'Swing the great sword'].map(b => ['Walk or run', 'Lock on', b]),
        );
    });

    it('OOT-142: gives the back-flip, side-hop, dive, block, ladder and the ocarina’s notes their buttons', () => {
        const shared = padSets(howTo('oot'))[0];
        if (!shared) throw new Error('no pad');
        const { byButton } = padUses(shared.pad, shared.entries, () => 'shown');
        const words = (b: string) => (byButton.get(b) ?? []).map(u => u.text);
        expect(words('A')).toEqual(expect.arrayContaining(['Backflip', 'Side-hop', 'Dive', 'Grip a block', 'Drop off a ladder', 'Play a note']));
        /* what the pad writes beside a button is what it does most, not a move */
        expect(['A', 'B', 'Z', 'R'].map(b => buttonSummary(byButton.get(b) ?? []).plain?.text)).toEqual([
            'Talk, open, grab, climb',
            'Swing your sword',
            'Lock on',
            'Raise your shield',
        ]);
    });
});
