import type { ModelPick } from '../model.js';

/*
 * The Characters entries' pictures (the maintainer, 2026-12-21: "the only thing I'd add is images
 * if you can, like how enemies have pictures"): each person's model, drawn as an actor token is,
 * by the person's id in the game's manual. The object is the one the decomp's actor for that
 * person loads (zeldaret/oot, zeldaret/mm: the overlay's ObjectId), and its skeleton, idle
 * animation and face textures are picked by name where the guess draws the wrong ones (ModelPick).
 * Each was drawn from the archives and looked at before it went in.
 *
 * No picture, as no file gives a right one: Navi, Tatl and Tael (lights drawn from
 * gameplay_keep, no model of their own) and the Great Deku Tree (part of its scene); Koume and
 * Kotake (object_tru, Koume's, faced away as tried for a picture; object_tro, tried for Kotake, is
 * Koume's kiosk and draws garbled: Kotake's own object_trt is untried as a picture), Pamela (her face is a
 * third segment texture the token renderer doesn't draw) and Kafei (object_test3 is the child the
 * curse made him, which his text keeps back).
 */

export interface Portrait {
    objectDir: string;
    pick: ModelPick;
}

const plain = (objectDir: string): Portrait => ({ objectDir, pick: {} });

export const OOT_PORTRAITS: Readonly<Record<string, Portrait>> = {
    saria: plain('object_sa'),
    mido: plain('object_md'),
    /* object_owl lists its flying skeleton first, all wings */
    kaepora_gaebora: { objectDir: 'object_owl', pick: { skel: 'gOwlPerchingSkel', anim: 'gOwlPerchAnim' } },
    /* the entry's first name */
    malon_and_talon: plain('object_ma1'),
    /* EnIn_Draw: segment 8 his eyes, segment 9 his head's shading */
    ingo: { objectDir: 'object_in', pick: { eyes: 'gIngoEyeOpenTex', mouth: 'gIngoHeadGradient2Tex' } },
    /* En_Zl1, "Child Princess Zelda (at window)": as Link meets her */
    princess_zelda: plain('object_zl1'),
    impa: plain('object_im'),
    /* the young Ganondorf of the castle, not the final battle's (object_ganon) */
    ganondorf: { objectDir: 'object_gndd', pick: { anim: 'gYoungGanondorfArmsCrossedAnim' } },
    happy_mask_salesman: plain('object_os'),
    dampe: plain('object_tk'),
    darunia: plain('object_du'),
    /* the entry's first name, as a child, as Link meets her in Jabu-Jabu */
    ruto_and_king_zora: { objectDir: 'object_ru1', pick: { anim: 'gRutoChildWaitHandsOnHipsAnim' } },
    sheik: { objectDir: 'object_xc', pick: { anim: 'gSheikArmsCrossedIdleAnim' } },
    rauru: plain('object_rl'),
    nabooru: { objectDir: 'object_nb', pick: { anim: 'gNabooruStandingHandsOnHipsAnim' } },
};

export const MM_PORTRAITS: Readonly<Record<string, Portrait>> = {
    skull_kid: plain('object_stk'),
    /* object_osn lists the Deku Mask's skeleton first */
    happy_mask_salesman: {
        objectDir: 'object_osn',
        pick: { skel: 'gHappyMaskSalesmanSkel', anim: 'gHappyMaskSalesmanIdleAnim' },
    },
    deku_butler: plain('object_dnj'),
    darmani: plain('object_gg'),
    mikau: plain('object_zog'),
    lulu: plain('object_zov'),
    /* her father as a man: the text keeps his curse back, so his first skeleton (the Gibdo) would
     * tell it */
    pamela_and_her_father: {
        objectDir: 'object_harfgibud',
        pick: { skel: 'gPamelasFatherHumanSkel', anim: 'gPamelasFatherArmsFoldedAnim' },
    },
    four_giants: plain('object_giant'),
    bombers: plain('object_cs'),
    anju: plain('object_an1'),
    curiosity_shop_man: plain('object_fsn'),
    bomb_shop_lady: plain('object_bba'),
    romani: plain('object_ma1'),
    cremia: plain('object_ma2'),
    mayor_dotour: { objectDir: 'object_dt', pick: { anim: 'gDotourWaitAnim' } },
    madame_aroma: plain('object_al'),
    toto: plain('object_zm'),
    /* En_Gm loads object_in2; EnGm_Draw's first eye texture (no file is named "Eye") */
    gorman: {
        objectDir: 'object_in2',
        pick: { anim: 'object_in2_Anim_009CDC', eyes: 'object_in2_Tex_0054A8' },
    },
    postman: plain('object_mm'),
    rosa_sisters: plain('object_rz'),
    toilet_hand: plain('object_bjt'),
    anjus_grandmother: plain('object_nb'),
    /* En_Yb dances with one of Link's animations */
    kamaro: {
        objectDir: 'object_yb',
        pick: { anim: 'gPlayerAnim_alink_dance_loop', animObject: 'gameplay_keep' },
    },
    grog: plain('object_hs'),
    gorman_brothers: plain('object_in'),
    shiro: plain('object_sdn'),
    guru_guru: plain('object_fu'),
};

/** The icon a person's picture is built as, and their Ref entry names. */
export const portraitIcon = (personId: string) => `person_${personId}`;
