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
    anjus_grandma: 'anjus_grandmother',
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
 * What each token was looked at with (OOT-24, MM-22): token slug → its object, and the skeleton,
 * animation, display lists, textures and colours picked by hand, where the guess drew a wrong pose,
 * another's face or every list. A row changes only with a new look at the picture drawn from it.
 */
export const OOT_TOKENS_DRAWN_WITH: Readonly<Record<string, readonly [objectDir: string, pick: ModelPick]>> = {
    barinade: ['object_bv', { skel: 'gBarinadeBodySkel', anim: 'gBarinadeBodyAnim' }],
    big_poe: [
        'object_po_field',
        {
            limbs: {
                gPoeFieldSkelLimbsLimb_0069A0DL_004F60: ['objects/object_po_field/gBigPoeFaceDL'],
                gPoeFieldSkelLimbsLimb_0069F4DL_005328: ['objects/object_po_field/gBigPoeCloakDL'],
                gPoeFieldSkelLimbsLimb_006A00DL_004DF8: ['objects/object_po_field/gBigPoeBodyDL'],
                gPoeFieldLanternDL: [
                    'objects/object_po_field/gPoeFieldLanternDL',
                    'objects/object_po_field/gPoeFieldLanternTopDL',
                ],
            },
        },
    ],
    biggoron: ['object_oF1d_map', { anim: 'gGoronAnim_0021D0', eyes: 'gGoronCsEyeOpenTex' }],
    biri: ['object_bl', { anim: 'gBiriDefaultAnim', eyes: 'gBiriTentacles0Tex' }],
    blade_trap: ['object_trap', { lists: ['gSlidingBladeTrapDL'] }],
    bongo_bongo: ['object_sst', { skel: 'gBongoHeadSkel', anim: 'gBongoHeadEyeOpenIdleAnim', hangs: true }],
    carpenters_son: ['object_hs', { limbs: { object_hs_DL_0042A0: [], object_hs_DL_004140: [] } }],
    cucco_chaser: ['object_gr', { skel: 'gNiwGirlSkel', anim: 'gNiwGirlRunAnim' }],
    cucco_lady: [
        'object_ane',
        { anim: 'gObjOsAnim_07D0', animObject: 'object_os_anime', eyes: 'gCuccoLadyEyeOpenTex' },
    ],
    cursed_rich_man: [
        'object_ssh',
        {
            eyes: 'object_ssh_Tex_0007E0',
            limbs: {
                object_ssh_DL_004510: ['objects/object_ssh/object_ssh_DL_0046C0'],
                object_ssh_DL_003CD0: ['objects/object_ssh/object_ssh_DL_004080'],
                object_ssh_DL_004D28: ['objects/object_ssh/object_ssh_DL_004DE8'],
            },
        },
    ],
    cursed_son: ['object_ssh', { eyes: 'object_ssh_Tex_0007E0' }],
    dancing_couple: ['object_mu', { skel: 'gDancingCoupleSkel', anim: 'gDancingCoupleAnim' }],
    dark_link: ['object_torch2', { anim: 'gPlayerAnim_link_normal_wait', animObject: 'gameplay_keep' }],
    dead_hand: ['object_dh', { skel: 'object_dh_Skel_007E88', anim: 'object_dh_Anim_005880' }],
    deku_scrub: ['object_hintnuts', { skel: 'gHintNutsSkel', anim: 'gHintNutsStandAnim' }],
    flare_dancer: ['object_fw', { skel: 'gFlareDancerSkel', anim: 'gFlareDancerGettingUpAnim' }],
    flying_pot: ['gameplay_dangeon_keep', { lists: ['gPotDL'] }],
    freezard: [
        'object_fz',
        {
            lists: ['gFreezardIntactDL'],
            tints: { gFreezardIntactDL: { dark: [200, 200, 200], bright: [155, 255, 255] } },
        },
    ],
    ganon: ['object_ganon2', { skel: 'gGanonSkel', anim: 'gGanonStunEndToWalkAnim' }],
    ganondorf: [
        'object_ganon',
        { skel: 'gGanondorfSkel', anim: 'gGanondorfFloatAnim', animObject: 'object_ganon_anime1' },
    ],
    gerudo_guard: [
        'object_ge1',
        {
            limbs: {
                gGerudoWhiteHeadDL: [
                    'objects/object_ge1/gGerudoWhiteHeadDL',
                    'objects/object_ge1/gGerudoWhiteHairstyleStraightFringeDL',
                ],
            },
        },
    ],
    gerudo_official: [
        'object_geldb',
        {
            skel: 'gGerudoRedSkel',
            anim: 'gGerudoRedStandAnim',
            eyes: 'gGerudoRedEyeOpenTex',
            limbs: {
                gGerudoRedSkelLimbsLimb_00A318DL_0099A8: [],
                gGerudoRedSkelLimbsLimb_00A360DL_0097D0: [],
                gGerudoRedSkelLimbsLimb_00A39CDL_009460: [],
            },
        },
    ],
    gerudo_thief: ['object_geldb', { eyes: 'gGerudoRedEyeOpenTex' }],
    goron: ['object_oF1d_map', { anim: 'gGoronAnim_0021D0', eyes: 'gGoronCsEyeOpenTex' }],
    great_fairy: [
        'object_dy_obj',
        {
            anim: 'gGreatFairySittingAnim',
            eyes: 'gGreatFairyEyeOpenTex',
            segments: { 0x0a: 'gGreatFairyMouthClosedTex' },
        },
    ],
    hylian_soldier: ['object_sd', { anim: 'gEnHeishiIdleAnim' }],
    iron_knuckle: [
        'object_ik',
        {
            skel: 'gIronKnuckleSkel',
            anim: 'gIronKnuckleWalkAnim',
            limbs: {
                gIronKnuckleNabooruHelmetDL: ['objects/object_ik/gIronKnuckleHelmetDL'],
                gIronKnuckleShockedNabooruHeadDL: ['objects/object_ik/gIronKnuckleGerudoHeadDL'],
                gIronKnuckleTorsoDL: [],
                object_ik_DL_01C6D8: [],
            },
        },
    ],
    king_dodongo: [
        'object_kingdodongo',
        { skel: 'object_kingdodongo_Skel_01B310', anim: 'object_kingdodongo_Anim_004E0C' },
    ],
    kokiri: ['object_km1', { anim: 'gKokiriStandingAnim', animObject: 'object_os_anime' }],
    koume_kotake: ['object_tr', { skel: 'gKotakeSkel', eyes: 'gKotakeKoumeEyeOpenTex' }],
    medigoron: [
        'object_oF1d_map',
        { anim: 'object_gm_Anim_0002B8', animObject: 'object_gm', eyes: 'gGoronCsEyeOpenTex' },
    ],
    moblin: ['object_mb', { skel: 'gEnMbSpearSkel', anim: 'gEnMbSpearStandStillAnim' }],
    morpha: [
        'object_mo',
        {
            lists: ['gMorphaCoreNucleusDL'],
            tints: { gMorphaCoreNucleusDL: { dark: [110, 0, 0], bright: [255, 100, 65] } },
        },
    ],
    muscle_block: ['object_brob', { anim: 'object_brob_Anim_001678' }],
    parasitic_tentacle: ['object_bxa', { lists: ['object_bxa_DL_000890'], eyes: 'object_bxa_Tex_0024F0', hangs: true }],
    phantom_ganon: ['object_gnd', { skel: 'gPhantomGanonSkel', anim: 'gPhantomGanonNeutralAnim' }],
    poe_guide: ['object_po_field', { skel: 'gPoeFieldSkel', anim: 'gPoeFieldFloatAnim' }],
    queen_gohma: ['object_goma', { skel: 'gGohmaSkel', anim: 'gGohmaIdleCrouchedAnim' }],
    rooftop_man: ['object_ani', { skel: 'gRoofManSkel', anim: 'gRoofManIdleAnim' }],
    running_man: ['object_mm', { segments: { 0x08: 'gRunningManMouthClosedTex' } }],
    shooting_gallery_operator: [
        'object_ossan',
        {
            skel: 'gObjectOssanSkel',
            anim: 'gObjectOssanAnim_000338',
            limbs: {
                gObjectOssanSkelLimbsLimb_009B0CDL_007428: ['objects/object_ossan/gObjectOssanEnSyatekiManDL_007E28'],
            },
        },
    ],
    skulltula_family: [
        'object_ahg',
        {
            anim: 'sParentDanceAnim',
            animObject: 'overlays/ovl_En_Sth',
            limbs: { object_ahg_DL_0030F0: ['overlays/ovl_En_Sth/D_80B0A050'] },
        },
    ],
    spike: ['object_ny', { lists: ['gEnNyMetalBodyDL', 'gEnNyRockBodyDL', 'gEnNySpikeDL'] }],
    tailpasaran: ['object_tp', { lists: ['gTailpasaranHeadDL'] }],
    talon: ['object_ta', { mouth: 'gTalonHeadSkinTex' }],
    tektite: [
        'object_tite',
        {
            segments: {
                0x08: 'object_tite_Tex_001300',
                0x09: 'object_tite_Tex_001700',
                0x0a: 'object_tite_Tex_001900',
            },
        },
    ],
    townsperson: [
        'object_boj',
        {
            anim: 'gObjOsAnim_42AC',
            animObject: 'object_os_anime',
            segments: { 0x0a: 'object_boj_Tex_0005FC' },
        },
    ],
    treasure_chest_man: ['object_ts', { eyes: 'object_ts_Tex_000970' }],
    twinrova: [
        'object_tw',
        {
            skel: 'gTwinrovaSkel',
            anim: 'gTwinrovaWindUpAnim',
            segments: { 0x09: 'gTwinrovaEyeOpenTex' },
            limbs: {
                gTwinrovaLeftBroomDL: [],
                gTwinrovaRightBroomDL: [],
                gTwinrovaInvisibleLeftHairBunDL: ['objects/object_tw/gTwinrovaLeftHairBunDL'],
                gTwinrovaInvisibleRightHairBunDL: ['objects/object_tw/gTwinrovaRightHairBunDL'],
                gTwinrovaHairFireJetDL: [],
                gTwinrovaHairFireTrailDL: [],
                gTwinrovaHairIceJetDL: [],
                gTwinrovaHairIceTrailDL: [],
                gTwinrovaBroomFireJetDL: [],
                gTwinrovaBroomFireTrailDL: [],
                gTwinrovaBroomIceJetDL: [],
                gTwinrovaBroomIceTrailDL: [],
            },
        },
    ],
    volvagia: [
        'object_fd2',
        {
            skel: 'gHoleVolvagiaSkel',
            anim: 'gHoleVolvagiaIdleAnim',
            segments: { 0x09: 'gHoleVolvagiaEyeOpenTex' },
            limbs: {
                gHoleVolvagiaSkelLimbsLimb_011838DL_00FF70: [],
                gHoleVolvagiaSkelLimbsLimb_011844DL_010D40: [],
                gHoleVolvagiaSkelLimbsLimb_011850DL_010E98: [],
                gHoleVolvagiaSkelLimbsLimb_01185CDL_010FF8: [],
                gHoleVolvagiaSkelLimbsLimb_011868DL_011160: [],
                gHoleVolvagiaSkelLimbsLimb_011874DL_0112C0: [],
                gHoleVolvagiaSkelLimbsLimb_011880DL_011410: [],
                gHoleVolvagiaSkelLimbsLimb_01188CDL_011560: [],
                gHoleVolvagiaSkelLimbsLimb_011898DL_0116B8: [],
                gHoleVolvagiaSkelLimbsLimb_0118A4DL_010070: [],
                gHoleVolvagiaSkelLimbsLimb_0118B0DL_0101D0: [],
                gHoleVolvagiaSkelLimbsLimb_0118BCDL_010330: [],
                gHoleVolvagiaSkelLimbsLimb_0118C8DL_010490: [],
                gHoleVolvagiaSkelLimbsLimb_0118D4DL_0105F8: [],
                gHoleVolvagiaSkelLimbsLimb_0118E0DL_010758: [],
            },
        },
    ],
    white_wolfos: ['object_wf', { skel: 'gWolfosWhiteSkel', eyes: 'gWolfosWhiteEyeOpenTex' }],
    windmill_man: ['object_fu', { eyes: 'gWindmillManEyeClosedTex', mouth: 'gWindmillManMouthOpenTex' }],
    wolfos: ['object_wf', { skel: 'gWolfosNormalSkel', eyes: 'gWolfosNormalEyeOpenTex' }],
};

