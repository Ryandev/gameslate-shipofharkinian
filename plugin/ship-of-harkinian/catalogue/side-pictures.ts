import type { StepPicture } from '../../zelda/step-pictures.js';

/*
 * The small picture at the head of each side quest's row (OOT-186): what it wins, or whoever it is about where the
 * prize alone would say less. Never more than the row's own words tell.
 */
export const SIDE_PICTURES: Readonly<Record<string, StepPicture>> = {
    skulltula_house_10: { icon: 'adults_wallet' },
    skulltula_house_20: { icon: 'stone_of_agony' },
    skulltula_house_30: { icon: 'giants_wallet' },
    skulltula_house_40: { icon: 'bombchu' },
    skulltula_house_50: { icon: 'heart_piece' },
    /* the archive's Rupee is no picture the pack makes: what it is paid in */
    skulltula_house_100: { icon: 'gold_skulltula' },
    biggoron_trade: { item: 'biggoron_sword' },
    mask_shop: { icon: 'person_happy_mask_salesman' },
    /* no picture of the horse, so the girl her row starts with */
    epona: { actor: 'malon' },
    gerudo_training: { item: 'ice_arrows' },
    fire_arrows_quest: { item: 'fire_arrows' },
    diving_scale: { item: 'golden_scale' },
    song_sun_quest: { item: 'song_sun' },
    song_storms_quest: { item: 'song_storms' },
    spell_dins_fire: { item: 'dins_fire' },
    spell_farores_wind: { item: 'farores_wind' },
    spell_nayrus_love: { item: 'nayrus_love' },
};
