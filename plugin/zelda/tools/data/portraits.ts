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
 * Koume's kiosk and draws garbled: Kotake's own object_trt is untried as a picture), Pamela (her entry
 * is her father's too, and shows him) and Kafei (object_test3 is the child the
 * curse made him, which his text keeps back).
 */

export interface Portrait {
    objectDir: string;
    pick: ModelPick;
}

const plain = (objectDir: string): Portrait => ({ objectDir, pick: {} });

export const OOT_PORTRAITS: Readonly<Record<string, Portrait>> = {
    /* EnSa_Draw: segments 8 and 9 an eye each, 0x0a the mouth */
    saria: {
        objectDir: 'object_sa',
        pick: { segments: { 0x09: 'gSariaEyeOpenTex', 0x0a: 'gSariaMouthClosed2Tex' } },
    },
    mido: plain('object_md'),
    /* object_owl lists its flying skeleton first, all wings */
    kaepora_gaebora: { objectDir: 'object_owl', pick: { skel: 'gOwlPerchingSkel', anim: 'gOwlPerchAnim' } },
    /* the entry's first name */
    malon_and_talon: {
        objectDir: 'object_ma1',
        /* EnMa1_OverrideLimbDraw: her thighs are hidden under her dress */
        pick: { limbs: { gMalonChildLeftThighDL: [], gMalonChildRightThighDL: [] } },
    },
    /* EnIn_Draw: segment 8 his eyes, segment 9 his head's shading */
    ingo: { objectDir: 'object_in', pick: { eyes: 'gIngoEyeOpenTex', mouth: 'gIngoHeadGradient2Tex' } },
    /* En_Zl1, "Child Princess Zelda (at window)": as Link meets her, her legs hidden */
    princess_zelda: {
        objectDir: 'object_zl1',
        pick: {
            eyes: 'gChildZelda1EyeOpenLookingRightTex',
            segments: { 0x09: 'gChildZelda1EyeOpenLookingLeftTex', 0x0a: 'gChildZelda1MouthNeutralTex' },
            limbs: {
                gChildZelda1LeftLegDL: [],
                gChildZelda1LeftFootDL: [],
                gChildZelda1RightLegDL: [],
                gChildZelda1RightFootDL: [],
            },
        },
    },
    impa: plain('object_im'),
    /* the young Ganondorf of the castle, not the final battle's (object_ganon) */
    ganondorf: { objectDir: 'object_gndd', pick: { anim: 'gYoungGanondorfArmsCrossedAnim' } },
    happy_mask_salesman: plain('object_os'),
    dampe: plain('object_tk'),
    /* EnDu_Draw: segment 0x0a his nose */
    darunia: {
        objectDir: 'object_du',
        pick: { mouth: 'gDaruniaMouthSeriousTex', segments: { 0x0a: 'gDaruniaNoseSeriousTex' } },
    },
    /* the entry's first name, as a child, as Link meets her in Jabu-Jabu */
    ruto_and_king_zora: { objectDir: 'object_ru1', pick: { anim: 'gRutoChildWaitHandsOnHipsAnim' } },
    sheik: { objectDir: 'object_xc', pick: { anim: 'gSheikArmsCrossedIdleAnim' } },
    /* func_80AE7D94's eyes (z_en_rl.c): no file is named "Eye" */
    rauru: { objectDir: 'object_rl', pick: { eyes: 'object_rl_Tex_003620' } },
    nabooru: { objectDir: 'object_nb', pick: { anim: 'gNabooruStandingHandsOnHipsAnim' } },
};