/** As OOT_TOKENS_DRAWN_WITH, for Majora's Mask (MM-22). */
export const MM_TOKENS_DRAWN_WITH: Readonly<Record<string, readonly [objectDir: string, pick: ModelPick]>> = {
    anjus_mother: [
        'object_ah',
        {
            anim: 'object_ah_Anim_001860',
            eyes: 'object_ah_Tex_006D70',
            mouth: 'object_ah_Tex_008D70',
        },
    ],
    aviel: [
        'object_geldb',
        {
            anim: 'gGerudoRedHandOnHipWaitAnim',
            eyes: 'gGerudoRedEyeOpenTex',
            limbs: { gGerudoRedVeilDL: [], gGerudoRedRightSwordDL: [], gGerudoRedLeftSwordDL: [] },
        },
    ],
    bad_bat: ['object_bat', { lists: ['gBadBatSetupDL', 'gBadBatBodyDL', 'gBadBatWingsFrame2DL'] }],
    bank_teller: [
        'object_boj',
        {
            anim: 'object_boj_Anim_000AC4',
            limbs: { object_boj_DL_0083A0: ['objects/object_boj/object_boj_DL_00B1D8'] },
        },
    ],
    bean_seller: ['object_ms', { skel: 'gBeanSalesmanSkel', anim: 'gBeanSalesmanEatingAnim' }],
    beaver_bro: ['object_az', { skel: 'gBeaverOlderBrotherSkel', anim: 'gBeaverIdleAnim' }],
    biggoron: ['object_dai', { eyes: 'object_dai_Tex_0107B0' }],
    blade_trap: ['object_trap', { lists: ['object_trap_DL_001400'] }],
    boe: [
        'object_mkk',
        {
            lists: ['gBlackBoeEyesDL', 'gBlackBoeBodyMaterialDL', 'gBlackBoeBodyModelDL'],
            tints: { gBlackBoeBodyModelDL: { dark: [0, 0, 0], bright: [0, 0, 0], puff: true } },
        },
    ],
    bomb_shop_owner: [
        'object_rsn',
        {
            anim: 'gBombShopkeeperSitAtCounterLoopAnim',
            eyes: 'gBombShopkeeperEyeTex',
            limbs: {
                gBombShopkeeperLeftHandDL: [
                    'objects/object_rsn/gBombShopkeeperLeftHandDL',
                    'objects/object_rsn/gBombShopkeeperBombDL',
                ],
            },
        },
    ],
    bomber_guard: [
        'object_cs',
        {
            eyes: 'object_cs_Tex_00C520',
            mouth: 'object_cs_Tex_00E220',
            limbs: { object_cs_DL_009F80: [], object_cs_DL_009578: [], object_cs_DL_009478: [] },
        },
    ],
    chuchu: [
        'object_slime',
        {
            lists: ['gChuchuBodyDL', 'gChuchuEyesDL'],
            segments: { 0x09: 'gChuchuEyeOpenTex' },
            tints: { gChuchuBodyDL: { dark: [50, 255, 0], bright: [255, 255, 0] } },
        },
    ],
    composer_bro: [
        'object_po_composer',
        {
            anim: 'gPoeComposerIdleAnim',
            limbs: {
                gPoeComposerLanternBaseDL: [
                    'objects/object_po_composer/gPoeComposerLanternBaseDL',
                    'objects/object_po_composer/gPoeComposerLanternGlassDL',
                    'objects/object_po_composer/gPoeComposerLanternTopDL',
                ],
            },
        },
    ],
    cursed_man: [
        'object_ssh',
        {
            anim: 'object_ssh_Anim_001494',
            eyes: 'object_ssh_Tex_001970',
            limbs: {
                object_ssh_DL_0056A0: ['objects/object_ssh/object_ssh_DL_005850'],
                object_ssh_DL_004E60: [
                    'objects/object_ssh/object_ssh_DL_005210',
                    'objects/object_ssh/object_ssh_DL_0000D8',
                ],
                object_ssh_DL_005EB8: ['objects/object_ssh/object_ssh_DL_005F78'],
            },
        },
    ],
    dampe: [
        'object_tk',
        {
            eyes: 'object_tk_Tex_004390',
            limbs: {
                object_tk_DL_009750: ['objects/object_tk/object_tk_DL_009750', 'objects/object_tk/object_tk_DL_00B530'],
            },
        },
    ],
    desbreko: ['object_pr', { skel: 'object_pr_Skel_0038B8', anim: 'object_pr_Anim_0021E8' }],
    fighter_pirate: ['object_kz', { anim: 'gFighterPirateWalkAnim' }],
    fisherman: [
        'object_tsn',
        {
            anim: 'object_tsn_Anim_0092FC',
            eyes: 'object_tsn_Tex_0073B8',
            mouth: 'object_tsn_Tex_0073B8',
        },
    ],
    flying_pot: ['gameplay_dangeon_keep', { lists: ['gameplay_dangeon_keep_DL_017EA0'] }],
    freezard: [
        'object_fz',
        {
            lists: ['object_fz_DL_001130'],
            tints: { object_fz_DL_001130: { dark: [200, 200, 200], bright: [155, 255, 255] } },
        },
    ],
    frog: ['object_fr', { eyes: 'gFrogIrisOpenTex', mouth: 'gFrogIrisOpenTex' }],
    gerudo_pirate: [
        'object_ge1',
        {
            limbs: {
                gGerudoWhiteLeftThighDL: [
                    'objects/object_ge1/gGerudoWhiteLeftThighDL',
                    'objects/object_ge1/gGerudoWhiteHairstyleBobDL',
                ],
            },
        },
    ],
    goron_elder: ['object_jg', { skel: 'gGoronElderSkel', anim: 'gGoronElderIdleAnim' }],
    goron_elders_son: ['object_gk', { eyes: 'object_gk_Tex_00F720' }],
    goron_shopkeeper: ['object_oF1d_map', { anim: 'gGoronShopkeeperAnim', animObject: 'object_mastergolon' }],
    great_fairy: [
        'object_dy_obj',
        {
            anim: 'gGreatFairyArmsFoldedAnim',
            eyes: 'object_dy_obj_Tex_017D88',
            mouth: 'gGreatFairyMouthClosedTex',
        },
    ],
    honey_darling: ['object_mu', { anim: 'gHoneyAndDarlingIdleAnim' }],
    jim: [
        'object_cs',
        {
            eyes: 'object_cs_Tex_00C520',
            mouth: 'object_cs_Tex_00E620',
            limbs: { object_cs_DL_009478: [] },
        },
    ],
    juggler: ['object_boj', { anim: 'object_boj_Anim_002734', segments: { 0x0a: 'object_boj_Tex_0062B0' } }],
    kaepora_gaebora: ['object_owl', { skel: 'gOwlPerchingSkel', anim: 'gOwlPerchAnim' }],
    kafei: [
        'object_test3',
        {
            anim: 'gPlayerAnim_link_normal_wait_free',
            animObject: 'gameplay_keep',
            eyes: 'gKafeiEyesOpenTex',
            mouth: 'gKafeiMouthClosedTex',
        },
    ],
    kotake: ['object_trt', { mouth: 'gKotakeEyeOpenTex', limbs: { gKotakeBroomDL: [] } }],
    koume: ['object_tru', { mouth: 'gKoumeEyeOpenTex', limbs: { gKoumeBroomDL: [] } }],
    link_the_goron: [
        'object_dai',
        {
            anim: 'object_dai_Anim_0048B4',
            eyes: 'object_dai_Tex_0107B0',
            limbs: {
                object_dai_DL_00C9B8: [
                    'objects/object_dai/object_dai_DL_00C9B8',
                    'objects/object_dai/object_dai_DL_008710',
                    'objects/object_dai/object_dai_DL_0087B8',
                ],
                object_dai_DL_00C5D8: [
                    'objects/object_dai/object_dai_DL_00C5D8',
                    'objects/object_dai/object_dai_DL_0089D8',
                ],
                object_dai_DL_00D068: [
                    'objects/object_dai/object_dai_DL_00D068',
                    'objects/object_dai/object_dai_DL_008B00',
                ],
            },
        },
    ],
    lottery_shopkeeper: [
        'object_kujiya',
        {
            lists: [
                'gLotteryShopCylinderDL',
                'gLotteryShopBackSignDL',
                'gLotteryShopOpenBoxDL',
                'gLotteryShopScrollingEffectsDL',
                'gLotteryShopRedRupeesDL',
                'gLotteryShopGreenRupeesDL',
                'gLotteryShopBlueRupeesDL',
                'gLotteryShopTargetArrowAndSignDL',
                'gLotteryShopScrollingArrowDL',
                'gLotteryShopMaskDL',
            ],
        },
    ],
    mad_jelly_gekko: ['object_bigslime', { skel: 'gGekkoSkel', anim: 'gGekkoLookAroundAnim' }],
    majora: [
        'object_boss07',
        {
            skel: 'gMajorasMaskSkel',
            anim: 'gMajorasMaskFloatingAnim',
            eyes: 'gMajorasMaskWithNormalEyesTex',
        },
    ],
    mamamu_yan: ['object_aob', { anim: 'gMamamuYanIdleAnim', segments: { 0x0a: 'gMamamuYanEyeOpenTex' } }],
    man_in_tree: ['object_ani', { anim: 'gAniTreeHangingAnim', eyes: 'gAniOpenEyeTex' }],
    marine_researcher: ['object_mk', { skel: 'gMarineResearcherSkel', anim: 'gMarineResearcherIdleAnim' }],
    monkey: [
        'object_mnk',
        { skel: 'gMonkeySkel', anim: 'object_mnk_Anim_0105DC', eyes: 'object_mnk_Tex_015020' },
    ],
    mr_barten: ['object_tab', { anim: 'gBartenIdleAnim' }],
    nejiron: ['object_gmo', { skel: 'gNejironSkel', eyes: 'gNejironEyeOpenTex' }],
    odolwa: ['object_boss01', { skel: 'gOdolwaSkel', anim: 'gOdolwaReadyAnim' }],
    pamela: [
        'object_pamera',
        {
            eyes: 'object_pamera_Tex_0066E8',
            segments: { 0x09: 'object_pamera_Tex_0072E8', 0x0a: 'object_pamera_Tex_0074E8' },
        },
    ],
    pirate_leader: [
        'object_geldb',
        {
            anim: 'gGerudoRedHandOnHipWaitAnim',
            eyes: 'gGerudoRedEyeOpenTex',
            limbs: { gGerudoRedVeilDL: [], gGerudoRedRightSwordDL: [], gGerudoRedLeftSwordDL: [] },
        },
    ],
    potion_shopkeeper: ['object_ds2n', { anim: 'gDs2nIdleAnim', eyes: 'gDs2nEyeOpenTex', mouth: 'gDs2nEyeOpenTex' }],
    prof_shikashi: ['object_bji', { anim: 'object_bji_Anim_000FDC', eyes: 'object_bji_Tex_0049F0' }],
    racing_goron: ['object_oF1d_map', { anim: 'gGoronStandingIdleAnim' }],
    receptionist: [
        'object_bg',
        {
            skel: 'object_bg_Skel_011B60',
            anim: 'object_bg_Anim_009890',
            eyes: 'object_bg_Tex_00F8F0',
        },
    ],
    sakon: [
        'object_boj',
        {
            anim: 'object_boj_Anim_0128F4',
            limbs: { object_boj_DL_0083A0: ['objects/object_boj/object_boj_DL_00AF90'] },
        },
    ],
    seahorse: [
        'object_ot',
        {
            anim: 'object_ot_Anim_0008D8',
            limbs: {
                object_ot_DL_001CF0: ['objects/object_ot/object_ot_DL_001CF0', 'objects/object_ot/object_ot_DL_0004A0'],
            },
        },
    ],
    shooting_gallery_owner: [
        'object_shn',
        {
            anim: 'gBurlyGuyHandsOnTableAnim',
            eyes: 'gTownShootingGalleryManEyeOpenTex',
            mouth: 'gTownShootingGalleryManEyeOpenTex',
            limbs: {
                gSwampShootingGalleryManHeadDL: ['objects/object_shn/gTownShootingGalleryManHeadDL'],
            },
        },
    ],
    shopkeeper: ['object_ani', { anim: 'gAniStandingNormalAnim', eyes: 'gAniOpenEyeTex' }],
    skullfish: ['object_pr', { skel: 'object_pr_Skel_004188', anim: 'object_pr_Anim_004340' }],
    sleeping_scrub: ['object_hintnuts', { anim: 'object_hintnuts_Anim_0024CC' }],
    spirit_house_owner: ['object_ps', { anim: 'object_ps_Anim_00049C', limbs: { object_ps_DL_001B30: [] } }],
    swamp_guide: [
        'object_shn',
        {
            anim: 'gBurlyGuyChinScratchAnim',
            limbs: { gSwampShootingGalleryManHeadDL: ['objects/object_shn/gSwampGuideHeadDL'] },
        },
    ],
    swamp_shooting_gallery_owner: [
        'object_shn',
        {
            anim: 'gBurlyGuyHeadScratchLoopAnim',
            eyes: 'gSwampShootingGalleryManEyeOpenTex',
            mouth: 'gSwampShootingGalleryManEyeOpenTex',
        },
    ],
    swordsman: ['object_js', { anim: 'object_js_Anim_000F4C' }],
    tektite: [
        'object_tite',
        {
            segments: {
                0x08: 'object_tite_Tex_001300',
                0x09: 'object_tite_Tex_001700',
                0x0a: 'object_tite_Tex_001900',
            },
        },
    ],
    tijo: ['object_zod', { mouth: 'gTijoMouthClosedTex' }],
    tingle: ['object_bal', { anim: 'gTingleIdleAnim' }],
    townsperson: [
        'object_sth',
        {
            anim: 'gEnSthLookUpAnim',
            animObject: 'overlays/ovl_En_Sth',
            limbs: {
                gSthHeadDL: ['overlays/ovl_En_Sth/gEnSthHeadDL', 'overlays/ovl_En_Sth/gEnSthExtraHairDL'],
            },
        },
    ],
    twinmold: ['object_boss02', { skel: 'gTwinmoldHeadSkel', anim: 'gTwinmoldHeadFlyAnim' }],
    viscen: ['object_bai', { anim: 'object_bai_Anim_0011C0' }],
    zora_shopkeeper: ['object_zo', { anim: 'gZoraShopkeeperAnim', animObject: 'object_masterzoora' }],
    zubora: ['object_kbt', { eyes: 'object_kbt_Tex_00B5B8', mouth: 'object_kbt_Tex_00A5B8' }],
};

