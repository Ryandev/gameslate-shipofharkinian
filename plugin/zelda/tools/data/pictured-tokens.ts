import type { ModelPick } from '../model.js';

/*
 * The Map tokens drawn as a person's Characters picture (OOT-24, MM-22): token slug → the
 * person's id in portraits.ts. Written by hand, apart from the tables it checks, so a token
 * that stops being drawn from its picture fails the tests. Only tests import this.
 */
export const OOT_PICTURED_TOKENS: Readonly<Record<string, string>> = {
    dampe: 'dampe',
    darunia: 'darunia',
    ingo: 'ingo',
    kaepora_gaebora: 'kaepora_gaebora',
    malon: 'malon_and_talon',
    mido: 'mido',
    nabooru: 'nabooru',
    princess_ruto: 'ruto_and_king_zora',
    princess_zelda: 'princess_zelda',
    rauru: 'rauru',
    saria: 'saria',
    sheik: 'sheik',
};

export const MM_PICTURED_TOKENS: Readonly<Record<string, string>> = {
    anju: 'anju',
    bomb_shop_lady: 'bomb_shop_lady',
    bomber: 'bombers',
    cremia: 'cremia',
    curiosity_shop_man: 'curiosity_shop_man',
    darmanis_ghost: 'darmani',
    deku_butler: 'deku_butler',
    giant: 'four_giants',
    gorman: 'gorman',
    gorman_bros: 'gorman_brothers',
    grog: 'grog',
    guru_guru: 'guru_guru',
    happy_mask_salesman: 'happy_mask_salesman',
    kamaro: 'kamaro',
    lulu: 'lulu',
    madame_aroma: 'madame_aroma',
    mayor_dotour: 'mayor_dotour',
    mikau: 'mikau',
    pamelas_father: 'pamela_and_her_father',
    postman: 'postman',
    romani: 'romani',
    rosa_sister: 'rosa_sisters',
    shiro: 'shiro',
    toto: 'toto',
};

/**
 * The props and other actors' skeletons a token must not draw (MM-22): token slug → the
 * skeleton in its object that the first-skeleton guess drew.
 */
export const MM_TOKENS_NOT_THEIR_PROP: Readonly<Record<string, string>> = {
    happy_mask_salesman: 'gDekuMaskSkel',
    goron_elder: 'gGoronElderDrumSkel',
    monkey: 'gMonkeyHangingRopeSkel',
    odolwa: 'gOdolwaBugSkel',
    redead: 'gGibdoSkel',
    kaepora_gaebora: 'gOwlFlyingSkel',
};

/** As MM_TOKENS_NOT_THEIR_PROP (and the other actor sharing the object, each way), for Ocarina of Time (OOT-24). */
export const OOT_TOKENS_NOT_THEIR_PROP: Readonly<Record<string, string>> = {
    dead_hand: 'object_dh_Skel_000BD8',
    dinolfos: 'gZfLizalfosSkel',
    flare_dancer: 'gFlareDancerCoreSkel',
    gibdo: 'gRedeadSkel',
    iron_knuckle: 'gIronKnuckleDefeatSkel',
    kaepora_gaebora: 'gOwlFlyingSkel',
    koume_kotake: 'gKoumeSkel',
    lizalfos: 'gZfDinolfosSkel',
    moblin: 'gEnMbClubSkel',
    redead: 'gGibdoSkel',
    white_wolfos: 'gWolfosNormalSkel',
    wolfos: 'gWolfosWhiteSkel',
};

/**
 * What else each Ocarina of Time token was looked at with (OOT-24): token slug → the animation,
 * display lists or texture picked by hand, where the guess drew a wrong pose or every list.
 */
export const OOT_TOKENS_DRAWN_WITH: Readonly<Record<string, ModelPick>> = {
    biri: { anim: 'gBiriDefaultAnim', eyes: 'gBiriTentacles0Tex' },
    blade_trap: { lists: ['gSlidingBladeTrapDL'] },
    cucco_lady: { anim: 'gObjOsAnim_07D0', animObject: 'object_os_anime', eyes: 'gCuccoLadyEyeOpenTex' },
    dark_link: { anim: 'gPlayerAnim_link_normal_wait', animObject: 'gameplay_keep' },
    dead_hand: { anim: 'object_dh_Anim_005880' },
    flare_dancer: { anim: 'gFlareDancerGettingUpAnim' },
    flying_pot: { lists: ['gPotDL'] },
    freezard: { lists: ['gFreezardIntactDL'] },
    gerudo_thief: { eyes: 'gGerudoRedEyeOpenTex' },
    goron: { anim: 'gGoronAnim_0021D0', eyes: 'gGoronCsEyeOpenTex' },
    great_fairy: { anim: 'gGreatFairySittingAnim', eyes: 'gGreatFairyEyeOpenTex' },
    iron_knuckle: { anim: 'gIronKnuckleWalkAnim' },
    kokiri: { anim: 'gKokiriStandingAnim', animObject: 'object_os_anime' },
    koume_kotake: { eyes: 'gKotakeKoumeEyeOpenTex' },
    medigoron: { anim: 'object_gm_Anim_0002B8', animObject: 'object_gm', eyes: 'gGoronCsEyeOpenTex' },
    moblin: { anim: 'gEnMbSpearStandStillAnim' },
    spike: { lists: ['gEnNyMetalBodyDL', 'gEnNyRockBodyDL', 'gEnNySpikeDL'] },
    tailpasaran: { lists: ['gTailpasaranHeadDL'] },
    white_wolfos: { eyes: 'gWolfosWhiteEyeOpenTex' },
    wolfos: { eyes: 'gWolfosNormalEyeOpenTex' },
};

/** The names an Ocarina of Time actor is labelled with that have no token yet (#4): only shrinks. */
export const OOT_LABELS_WITH_NO_TOKEN: readonly string[] = [
    'barinade',
    'biggoron',
    'bongo_bongo',
    'cucco_chaser',
    'cursed_son',
    'dancing_couple',
    'deku_scrub',
    'fire_keese',
    'ganon',
    'ganondorf',
    'gerudo_official',
    'hylian_soldier',
    'ice_keese',
    'king_dodongo',
    'morpha',
    'muscle_block',
    'parasitic_tentacle',
    'phantom_ganon',
    'poe_guide',
    'queen_gohma',
    'rooftop_man',
    'shooting_gallery_operator',
    'skulltula_family',
    'skullwalltula',
    'townsperson',
    'twinrova',
    'volvagia',
];