export const MM_PORTRAITS: Readonly<Record<string, Portrait>> = {
    /* DmStk_PostLimbDraw: his face and eyes under the mask he wears, and an open hand; his skeleton's
     * own head has a hole there */
    skull_kid: {
        objectDir: 'object_stk',
        pick: {
            limbs: {
                gSkullKidHeadWithLipsDL: [
                    'objects/object_stk/gSkullKidNormalHeadDL',
                    'objects/object_stk/gSkullKidNormalEyesDL',
                    'objects/object_stk/gSkullKidMajorasMask1DL',
                ],
                gSkullKidLeftHandAndFluteDL: ['objects/object_stk/gSkullKidOpenLeftHandDL'],
            },
        },
    },
    /* object_osn lists the Deku Mask's skeleton first */
    happy_mask_salesman: {
        objectDir: 'object_osn',
        pick: {
            skel: 'gHappyMaskSalesmanSkel',
            anim: 'gHappyMaskSalesmanIdleAnim',
            mouth: 'gHappyMaskSalesmanSmileTex',
        },
    },
    /* EnDno_PostLimbDraw draws one ring of petals at a time: open, as he flies, the upper */
    deku_butler: {
        objectDir: 'object_dnj',
        pick: { limbs: { gDekuButlerParasolLowerPetalsDL: [], gDekuButlerParasolMiddlePetalsDL: [] } },
    },
    /* the first eyes of each actor's own list (z_en_gg.c, z_en_zog.c), as with every "object_…_Tex_"
     * below: no file of theirs is named "Eye" */
    darmani: { objectDir: 'object_gg', pick: { eyes: 'object_gg_Tex_009260' } },
    mikau: {
        objectDir: 'object_zog',
        pick: { eyes: 'object_zog_Tex_024750', mouth: 'object_zog_Tex_025F50' },
    },
    /* EnZov_Draw: segment 8 her mouth, 9 her eyes */
    lulu: {
        objectDir: 'object_zov',
        pick: { segments: { 0x08: 'gLuluMouthClosedTex', 0x09: 'gLuluEyeOpenTex' } },
    },
    /* her father as a man: the text keeps his curse back, so his first skeleton (the Gibdo) would
     * tell it */
    pamela_and_her_father: {
        objectDir: 'object_harfgibud',
        pick: { skel: 'gPamelasFatherHumanSkel', anim: 'gPamelasFatherArmsFoldedAnim' },
    },
    /* EnGiant_PostLimbDrawOpa: the beard hangs from his head, which is his whole body */
    four_giants: {
        objectDir: 'object_giant',
        pick: {
            anim: 'gGiantIdleAnim',
            limbs: {
                gGiantHeadDL: ['objects/object_giant/gGiantHeadDL', 'objects/object_giant/gGiantBeardDL'],
            },
        },
    },
    /* z_en_bombers.c: segment 9 the number on the shirt's back; two limbs always hidden;
     * segment 10 the cap's colour, red for number one */
    bombers: {
        objectDir: 'object_cs',
        pick: {
            eyes: 'object_cs_Tex_00C520',
            mouth: 'object_cs_Tex_00E620',
            limbs: { object_cs_DL_009F80: [], object_cs_DL_009578: [] },
            colours: { segments: { 0x0a: { prim: [132, 0, 0] } } },
        },
    },
    anju: plain('object_an1'),
    /* z_en_fsn.c: no toupee, and glasses on his head */
    curiosity_shop_man: {
        objectDir: 'object_fsn',
        pick: {
            limbs: {
                gFsnToupeeDL: [],
                gFsnHeadDL: [
                    'objects/object_fsn/gFsnHeadDL',
                    'objects/object_fsn/gFsnGlassesFrameDL',
                    'objects/object_fsn/gFsnGlassesLensesDL',
                ],
            },
        },
    },
    bomb_shop_lady: plain('object_bba'),
    /* each one's first mouth, not the frown the guess takes (z_en_ma_yto.c) */
    romani: { objectDir: 'object_ma1', pick: { mouth: 'gRomaniMouthHappyTex' } },
    cremia: { objectDir: 'object_ma2', pick: { mouth: 'gCremiaMouthNormalTex' } },
    /* EnDt_Draw: segment 9 his eyebrows */
    mayor_dotour: { objectDir: 'object_dt', pick: { anim: 'gDotourWaitAnim', mouth: 'gDotourEyebrowMidTex' } },
    madame_aroma: plain('object_al'),
    toto: plain('object_zm'),
    /* En_Gm loads object_in2; EnGm_Draw's first eye texture (no file is named "Eye") */
    gorman: {
        objectDir: 'object_in2',
        pick: { anim: 'object_in2_Anim_009CDC', eyes: 'object_in2_Tex_0054A8' },
    },
    postman: { objectDir: 'object_mm', pick: { eyes: 'object_mm_Tex_002950' } },
    /* EnRz_Draw: segment 9 their eyes */
    rosa_sisters: { objectDir: 'object_rz', pick: { mouth: 'object_rz_Tex_00BC50' } },
    toilet_hand: plain('object_bjt'),
    anjus_grandmother: plain('object_nb'),
    /* En_Yb dances with one of Link's animations */
    kamaro: {
        objectDir: 'object_yb',
        pick: { anim: 'gPlayerAnim_alink_dance_loop', animObject: 'gameplay_keep' },
    },
    /* EnHs_OverrideLimbDraw always hides this hair */
    grog: { objectDir: 'object_hs', pick: { limbs: { object_hs_DL_004140: [] } } },
    /* z_en_in.c: segment 9 the head's shading */
    gorman_brothers: {
        objectDir: 'object_in',
        pick: { eyes: 'object_in_Tex_0035E0', mouth: 'object_in_Tex_003520' },
    },
    shiro: plain('object_sdn'),
    /* z_en_guruguru.c: his eyes shut as he plays; the angry face is for one line of his */
    guru_guru: {
        objectDir: 'object_fu',
        pick: { eyes: 'gGuruGuruEyeClosedTex', mouth: 'gGuruGuruMouthOpenTex' },
    },
};

/** The icon a person's picture is built as, and their Ref entry names. */
export const portraitIcon = (personId: string) => `person_${personId}`;