/** The face, and the hidden limbs, each Characters picture was looked at with, where one is picked (OOT-23, MM-21). */
export const OOT_PICTURED_FACES: Readonly<Record<string, ModelPick>> = {
    darunia: { mouth: 'gDaruniaMouthSeriousTex', segments: { 0x0a: 'gDaruniaNoseSeriousTex' } },
    ingo: { eyes: 'gIngoEyeOpenTex', mouth: 'gIngoHeadGradient2Tex' },
    malon_and_talon: { limbs: { gMalonChildLeftThighDL: [], gMalonChildRightThighDL: [] } },
    princess_zelda: {
        eyes: 'gChildZelda1EyeOpenLookingRightTex',
        segments: { 0x09: 'gChildZelda1EyeOpenLookingLeftTex', 0x0a: 'gChildZelda1MouthNeutralTex' },
        limbs: {
            gChildZelda1LeftLegDL: [],
            gChildZelda1LeftFootDL: [],
            gChildZelda1RightLegDL: [],
            gChildZelda1RightFootDL: [],
        },
    },
    rauru: { eyes: 'object_rl_Tex_003620' },
    saria: { segments: { 0x09: 'gSariaEyeOpenTex', 0x0a: 'gSariaMouthClosed2Tex' } },
};

export const MM_PICTURED_FACES: Readonly<Record<string, ModelPick>> = {
    bombers: {
        eyes: 'object_cs_Tex_00C520',
        mouth: 'object_cs_Tex_00E620',
        limbs: { object_cs_DL_009F80: [], object_cs_DL_009578: [] },
    },
    cremia: { mouth: 'gCremiaMouthNormalTex' },
    curiosity_shop_man: {
        limbs: {
            gFsnToupeeDL: [],
            gFsnHeadDL: [
                'objects/object_fsn/gFsnHeadDL',
                'objects/object_fsn/gFsnGlassesFrameDL',
                'objects/object_fsn/gFsnGlassesLensesDL',
            ],
        },
    },
    darmani: { eyes: 'object_gg_Tex_009260' },
    gorman: { eyes: 'object_in2_Tex_0054A8' },
    gorman_brothers: { eyes: 'object_in_Tex_0035E0', mouth: 'object_in_Tex_003520' },
    grog: { limbs: { object_hs_DL_004140: [] } },
    guru_guru: { eyes: 'gGuruGuruEyeClosedTex', mouth: 'gGuruGuruMouthOpenTex' },
    happy_mask_salesman: { mouth: 'gHappyMaskSalesmanSmileTex' },
    lulu: { segments: { 0x08: 'gLuluMouthClosedTex', 0x09: 'gLuluEyeOpenTex' } },
    mayor_dotour: { mouth: 'gDotourEyebrowMidTex' },
    mikau: { eyes: 'object_zog_Tex_024750', mouth: 'object_zog_Tex_025F50' },
    postman: { eyes: 'object_mm_Tex_002950' },
    romani: { mouth: 'gRomaniMouthHappyTex' },
    rosa_sisters: { mouth: 'object_rz_Tex_00BC50' },
};

