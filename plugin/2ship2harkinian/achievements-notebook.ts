import { mmWeekEvent } from '../zelda/live.js';
import type { AchievementThing } from './achievements.js';
import { MM_NOTEBOOK_MET } from './ids.js';
import { NOTEBOOK_TITLES } from './manual.js';

/*
 * The Bombers' Notebook's 55 marks, in our own words: its 20 people (MM_NOTEBOOK_MET), and the 35 things done with
 * them, each a week event of its own that the Song of Time keeps (WEEKEVENTREG_BOMBERS_NOTEBOOK_EVENT_*, z64save.h;
 * sPersistentCycleWeekEventRegs, z_sram_NES.c: 2 Ship 2 Harkinian 4.0.2, CC0-1.0).
 *
 * A row waits for its person, and names no mask or present, which the Notebook's own page holds back too (MM-54).
 */
type Row = readonly [person: string, index: number, mask: number, label: string];

export const NOTEBOOK_DEEDS: readonly Row[] = [
    ['bombers', 70, 0x10, 'The Bombers: their secret code'],
    ['bombers', 70, 0x20, 'The Bombers: the Notebook itself'],
    ['anju', 68, 0x10, 'Anju: a room at the inn'],
    ['anju', 68, 0x20, 'Anju: a promise to meet her at midnight'],
    ['anju', 68, 0x80, 'Anju: her letter, to post for her'],
    ['anju', 68, 0x40, 'Anju: a promise to find the one she waits for'],
    ['kafei', 69, 0x02, 'Kafei: the keepsake he hands you'],
    ['kafei', 69, 0x04, 'Kafei: his keepsake, given to Anju'],
    ['kafei', 69, 0x08, 'Kafei: out of the thief’s hideout with him'],
    ['kafei', 72, 0x04, 'Kafei and Anju: together again'],
    ['curiosity_shop_man', 70, 0x02, 'Curiosity Shop owner: the mask he hands over at the back door'],
    ['curiosity_shop_man', 70, 0x04, 'Curiosity Shop owner: the mail he hands over'],
    ['curiosity_shop_man', 71, 0x20, 'Curiosity Shop owner: the mask he sells'],
    ['bomb_shop_lady', 72, 0x08, 'The Bomb Shop owner’s mother: her thanks for stopping the thief'],
    ['romani', 69, 0x10, 'Romani: a promise to help her at night'],
    ['romani', 69, 0x20, 'Romani: the barn kept safe until dawn'],
    ['romani', 69, 0x40, 'Romani: her thanks, in a bottle'],
    ['cremia', 69, 0x80, 'Cremia: her milk brought safely to town'],
    ['cremia', 70, 0x01, 'Cremia: her thanks for the ride'],
    ['mayor_dotour', 70, 0x40, 'Mayor Dotour: the meeting settled, for a Piece of Heart'],
    ['madame_aroma', 71, 0x10, 'Madame Aroma: the mask for her search'],
    ['madame_aroma', 70, 0x08, 'Madame Aroma: the mail handed to her'],
    ['gorman', 72, 0x01, 'Gorman: moved by a song in the Milk Bar'],
    ['postman', 69, 0x01, 'The Postman: a letter in one of his boxes'],
    ['postman', 71, 0x08, 'The Postman: his counting game, for a Piece of Heart'],
    ['postman', 72, 0x02, 'The Postman: free to leave, and grateful'],
    ['rosa_sisters', 70, 0x80, 'The Rosa Sisters: a dance taught, for a Piece of Heart'],
    ['toilet_hand', 71, 0x01, 'The hand in the inn’s toilet: some paper, for a Piece of Heart'],
    ['anjus_grandmother', 71, 0x02, 'The innkeeper’s grandmother: the short story'],
    ['anjus_grandmother', 71, 0x04, 'The innkeeper’s grandmother: the long story'],
    ['kamaro', 72, 0x10, 'Kamaro: his dance, passed on'],
    ['grog', 71, 0x40, 'Grog: his chicks grown up'],
    ['gorman_brothers', 71, 0x80, 'The Gorman Brothers: beaten in a race'],
    ['shiro', 72, 0x20, 'Shiro: something for his strength'],
    ['guru_guru', 72, 0x40, 'Guru-Guru: his story heard'],
];

const known = (person: string) => ({ flag: `met_${person}` });

const people: AchievementThing[] = MM_NOTEBOOK_MET.map(([id, index, mask]) => {
    const title = NOTEBOOK_TITLES[id];
    if (title === undefined) throw new Error(`no title for the notebook's ${id}`);
    return { label: title, met: mmWeekEvent(index, mask), revealWhen: known(id) };
});

export const NOTEBOOK_MARKS: readonly AchievementThing[] = [
    ...people,
    ...NOTEBOOK_DEEDS.map(([person, index, mask, label]) => ({
        label,
        met: mmWeekEvent(index, mask),
        revealWhen: known(person),
    })),
];
