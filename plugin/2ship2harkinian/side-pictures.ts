import type { StepPicture } from '../zelda/step-pictures.js';

/*
 * The small picture at the head of each side quest's and each Bombers' Notebook row (MM-197): whoever it is about, or
 * what it is for. Never more than the row's own words tell, before its person is met or its prize won.
 */
export const SIDE_PICTURES: Readonly<Record<string, StepPicture>> = {
    /* the archive has no icon of the town's fairy, so the one she is */
    fairy_clock_town: { actor: 'great_fairy' },
    fairy_clock_town_anywhere: { actor: 'great_fairy' },
    fairy_woodfall: { icon: 'stray_fairy_woodfall' },
    fairy_snowhead: { icon: 'stray_fairy_snowhead' },
    fairy_great_bay: { icon: 'stray_fairy_great_bay' },
    fairy_stone_tower: { icon: 'stray_fairy_stone_tower' },
    spider_swamp: { icon: 'gold_skulltula' },
    spider_ocean: { icon: 'gold_skulltula' },
};

/** By the entry's id in `MM_BOMBER_SCHEDULE`. */
export const NOTEBOOK_PICTURES: Readonly<Record<string, StepPicture>> = {
    kafeis_mask_aroma: { actor: 'madame_aroma' },
    anju_inn_key: { icon: 'room_key' },
    anju_kafei_talk: { actor: 'anju' },
    romani_practice: { actor: 'romani' },
    anju_midnight_letter: { icon: 'letter_to_kafei' },
    sakon_robbery: { actor: 'sakon' },
    romani_aliens: { actor: 'romani' },
    kamaro_dance: { actor: 'kamaro' },
    guru_guru_laundry: { actor: 'guru_guru' },
    cucco_shack_grog: { actor: 'grog' },
    gorman_horse_race: { actor: 'gorman_bros' },
    mountain_smithy_gilded: { actor: 'zubora' },
    /* never Kafei: what the curse made of him is his own to show. His letter is what the row waits for */
    kafei_pendant_day2: { icon: 'letter_to_kafei' },
    cremia_milk_escort: { actor: 'cremia' },
    milk_bar_gorman_troupe: { actor: 'toto' },
    /* the man in the back room, whom the title starts with */
    day3_curiosity_and_sakon: { actor: 'curiosity_shop_man' },
};