/**
 * The faces the guess still gives (OOT-23, OOT-24, MM-21, MM-22): token slug, or "picture" and the
 * person → the textures it takes for segments 8 and 9, where the model loads them and no pick names
 * them. Each is named for open eyes or a still mouth, and was looked at: a new row needs the same.
 */
export const OOT_GUESSED_FACES: Readonly<Record<string, readonly string[]>> = {
    biggoron: ['gGoronCsMouthNeutralTex'],
    bowling_girl: ['gChuGirlEyeOpenTex'],
    cucco_chaser: ['gNiwGirlEyeOpenTex'],
    dampe: ['gDampeEyeOpenTex'],
    dampes_ghost: ['gDampeEyeOpenTex'],
    darunia: ['gDaruniaEyeOpenTex'],
    diving_zora: ['gZoraEyeOpenTex'],
    ganon: ['gGanonEyeOpenTex'],
    gerudo_guard: ['gGerudoWhiteEyeOpenTex'],
    goron: ['gGoronCsMouthNeutralTex'],
    graveyard_boy: ['gGraveyardKidEyesOpenTex'],
    kaepora_gaebora: ['gObjOwlEyeOpenTex'],
    king_zora: ['gKzEyeOpenTex'],
    malon: ['gMalonChildEyeOpenTex', 'gMalonChildNeutralMouthTex'],
    medigoron: ['gGoronCsMouthNeutralTex'],
    mido: ['gMidoEyeOpenTex'],
    nabooru: ['gNabooruEyeOpenTex'],
    princess_ruto: ['gRutoChildEyeOpenTex', 'gRutoChildMouthClosedTex'],
    rooftop_man: ['gRoofManEyeOpenTex'],
    saria: ['gSariaEyeOpenTex'],
    sheik: ['gSheikEyeOpenTex'],
    shopkeeper: ['gOssanEyeOpenTex'],
    talon: ['gTalonEyeOpenTex'],
    twinrova: ['gTwinrovaEyeOpenTex'],
    zora: ['gZoraEyeOpenTex'],
    'picture saria': ['gSariaEyeOpenTex'],
    'picture mido': ['gMidoEyeOpenTex'],
    'picture kaepora_gaebora': ['gObjOwlEyeOpenTex'],
    'picture malon_and_talon': ['gMalonChildEyeOpenTex', 'gMalonChildNeutralMouthTex'],
    'picture impa': ['gImpaEyeOpenTex'],
    'picture ganondorf': ['gYoungGanondorfEyeOpenTex'],
    'picture happy_mask_salesman': ['gHappyMaskSalesmanEyeOpenTex'],
    'picture dampe': ['gDampeEyeOpenTex'],
    'picture darunia': ['gDaruniaEyeOpenTex'],
    'picture ruto_and_king_zora': ['gRutoChildEyeOpenTex', 'gRutoChildMouthClosedTex'],
    'picture sheik': ['gSheikEyeOpenTex'],
    'picture nabooru': ['gNabooruEyeOpenTex'],
};

