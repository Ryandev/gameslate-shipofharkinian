/*
 * The Majora's Mask Map tokens drawn as a person's Characters picture (MM-22): token slug →
 * the person's id in portraits.ts. Written by hand, apart from the table it checks, so a token
 * that stops being drawn from its picture fails the tests. Only tests import this.
 */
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
    gorman_troupe: 'gorman',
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
