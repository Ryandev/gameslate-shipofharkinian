import type { CatalogueItem, CatalogueMission, Condition, ReferenceEntry, ReferenceSection } from '@mabelguide/sdk';
import { manualSections, reachOf, stageReaches, withPortraits, type Person, type StoryStage } from '../zelda/manual.js';
import { MM_PORTRAITS } from '../zelda/tools/data/portraits.js';
import { BACKSTORY_TEXT, HOW_TO_PLAY_TEXT, ITEM_TEXT, PEOPLE_TEXT, STORY_TEXT } from './data/manual-text.js';
import { MM_NOTEBOOK_MET } from './ids.js';

/*
 * The manual's sections for Majora's Mask: the story in the main quests' order, each told once
 * its quest is reached; the story's people named once their part is reached, and the Bombers'
 * Notebook's people once the game writes them in the notebook. The text is data/manual-text.ts.
 */

/** The main quests in order; each is closed by its own `done`. */
export const missionStages = (main: readonly CatalogueMission[]): StoryStage[] =>
    main.map(m => ({ id: m.id, closedBy: m.done }));

/* The notebook's own names; a title an always-drawn text also holds is written in full. */
export const NOTEBOOK_TITLES: Readonly<Record<string, string>> = {
    bombers: 'The Bombers gang',
    anju: 'Anju',
    kafei: 'Kafei',
    curiosity_shop_man: 'Curiosity Shop owner',
    bomb_shop_lady: 'The Bomb Shop owner’s mother',
    /* her name alone would keep back every "Romani Ranch" until she is met (MM-103) */
    romani: 'Romani of the ranch',
    cremia: 'Cremia',
    mayor_dotour: 'Mayor Dotour',
    madame_aroma: 'Madame Aroma',
    toto: 'Toto',
    gorman: 'Gorman, the troupe leader',
    postman: 'The Postman',
    rosa_sisters: 'The Rosa Sisters',
    toilet_hand: 'The hand in the inn’s toilet',
    anjus_grandmother: 'The innkeeper’s grandmother',
    kamaro: 'Kamaro',
    grog: 'Grog',
    gorman_brothers: 'The Gorman Brothers',
    shiro: 'Shiro',
    guru_guru: 'Guru-Guru',
};

function notebookPeople(): Person[] {
    return MM_NOTEBOOK_MET.map(([id]) => {
        const title = NOTEBOOK_TITLES[id];
        if (!title) throw new Error(`no title for the notebook's ${id}`);
        return { id, title, revealWhen: { flag: `met_${id}` } };
    });
}

/** The items the manual describes, in the order the text gives them; the guide entry opens from the item. */
export function itemEntries(items: readonly CatalogueItem[]): ReferenceEntry[] {
    return Object.entries(ITEM_TEXT).map(([id, t]) => {
        const item = items.find(i => i.id === id);
        if (!item) throw new Error(`the manual describes ${id}, which isn't a catalogue item`);
        return { id, title: item.label, item: id, ...t };
    });
}

export function mmManual(p: { main: readonly CatalogueMission[]; giantsMet: Condition }): ReferenceSection[] {
    const stages = missionStages(p.main);
    const reaches = stageReaches(stages);
    const metIn = (missionId: string) => reachOf(reaches, missionId);
    const people: Person[] = withPortraits([
        { id: 'tatl', title: 'Tatl', revealWhen: metIn('prologue') },
        { id: 'tael', title: 'Tael', revealWhen: metIn('prologue') },
        { id: 'skull_kid', title: 'Skull Kid', revealWhen: metIn('prologue') },
        { id: 'happy_mask_salesman', title: 'Happy Mask Salesman', revealWhen: metIn('prologue') },
        { id: 'deku_butler', title: 'The Deku Butler', revealWhen: metIn('woodfall') },
        { id: 'koume_and_kotake', title: 'Koume and Kotake', revealWhen: metIn('woodfall') },
        { id: 'darmani', title: 'Darmani', revealWhen: metIn('snowhead') },
        { id: 'mikau', title: 'Mikau', revealWhen: metIn('great_bay') },
        { id: 'lulu', title: 'Lulu', revealWhen: metIn('great_bay') },
        { id: 'pamela_and_her_father', title: 'Pamela and her father', revealWhen: metIn('ikana') },
        /* named as the Main Quests' last quest is: once a boss falls and its Giant is freed */
        { id: 'four_giants', title: 'The Four Giants', revealWhen: p.giantsMet },
        ...notebookPeople(),
    ], MM_PORTRAITS);
    return manualSections({
        backstory: BACKSTORY_TEXT,
        stages,
        story: STORY_TEXT,
        people,
        peopleText: PEOPLE_TEXT,
        howToPlay: HOW_TO_PLAY_TEXT,
    });
}