export const MM_GUESSED_FACES: Readonly<Record<string, readonly string[]>> = {
    anju: ['gAnju1EyeOpenTex', 'gAnju1MouthClosedTex'],
    chest_shop_girl: ['gTreasureChestShopGalEyeOpenDownTex'],
    cremia: ['gCremiaEyeOpenTex'],
    curiosity_shop_man: ['gFsnEyeOpenTex'],
    deku_guard: ['gDekuPalaceGuardEyeOpenTex'],
    deku_princess: ['gDekuPrincessEyeOpenTex'],
    dinolfos: ['gDinolfosEyeOpenTex'],
    evan: ['gEvanEyeOpenTex'],
    fighter_pirate: ['gFighterPirateEyeOpenTex'],
    gerudo_pirate: ['gGerudoWhiteEyeOpenTex'],
    giant: ['gGiantFaceEyeOpenTex'],
    goht: ['gGohtEyeTex'],
    goron: ['gGoronEyeOpenTex'],
    happy_mask_salesman: ['gHappyMaskSalesmanEyeOpenTex'],
    kaepora_gaebora: ['gOwlEyeOpenTex'],
    kotake: ['gKotakeEyeOpenTex'],
    koume: ['gKoumeEyeOpenTex'],
    mayor_dotour: ['gDotourEyeOpenTex'],
    pamelas_father: ['gPamelasFatherHumanEyeOpenTex'],
    romani: ['gRomaniEyeOpenTex'],
    snapper: ['gSnapperEyeOpenTex'],
    tijo: ['gTijoEyesOpenTex'],
    tingle: ['gTingleEyeOpenTex'],
    toto: ['gTotoEyesOpenTex'],
    twinmold: ['gTwinmoldEyeTex'],
    wolfos: ['gWolfosNormalEyeOpenTex'],
    zora: ['gZoraEyeOpenTex'],
    mr_barten: ['gBartenEyeOpenTex'],
    racing_goron: ['gGoronEyeOpenTex'],
    zora_shopkeeper: ['gZoraEyeOpenTex'],
    goron_shopkeeper: ['gGoronEyeOpenTex'],
    'picture happy_mask_salesman': ['gHappyMaskSalesmanEyeOpenTex'],
    'picture pamela_and_her_father': ['gPamelasFatherHumanEyeOpenTex'],
    'picture four_giants': ['gGiantFaceEyeOpenTex'],
    'picture anju': ['gAnju1EyeOpenTex', 'gAnju1MouthClosedTex'],
    'picture curiosity_shop_man': ['gFsnEyeOpenTex'],
    'picture romani': ['gRomaniEyeOpenTex'],
    'picture cremia': ['gCremiaEyeOpenTex'],
    'picture mayor_dotour': ['gDotourEyeOpenTex'],
    'picture toto': ['gTotoEyesOpenTex'],
};
