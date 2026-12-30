import type { ReferenceSection, Walkthrough } from '@mabelguide/sdk';
import { manualSections, reachOf, stageReaches, withPortraits, type Person, type StoryStage } from '../../zelda/manual.js';
import { OOT_PORTRAITS } from '../../zelda/tools/data/portraits.js';
import { BACKSTORY_TEXT, HOW_TO_PLAY_TEXT, PEOPLE_TEXT, STORY_TEXT } from './manual-text.js';
import { walkthrough } from './walkthrough.js';

/*
 * The manual's sections for Ocarina of Time: the story in the walkthrough's chapters, each told
 * once its chapter is reached, and the people, each named once met. The text is manual-text.ts.
 */

/** A chapter is closed by its last tracked step, as the sdk counts it behind. */
export function walkthroughStages(w: Walkthrough): StoryStage[] {
    return w.chapters.map(c => ({ id: c.id, closedBy: c.steps.filter(s => s.done).at(-1)?.done }));
}

const reaches = stageReaches(walkthroughStages(walkthrough));
const metIn = (chapterId: string) => reachOf(reaches, chapterId);

/*
 * A title that an always-drawn walkthrough title also names ("Cheer up Darunia") is written in
 * full ("Darunia of the Gorons"): the gated name is the whole title, so the step keeps its name.
 */
export const PEOPLE: Person[] = withPortraits([
    { id: 'navi', title: 'Navi', revealWhen: metIn('kokiri_forest') },
    { id: 'saria', title: 'Saria', revealWhen: metIn('kokiri_forest') },
    { id: 'mido', title: 'Mido', revealWhen: metIn('kokiri_forest') },
    { id: 'great_deku_tree', title: 'The Great Deku Tree', revealWhen: metIn('kokiri_forest') },
    { id: 'kaepora_gaebora', title: 'Kaepora Gaebora', revealWhen: metIn('hyrule_castle') },
    /* the game's own record of meeting her, outside the castle or at the ranch */
    { id: 'malon_and_talon', title: 'Malon and Talon', revealWhen: { flag: 'met_malon' } },
    { id: 'ingo', title: 'Ingo', revealWhen: metIn('hyrule_castle') },
    { id: 'princess_zelda', title: 'Princess Zelda', revealWhen: metIn('hyrule_castle') },
    { id: 'impa', title: 'Impa', revealWhen: metIn('hyrule_castle') },
    /* the story names him only once Zelda has pointed him out: the chapter after hers */
    { id: 'ganondorf', title: 'Ganondorf, the Gerudo king', revealWhen: metIn('death_mountain') },
    { id: 'happy_mask_salesman', title: 'Happy Mask Salesman', revealWhen: metIn('hyrule_castle') },
    { id: 'dampe', title: 'Dampé', revealWhen: metIn('death_mountain') },
    { id: 'darunia', title: 'Darunia of the Gorons', revealWhen: metIn('death_mountain') },
    { id: 'ruto_and_king_zora', title: 'Ruto and King Zora', revealWhen: metIn('jabu_jabu') },
    { id: 'sheik', title: 'Sheik', revealWhen: metIn('forest_temple') },
    { id: 'rauru', title: 'Rauru', revealWhen: metIn('forest_temple') },
    { id: 'nabooru', title: 'Nabooru', revealWhen: metIn('spirit_temple') },
], OOT_PORTRAITS);

export const MANUAL: ReferenceSection[] = manualSections({
    backstory: BACKSTORY_TEXT,
    stages: walkthroughStages(walkthrough),
    story: STORY_TEXT,
    people: PEOPLE,
    peopleText: PEOPLE_TEXT,
    howToPlay: HOW_TO_PLAY_TEXT,
});
