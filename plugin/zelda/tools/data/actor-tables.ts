import type { Colour, ModelPick } from '../model.js';
import { MM_PORTRAITS, OOT_PORTRAITS, type Portrait } from './portraits.js';

/*
 * Which object (model folder in the archive) draws each actor's map token, and its variant.
 * Ported from ACTOR_OBJECT_MAP and OOT_ACTOR_OBJECT_MAP in tools/extract-zelda-local-assets.py,
 * retired once this port matched its output.
 *
 * An entry names the skeleton (and, where the guess takes the wrong one, the animation) of
 * every object that holds more than one: the guess takes the first, which is often a prop the
 * actor holds or another actor sharing the object (object_osn's Deku Mask, object_jg's drum,
 * object_mnk's rope, Odolwa's moths, object_rd's Gibdo for the ReDead). Each is the skeleton the
 * actor's SkelAnime_Init names (zeldaret/oot, zeldaret/mm). An object with no skeleton names the
 * display lists its actor draws where it holds several. Eyes are named where the guess finds none
 * or another actor's, and the textures of other segments where 9 isn't the mouth. A person with a
 * Ref picture draws the picture's model (`asPictured`). The actor named above an entry is the
 * decomp's (its `ovl_…/z_….c`).
 */

export type ActorObject = readonly [objectDir: string, variant: string | null, pick?: ModelPick];

/* a ReDead or Gibdo at rest hangs its head, so its picture showed the crown of it and no face */
const FACE_UP = 'gGibdoRedeadDamageAnim';
/* the bubble's own list draws it by light alone, clear but for its two highlights: black as a picture */
const SHABOM: ModelPick = {
    lists: ['gBubbleDL'],
    tints: { gBubbleDL: { dark: [120, 170, 200], bright: [255, 255, 255] } },
};

/** A person's token, drawn from the model their Ref picture draws. */
function picturedIn(portraits: Readonly<Record<string, Portrait>>) {
    return (personId: string): ActorObject => {
        const portrait = portraits[personId];
        /* a plain throw: the pinned sdk (0.13) has no guardNotNull yet */
        if (!portrait) throw new Error(`no portrait ${personId}`);
        return [portrait.objectDir, null, portrait.pick];
    };
}

const asPictured = picturedIn(MM_PORTRAITS);
const asPicturedOot = picturedIn(OOT_PORTRAITS);

/** One of the bosses' remains, which fights beside Majora: a list of its own (Boss07_Remains_Draw). */
const livingRemains = (list: string): ActorObject => ['object_boss07', null, { lists: [list] }];

/* En_Ge3, gGerudoRedHandOnHipWaitAnim: no veil and no swords (EnGe3_OverrideLimbDraw) */
const AVEIL: ActorObject = [
    'object_geldb',
    null,
    {
        anim: 'gGerudoRedHandOnHipWaitAnim',
        eyes: 'gGerudoRedEyeOpenTex',
        limbs: { gGerudoRedVeilDL: [], gGerudoRedRightSwordDL: [], gGerudoRedLeftSwordDL: [] },
        colours: { base: { env: [140, 0, 0] }, limbs: { gGerudoRedHeadDL: { env: [80, 60, 10] } } },
    },
];

/* the Poes' colours, alike in both games: a face at rest, and a lantern in the middle of its flicker
 * (func_80AE067C and func_80AE089C of ovl_En_Poh) */
const POE_FACE: Colour = { env: [255, 255, 210] };
const LANTERN_GLOW: Colour = { env: [240, 205, 175] };

/* a Keese's lists mix its own skin with its flames by the environment's alpha, all of one or all of the other
 * (EnFirefly_Draw): only the Fire Keese burns */
const UNLIT_KEESE = (eyes: string): Readonly<Record<string, string>> => ({
    gFireKeeseBodyTex: 'gKeeseBodyTex',
    gFireKeeseEarTex: 'gKeeseEarTex',
    gFireKeeseEyeTex: eyes,
    gFireKeeseTalonTex: 'gKeeseTalonTex',
    gFireKeeseWingTex: 'gKeeseWingTex',
});
const FIELD_LANTERN = ['objects/object_po_field/gPoeFieldLanternDL', 'objects/object_po_field/gPoeFieldLanternTopDL'];

export const MM_ACTOR_OBJECTS: Readonly<Record<string, ActorObject>> = {
    anju: asPictured('anju'),
    armos: ['object_am', null, { seen: 'whole' }],
    /* her live name; pirate_leader is her pin's */
    aviel: AVEIL,
    /* EnBat_Draw: the body over one of the wings' nine frames */
    bad_bat: [
        'object_bat',
        null,
        { lists: ['gBadBatSetupDL', 'gBadBatBodyDL', 'gBadBatWingsFrame2DL'] },
    ],
    /* EnGinkoMan_OverrideLimbDraw gives him his own head; EnGinkoMan_Draw his colours */
    bank_teller: [
        'object_boj',
        null,
        {
            anim: 'object_boj_Anim_000AC4',
            limbs: { object_boj_DL_0083A0: ['objects/object_boj/object_boj_DL_00B1D8'] },
            colours: { segments: { 0x08: { env: [50, 80, 0] }, 0x09: { env: [50, 80, 0] } } },
        },
    ],
    beamos: ['object_vm', null, { seen: 'whole' }],
    /* EnBigokuta_Draw */
    big_octo: ['object_bigokuta', null, { colours: { base: { env: [255, 255, 255] } } }],
    /* EnBigpo_DrawMainBigpo's face, and EnBigpo_DrawLantern's glow (its middle) and purple top */
    big_poe: [
        'object_bigpo',
        null,
        {
            seen: 'whole',
            limbs: {
                gBigPoeLanternMainDL: ['objects/object_bigpo/gBigPoeLanternMainDL', 'objects/object_bigpo/gBigPoeLanternPurpleTopDL'],
            },
            colours: {
                limbs: { gBigPoeLanternMainDL: LANTERN_GLOW },
                segments: { 0x08: POE_FACE, 0x0a: { env: [160, 0, 255] } },
            },
        },
    ],
    /* EnDai_OverrideLimbDraw hides one limb, which EnDai_Draw draws last, in its place */
    biggoron: ['object_dai', null, { eyes: 'object_dai_Tex_0107B0' }],
    bio_deku_baba: ['object_boss05', null, { skel: 'gBioDekuBabaHeadSkel' }],
    /* ObjToge_Draw */
    blade_trap: ['object_trap', null, { lists: ['object_trap_DL_001400'] }],
    blue_bubble: ['object_bb', null],
    /* EnMkk_Draw, the black one of the two: a puff drawn black, by its texture's brightness */
    boe: [
        'object_mkk',
        null,
        {
            lists: ['gBlackBoeEyesDL', 'gBlackBoeBodyMaterialDL', 'gBlackBoeBodyModelDL'],
            tints: { gBlackBoeBodyModelDL: { dark: [0, 0, 0], bright: [0, 0, 0], puff: true } },
        },
    ],
    bomb_shop_lady: asPictured('bomb_shop_lady'),
    bomber: asPictured('bombers'),
    /* En_Bombers2: white-shirted, no number on his back, three limbs hidden, a yellow cap */
    bomber_guard: [
        'object_cs',
        null,
        {
            eyes: 'object_cs_Tex_00C520',
            mouth: 'object_cs_Tex_00E220',
            limbs: { object_cs_DL_009F80: [], object_cs_DL_009578: [], object_cs_DL_009478: [] },
            colours: { segments: { 0x0a: { prim: [198, 140, 0] } } },
        },
    ],
    boss_chest: ['object_box', 'ornate'],
    /* the Business Scrubs (En_Akindonuts) load object_dnt; object_dns is the King's guards */
    business_scrub: ['object_dnt', null],
    captain_keeta: ['object_bsb', null],
    /* EnDaiku_Draw, EnDaiku_PostLimbDraw: the first of the four, his hair added to his head */
    carpenter: [
        'object_daiku',
        null,
        {
            limbs: {
                object_daiku_DL_0071E0: ['objects/object_daiku/object_daiku_DL_0071E0', 'objects/object_daiku/object_daiku_DL_0070C0'],
            },
            colours: { base: { env: [170, 10, 70] } },
        },
    ],
    chest: ['object_box', 'standard'],
    chest_shop_girl: ['object_bg', null, { skel: 'gTreasureChestShopGalSkel' }],
    /* EnSlime_Draw, the green one (sPrimColors, sEnvColors): the body, then segment 9 the eyes */
    chuchu: [
        'object_slime',
        null,
        {
            lists: ['gChuchuBodyDL', 'gChuchuEyesDL'],
            segments: { 0x09: 'gChuchuEyeOpenTex' },
            tints: { gChuchuBodyDL: { dark: [50, 255, 0], bright: [255, 255, 0] } },
        },
    ],
    clock_town_guard: ['object_sdn', null],
    cremia: asPictured('cremia'),
    curiosity_shop_man: asPictured('curiosity_shop_man'),
    /* EnTk_PostLimbDraw adds a list to one hand */
    dampe: [
        'object_tk',
        null,
        {
            eyes: 'object_tk_Tex_004390',
            limbs: {
                object_tk_DL_009750: ['objects/object_tk/object_tk_DL_009750', 'objects/object_tk/object_tk_DL_00B530'],
            },
        },
    ],
    darmanis_ghost: asPictured('darmani'),
    death_armos: ['object_famos', null],
    deep_python: ['object_utubo', null],
    deku_baba: ['object_dekubaba', null],
    deku_butler: asPictured('deku_butler'),
    deku_guard: ['object_dnk', null],
    deku_king: ['object_dno', null],
    deku_princess: ['object_dnq', null],
    /* En_Pr; object_pr's other skeleton is En_Pr2's Skullfish */
    desbreko: ['object_pr', null, { skel: 'object_pr_Skel_0038B8', anim: 'object_pr_Anim_0021E8' }],
    dexihand: ['object_wdhand', null],
    /* EnDinofos_Draw */
    dinolfos: ['object_dinofos', null, { colours: { base: { env: [20, 40, 40] } } }],
    dodongo: ['object_dodongo', null],
    /* the first animation throws its wings up and its body off the picture */
    dragonfly: ['object_grasshopper', null, { anim: 'gDragonflyHoverAnim' }],
    eeno: ['object_snowman', null, { skel: 'gEenoSkel' }],
    evan: ['object_zos', null],
    eyegore: ['object_eg', null],
    /* En_Kaizoku loads object_kz; object_kaizoku_obj is the fortress's props.
     * EnKaizoku_OverrideLimbDraw: no veil, and the first of the three's colours */
    fighter_pirate: [
        'object_kz',
        null,
        {
            anim: 'gFighterPirateWalkAnim',
            limbs: { gFighterPirateVeilDL: [] },
            colours: {
                base: { env: [255, 130, 10] },
                limbs: { gFighterPirateHeadDL: { env: [255, 255, 90] } },
            },
        },
    ],
    fire_keese: ['object_firefly', null],
    floormaster: ['object_wallmaster', null],
    /* En_Tubo_Trap draws the dungeons' pot, whole */
    flying_pot: ['gameplay_dangeon_keep', null, { lists: ['gameplay_dangeon_keep_DL_017EA0'] }],
    /* EnFz_Draw, whole, in its ice colours */
    freezard: [
        'object_fz',
        null,
        {
            seen: 'whole',
            lists: ['object_fz_DL_001130'],
            tints: { object_fz_DL_001130: { dark: [200, 200, 200], bright: [155, 255, 255] } },
        },
    ],
    /* EnMinifrog_Draw: segments 8 and 9 an iris each, and the first of the five's colour */
    frog: [
        'object_fr',
        null,
        {
            eyes: 'gFrogIrisOpenTex',
            mouth: 'gFrogIrisOpenTex',
            colours: { base: { env: [200, 170, 0] } },
        },
    ],
    /* EnKgy_OverrideLimbDraw: this limb shows only in place of the one before it */
    gabora: ['object_kgy', null, { limbs: { object_kgy_DL_00A1C0: [] } }],
    garo: ['object_jso', null, { skel: 'gGaroSkel' }],
    garo_master: ['object_jso', null, { skel: 'gGaroMasterSkel' }],
    gekko: ['object_bigslime', null],
    /* EnGe1_PostLimbDraw: her hair is added to her head, whose list the archive names a thigh */
    gerudo_pirate: [
        'object_ge1',
        null,
        {
            limbs: {
                gGerudoWhiteLeftThighDL: [
                    'objects/object_ge1/gGerudoWhiteLeftThighDL',
                    'objects/object_ge1/gGerudoWhiteHairstyleBobDL',
                ],
            },
        },
    ],
    giant: asPictured('four_giants'),
    gibdo: ['object_rd', null, { skel: 'gGibdoSkel', anim: FACE_UP }],
    gilded_chest: ['object_box', 'gilded'],
    goht: ['object_boss_hakugin', null],
    gohts_remains: livingRemains('gBossMaskGohtDL'),
    /* EnDeath_Draw */
    gomess: ['object_death', null, { colours: { base: { env: [30, 30, 0] } } }],
    /* object_gm holds no model: En_Gm loads object_in2 */
    gorman: asPictured('gorman'),
    gorman_bros: asPictured('gorman_brothers'),
    goron: ['object_oF1d_map', null],
    /* not his drum's skeleton, nor its idle */
    goron_elder: ['object_jg', null, { skel: 'gGoronElderSkel', anim: 'gGoronElderIdleAnim' }],
    goron_elders_son: ['object_gk', null, { eyes: 'object_gk_Tex_00F720' }],
    grog: asPictured('grog'),
    guard: ['object_sdn', null],
    guay: ['object_crow', null],
    guru_guru: asPictured('guru_guru'),
    gyorg: ['object_boss03', null, { skel: 'gGyorgSkel' }],
    gyorgs_remains: livingRemains('gBossMaskGyorgDL'),
    happy_mask_salesman: asPictured('happy_mask_salesman'),
    /* masked, as in the temples: the woods' three wear none (EnPp_OverrideLimbDraw) */
    hiploop: ['object_pp', null, { skel: 'gHiploopSkel' }],
    ice_keese: ['object_firefly', null, { instead: UNLIT_KEESE('gKeeseRedEyeTex') }],
    igos_du_ikana: ['object_knight', null, { skel: 'gIgosSkel' }],
    /* the first of sIronKnuckleArmorType, with its helmet's and armour's sIronKnuckleArmorMarkings */
    iron_knuckle: [
        'object_ik',
        null,
        {
            limbs: {
                gIronKnuckleBasMarkingDL: [
                    'objects/object_ik/gIronKnuckleBasMarkingDL',
                    'objects/object_ik/gIronKnuckleHelmetMarkingDL',
                ],
                gIronKnuckleArmorFrontDL: [
                    'objects/object_ik/gIronKnuckleArmorFrontDL',
                    'objects/object_ik/gIronKnuckleFrontTorsoArmorMarkingDL',
                ],
                gIronKnuckleArmorBackDL: [
                    'objects/object_ik/gIronKnuckleArmorBackDL',
                    'objects/object_ik/gIronKnuckleRearTorsoArmorMarkingDL',
                ],
                gIronKnuckleUpperLeftPauldronDL: [
                    'objects/object_ik/gIronKnuckleUpperLeftPauldronDL',
                    'objects/object_ik/gIronKnuckleRivetsMarking2DL',
                ],
                gIronKnuckleUpperRightPauldronDL: [
                    'objects/object_ik/gIronKnuckleUpperRightPauldronDL',
                    'objects/object_ik/gIronKnuckleRivetsMarking1DL',
                ],
            },
            colours: {
                segments: {
                    0x08: 'gIronKnuckleTanArmorMaterialDL',
                    0x09: 'gIronKnuckleBronzeArmorMaterialDL',
                    0x0a: 'gIronKnuckleSilverArmorMaterialDL',
                },
            },
        },
    ],
    japas: ['object_zob', null],
    /* En_Bomjima as North Clock Town spawns him (params 0xff00): number one, one limb hidden, a red cap */
    jim: [
        'object_cs',
        null,
        {
            eyes: 'object_cs_Tex_00C520',
            mouth: 'object_cs_Tex_00E620',
            limbs: { object_cs_DL_009478: [] },
            colours: { segments: { 0x0a: { prim: [132, 0, 0] } } },
        },
    ],
    /* perched, as Link meets him: the flying skeleton is all wings */
    kaepora_gaebora: ['object_owl', null, { skel: 'gOwlPerchingSkel', anim: 'gOwlPerchAnim' }],
    /* En_Test3 is built on Link's code: his standing animation, and his own open eyes. The
     * child he's met as: his pin names him where he stands (his Ref entry has no picture) */
    kafei: [
        'object_test3',
        null,
        {
            anim: 'gPlayerAnim_link_normal_wait_free',
            animObject: 'gameplay_keep',
            eyes: 'gKafeiEyesOpenTex',
            mouth: 'gKafeiMouthClosedTex',
        },
    ],
    kamaro: asPictured('kamaro'),
    keaton: ['object_kitan', null],
    keese: ['object_firefly', null, { instead: UNLIT_KEESE('gKeeseRedEyeTex') }],
    /* En_Trt; object_tru is Koume's (En_Tru). Both draw an eye on each of segments 8 and 9 */
    kotake: ['object_trt', null, { mouth: 'gKotakeEyeOpenTex', limbs: { gKotakeBroomDL: [] } }],
    /* En_Tru, in the Woods of Mystery; object_tro is her kiosk */
    koume: ['object_tru', null, { mouth: 'gKoumeEyeOpenTex', limbs: { gKoumeBroomDL: [] } }],
    leever: ['object_rb', null],
    like_like: ['object_rr', null],
    lulu: asPictured('lulu'),
    mad_scrub: ['object_dekunuts', null],
    madame_aroma: asPictured('madame_aroma'),
    /* the mask, the first form Link fights */
    majora: [
        'object_boss07',
        null,
        { skel: 'gMajorasMaskSkel', anim: 'gMajorasMaskFloatingAnim', eyes: 'gMajorasMaskWithNormalEyesTex' },
    ],
    mayor_dotour: asPictured('mayor_dotour'),
    mikau: asPictured('mikau'),
    mini_baba: ['object_dekubaba', null],
    /* the rope and the pole are props' skeletons */
    monkey: [
        'object_mnk',
        null,
        { skel: 'gMonkeySkel', anim: 'object_mnk_Anim_0105DC', eyes: 'object_mnk_Tex_015020' },
    ],
    /* EnJs_PostLimbDraw: the first of the four who play, in Odolwa's mask */
    moon_child: [
        'object_ob',
        null,
        {
            anim: 'gMoonChildStandingAnim',
            limbs: {
                gMoonChildHeadDL: [
                    'objects/object_ob/gMoonChildHeadDL',
                    'objects/object_ob/gMoonChildOdolwasMaskDL',
                ],
            },
            placed: {
                gMoonChildOdolwasMaskDL: {
                    scale: 0.5,
                    turn: [0, -0x4000, -0x36b0],
                    by: [0, 1400, 700],
                },
            },
        },
    ],
    mutoh: ['object_toryo', null],
    /* En_Baguo loads object_gmo; object_goroiwa is the rolling boulders */
    nejiron: ['object_gmo', null, { skel: 'gNejironSkel', eyes: 'gNejironEyeOpenTex' }],
    octorok: ['object_okuta', null],
    /* not his moths' */
    odolwa: ['object_boss01', null, { skel: 'gOdolwaSkel', anim: 'gOdolwaReadyAnim' }],
    odolwas_remains: livingRemains('gBossMaskOdolwaDL'),
    /* EnPamera_Draw: segment 9 her nose, 0x0a her mouth */
    pamela: [
        'object_pamera',
        null,
        {
            eyes: 'object_pamera_Tex_0066E8',
            segments: { 0x09: 'object_pamera_Tex_0072E8', 0x0a: 'object_pamera_Tex_0074E8' },
        },
    ],
    /* as a man, as in his Ref picture: the Gibdo would tell his curse */
    pamelas_father: asPictured('pamela_and_her_father'),
    peahat: ['object_ph', null],
    pierre: ['object_ka', null],
    pirate_leader: AVEIL,
    playground_scrub: ['object_dnt', null],
    /* EnPoh_Draw */
    poe: ['object_po', null, { colours: { base: POE_FACE, limbs: { gPoeLanternDL: LANTERN_GLOW } } }],
    /* EnPoSisters_OverrideLimbDraw, Meg's */
    poe_sister: [
        'object_po_sisters',
        null,
        {
            colours: {
                limbs: { gPoeSistersMegFaceDL: POE_FACE, gPoeSistersLowerBodyDL: { env: [80, 0, 100] } },
            },
        },
    ],
    postman: asPictured('postman'),
    /* EnRat_OverrideLimbDraw hides the tail's end for a bomb turned to the camera; the tail stands so
     * high that the framing kept it alone */
    real_bombchu: ['object_rat', null, { hangs: true, limbs: { gRealBombchuTailEndDL: [] } }],
    red_bubble: ['object_bb', null],
    redead: ['object_rd', null, { skel: 'gRedeadSkel', anim: FACE_UP }],
    redead_gibdo: ['object_rd', null, { skel: 'gRedeadSkel', anim: FACE_UP }],
    romani: asPictured('romani'),
    rosa_sister: asPictured('rosa_sisters'),
    /* En_Suttari: his own head and colours on the townsfolk's body, standing (SUTTARI_ANIM_1) */
    sakon: [
        'object_boj',
        null,
        {
            anim: 'object_boj_Anim_0128F4',
            limbs: { object_boj_DL_0083A0: ['objects/object_boj/object_boj_DL_00AF90'] },
            colours: { segments: { 0x08: { env: [255, 255, 255] }, 0x09: { env: [55, 55, 255] } } },
        },
    ],
    shabom: ['object_bubble', null, SHABOM],
    shellblade: ['object_sb', null],
    shiro: asPictured('shiro'),
    skullfish: ['object_pr', null, { skel: 'object_pr_Skel_004188', anim: 'object_pr_Anim_004340' }],
    /* EnSt_OverrideLimbDraw: its teeth, which redden only as it turns on you */
    skulltula: ['object_st', null, { colours: { limbs: { object_st_DL_001A40: { env: [0, 0, 0] } } } }],
    skullwalltula: ['object_st', null],
    /* En_Hidden_Nuts loads object_hintnuts; object_dnq is the Deku Princess */
    sleeping_scrub: ['object_hintnuts', null, { anim: 'object_hintnuts_Anim_0024CC' }],
    snapper: ['object_tl', null, { skel: 'gSnapperSkel' }],
    /* EnSkb_OverrideLimbDraw: the glow in its skull, in the middle of its swing */
    stalchild: ['object_skb', null, { colours: { limbs: { gStalchildHeadDL: { env: [207, 207, 207] } } } }],
    /* En_Kendo_Js, gSwordmasterDefaultAnim: he has an object of his own, not Anju's mother's */
    swordsman: ['object_js', null, { anim: 'object_js_Anim_000F4C' }],
    /* EnThiefbird_PostLimbDraw: nothing stolen yet */
    takkuri: ['object_thiefbird', null, { limbs: { gTakkuriStolenItemDL: [] } }],
    /* EnTite_Draw, the blue one */
    tektite: [
        'object_tite',
        null,
        {
            segments: {
                0x08: 'object_tite_Tex_001300',
                0x09: 'object_tite_Tex_001700',
                0x0a: 'object_tite_Tex_001900',
            },
        },
    ],
    tijo: ['object_zod', null, { mouth: 'gTijoMouthClosedTex' }],
    /* standing: floating, the token frames only his balloon */
    tingle: ['object_bal', null, { anim: 'gTingleIdleAnim' }],
    toto: asPictured('toto'),
    /* En_Sth, the man watching the moon: his head is the overlay's (EnSth_OverrideLimbDraw) */
    townsperson: [
        'object_sth',
        null,
        {
            anim: 'gEnSthLookUpAnim',
            animObject: 'overlays/ovl_En_Sth',
            limbs: { gSthHeadDL: ['overlays/ovl_En_Sth/gEnSthHeadDL', 'overlays/ovl_En_Sth/gEnSthExtraHairDL'] },
            colours: { segments: { 0x08: { env: [0, 180, 110] }, 0x09: { env: [90, 110, 130] } } },
        },
    ],
    twinmold: ['object_boss02', null, { skel: 'gTwinmoldHeadSkel', anim: 'gTwinmoldHeadFlyAnim' }],
    twinmolds_remains: livingRemains('gBossMaskTwinmoldDL'),
    /* En_Baisen: the captain has a model of his own, not his guards' */
    viscen: ['object_bai', null, { anim: 'object_bai_Anim_0011C0' }],
    wallmaster: ['object_wallmaster', null],
    wart: ['object_boss04', null],
    wizzrobe: ['object_wiz', null],
    wolfos: ['object_wf', null, { skel: 'gWolfosNormalSkel' }],
    zora: ['object_zo', null],
    zubora: ['object_kbt', null, { eyes: 'object_kbt_Tex_00B5B8', mouth: 'object_kbt_Tex_00A5B8' }],
    anjus_grandma: asPictured('anjus_grandmother'),
    /* En_Ah */
    anjus_mother: [
        'object_ah',
        null,
        {
            anim: 'object_ah_Anim_001860',
            eyes: 'object_ah_Tex_006D70',
            mouth: 'object_ah_Tex_008D70',
        },
    ],
    /* En_Ms */
    bean_seller: [
        'object_ms',
        null,
        { skel: 'gBeanSalesmanSkel', anim: 'gBeanSalesmanEatingAnim' },
    ],
    /* En_Az, the older one */
    beaver_bro: ['object_az', null, { skel: 'gBeaverOlderBrotherSkel', anim: 'gBeaverIdleAnim' }],
    /* En_Po_Composer, Sharp: sSharpClothingColor1 and 2, his eyes, and the middle of the lantern's
     * flicker (EnPoComposer_UpdateLightColor) */
    composer_bro: [
        'object_po_composer',
        null,
        {
            anim: 'gPoeComposerIdleAnim',
            limbs: {
                gPoeComposerLanternBaseDL: [
                    'objects/object_po_composer/gPoeComposerLanternBaseDL',
                    'objects/object_po_composer/gPoeComposerLanternGlassDL',
                    'objects/object_po_composer/gPoeComposerLanternTopDL',
                ],
            },
            colours: {
                segments: {
                    0x08: { env: [255, 255, 210] },
                    0x0a: { env: [75, 20, 25] },
                    0x0b: { env: [90, 85, 50] },
                },
                limbs: {
                    gPoeComposerLanternBaseDL: { env: [240, 205, 175] },
                    gPoeComposerLanternTopDL: { env: [75, 20, 25] },
                },
            },
        },
    ],
    /* EnSsh_OverrideLimbDraw, EnSsh_PostLimbDraw: the father, in the Swamp Spider House */
    cursed_man: [
        'object_ssh',
        null,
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
    /* En_Tsn: an eye on each of 8 and 9 */
    fisherman: [
        'object_tsn',
        null,
        {
            anim: 'object_tsn_Anim_0092FC',
            eyes: 'object_tsn_Tex_0073B8',
            mouth: 'object_tsn_Tex_0073B8',
        },
    ],
    /* Bg_Dy_Yoseizo, the Fairy of Magic: gGreatFairyAppearenceTexAnim's first eyes */
    great_fairy: [
        'object_dy_obj',
        null,
        {
            anim: 'gGreatFairyArmsFoldedAnim',
            eyes: 'object_dy_obj_Tex_017D88',
            mouth: 'gGreatFairyMouthClosedTex',
        },
    ],
    /* En_Fu */
    honey_darling: [
        'object_mu',
        null,
        {
            anim: 'gHoneyAndDarlingIdleAnim',
            colours: { segments: { 0x08: { env: [0, 50, 160] }, 0x09: { env: [255, 255, 255] } } },
        },
    ],
    /* En_Ja: segment 0x0a his eyes, and the first of the two's colours */
    juggler: [
        'object_boj',
        null,
        {
            anim: 'object_boj_Anim_002734',
            segments: { 0x0a: 'object_boj_Tex_0062B0' },
            colours: { segments: { 0x08: { env: [200, 0, 80] }, 0x09: { env: [255, 255, 255] } } },
        },
    ],
    /* En_Ig: EnIg_PostLimbDraw dresses the big Goron's model */
    link_the_goron: [
        'object_dai',
        null,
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
    /* EnKujiya_Draw: no one, only the lottery's machine */
    lottery_shopkeeper: [
        'object_kujiya',
        null,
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
    /* En_Bigslime: the Gekko, without the jelly its code shapes */
    mad_jelly_gekko: [
        'object_bigslime',
        null,
        { skel: 'gGekkoSkel', anim: 'gGekkoLookAroundAnim' },
    ],
    /* EnAob01_OverrideLimbDraw: segment 0x0a her eyes */
    mamamu_yan: [
        'object_aob',
        null,
        { anim: 'gMamamuYanIdleAnim', segments: { 0x0a: 'gMamamuYanEyeOpenTex' } },
    ],
    /* En_Ani */
    man_in_tree: ['object_ani', null, { anim: 'gAniTreeHangingAnim', eyes: 'gAniOpenEyeTex' }],
    /* En_Mk */
    marine_researcher: [
        'object_mk',
        null,
        { skel: 'gMarineResearcherSkel', anim: 'gMarineResearcherIdleAnim' },
    ],
    /* En_Tab */
    mr_barten: ['object_tab', null, { anim: 'gBartenIdleAnim' }],
    /* En_Ds2n: an eye on each of 8 and 9 */
    potion_shopkeeper: [
        'object_ds2n',
        null,
        { anim: 'gDs2nIdleAnim', eyes: 'gDs2nEyeOpenTex', mouth: 'gDs2nEyeOpenTex' },
    ],
    /* En_Bji_01 */
    prof_shikashi: [
        'object_bji',
        null,
        { anim: 'object_bji_Anim_000FDC', eyes: 'object_bji_Tex_0049F0' },
    ],
    /* En_Rg, standing: his one animation begins rolled up */
    racing_goron: ['object_oF1d_map', null, { anim: 'gGoronStandingIdleAnim' }],
    /* En_Recepgirl */
    receptionist: [
        'object_bg',
        null,
        {
            skel: 'object_bg_Skel_011B60',
            anim: 'object_bg_Anim_009890',
            eyes: 'object_bg_Tex_00F8F0',
        },
    ],
    /* EnOt_PostLimbDraw adds one list */
    seahorse: [
        'object_ot',
        null,
        {
            anim: 'object_ot_Anim_0008D8',
            limbs: {
                object_ot_DL_001CF0: [
                    'objects/object_ot/object_ot_DL_001CF0',
                    'objects/object_ot/object_ot_DL_0004A0',
                ],
            },
        },
    ],
    /* EnSyatekiMan_OverrideLimbDraw: Clock Town's, his own head on the burly man's body */
    shooting_gallery_owner: [
        'object_shn',
        null,
        {
            anim: 'gBurlyGuyHandsOnTableAnim',
            eyes: 'gTownShootingGalleryManEyeOpenTex',
            mouth: 'gTownShootingGalleryManEyeOpenTex',
            limbs: {
                gSwampShootingGalleryManHeadDL: [
                    'objects/object_shn/gTownShootingGalleryManHeadDL',
                ],
            },
        },
    ],
    /* En_Ossan, the Trading Post's part-timer */
    shopkeeper: ['object_ani', null, { anim: 'gAniStandingNormalAnim', eyes: 'gAniOpenEyeTex' }],
    /* En_Sob1's three shops: gZoraShopkeeperAnim, gGoronShopkeeperAnim, and the Bomb Shop's man at
     * his counter with the bomb EnSob1_BombShopkeeper_PostLimbDraw puts in his hand */
    zora_shopkeeper: [
        'object_zo',
        null,
        { anim: 'gZoraShopkeeperAnim', animObject: 'object_masterzoora' },
    ],
    goron_shopkeeper: [
        'object_oF1d_map',
        null,
        { anim: 'gGoronShopkeeperAnim', animObject: 'object_mastergolon' },
    ],
    bomb_shop_owner: [
        'object_rsn',
        null,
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
    /* En_Syateki_Man, the swamp's: his own head, scratched */
    swamp_shooting_gallery_owner: [
        'object_shn',
        null,
        {
            anim: 'gBurlyGuyHeadScratchLoopAnim',
            eyes: 'gSwampShootingGalleryManEyeOpenTex',
            mouth: 'gSwampShootingGalleryManEyeOpenTex',
        },
    ],
    /* EnGb2_OverrideLimbDraw hides one limb */
    ghost_hut_owner: [
        'object_ps',
        null,
        { anim: 'object_ps_Anim_00049C', limbs: { object_ps_DL_001B30: [] } },
    ],
    /* EnShn_OverrideLimbDraw: his own head on the burly man's body */
    swamp_guide: [
        'object_shn',
        null,
        {
            anim: 'gBurlyGuyChinScratchAnim',
            limbs: { gSwampShootingGalleryManHeadDL: ['objects/object_shn/gSwampGuideHeadDL'] },
        },
    ],
};

export const OOT_ACTOR_OBJECTS: Readonly<Record<string, ActorObject>> = {
    anubis: ['object_anubice', null],
    armos: ['object_am', null, { seen: 'whole' }],
    baby_dodongo: ['object_dodojr', null],
    bari: ['object_vali', null],
    /* Boss_Va: the body, of the object's many parts */
    barinade: ['object_bv', null, { skel: 'gBarinadeBodySkel', anim: 'gBarinadeBodyAnim' }],
    beamos: ['object_vm', null, { seen: 'whole' }],
    bean_seller: ['object_ms', null],
    /* EnBigokuta_Draw */
    big_octo: ['object_bigokuta', null, { colours: { base: { env: [255, 255, 255] } } }],
    /* EnPoField_OverrideLimbDraw2: the big one's three parts; EnPoField_Draw puts the lantern
     * and its top back on the limb it hides */
    big_poe: [
        'object_po_field',
        null,
        {
            seen: 'whole',
            limbs: {
                gPoeFieldSkelLimbsLimb_0069A0DL_004F60: ['objects/object_po_field/gBigPoeFaceDL'],
                gPoeFieldSkelLimbsLimb_0069F4DL_005328: ['objects/object_po_field/gBigPoeCloakDL'],
                gPoeFieldSkelLimbsLimb_006A00DL_004DF8: ['objects/object_po_field/gBigPoeBodyDL'],
                gPoeFieldLanternDL: FIELD_LANTERN,
            },
            /* EnPoField_Draw, sPoFieldInfo[1] */
            colours: {
                limbs: { gPoeFieldLanternDL: LANTERN_GLOW },
                segments: { 0x08: POE_FACE, 0x0a: { env: [160, 0, 255] } },
            },
        },
    ],
    /* En_Go2 draws him as any Goron, larger */
    biggoron: ['object_oF1d_map', null, { anim: 'gGoronAnim_0021D0', eyes: 'gGoronCsEyeOpenTex' }],
    /* EnBili_Draw: segment 8 is the tentacles' texture */
    biri: ['object_bl', null, { anim: 'gBiriDefaultAnim', eyes: 'gBiriTentacles0Tex' }],
    /* not the landmine and unused spike beside it */
    blade_trap: ['object_trap', null, { lists: ['gSlidingBladeTrapDL'] }],
    /* Boss_Sst: the head, hung from above with the eye looking down; the hands are its other skeletons */
    bongo_bongo: [
        'object_sst',
        null,
        { skel: 'gBongoHeadSkel', anim: 'gBongoHeadEyeOpenIdleAnim', seen: 'from_below' },
    ],
    bonooru: ['object_ka', null],
    boss_chest: ['object_box', 'ornate'],
    bowling_girl: ['object_bg', null],
    bubble: ['object_Bb', null],
    business_scrub: ['object_shopnuts', null],
    /* EnDaiku_Draw, EnDaiku_PostLimbDraw: the first of the four, his hair added to his head */
    carpenter: [
        'object_daiku',
        null,
        {
            limbs: {
                object_daiku_DL_005CF0: ['objects/object_daiku/object_daiku_DL_005CF0', 'objects/object_daiku/object_daiku_DL_005BD0'],
            },
            colours: { base: { env: [170, 10, 70] } },
        },
    ],
    carpenter_boss: ['object_toryo', null],
    /* the pins' name for Grog */
    /* EnHs_OverrideLimbDraw hides two of his hair's limbs */
    carpenters_son: ['object_hs', null, { limbs: { object_hs_DL_0042A0: [], object_hs_DL_004140: [] } }],
    carpet_merchant: ['object_js', null],
    castle_guard: ['object_sd', null],
    chest: ['object_box', 'standard'],
    /* En_Niw_Girl */
    cucco_chaser: ['object_gr', null, { skel: 'gNiwGirlSkel', anim: 'gNiwGirlRunAnim' }],
    cucco_lady: [
        'object_ane',
        null,
        { anim: 'gObjOsAnim_07D0', animObject: 'object_os_anime', eyes: 'gCuccoLadyEyeOpenTex' },
    ],
    /* EnSsh_OverrideLimbDraw gives the father three limbs of his own over his sons' */
    cursed_rich_man: [
        'object_ssh',
        null,
        {
            eyes: 'object_ssh_Tex_0007E0',
            limbs: {
                object_ssh_DL_004510: ['objects/object_ssh/object_ssh_DL_0046C0'],
                object_ssh_DL_003CD0: ['objects/object_ssh/object_ssh_DL_004080'],
                object_ssh_DL_004D28: ['objects/object_ssh/object_ssh_DL_004DE8'],
            },
        },
    ],
    /* En_Ssh, as the skeleton comes */
    cursed_son: ['object_ssh', null, { eyes: 'object_ssh_Tex_0007E0' }],
    dampe: asPicturedOot('dampe'),
    dampes_ghost: ['object_tk', null],
    /* En_Tg */
    dancing_couple: [
        'object_mu',
        null,
        {
            skel: 'gDancingCoupleSkel',
            anim: 'gDancingCoupleAnim',
            colours: { segments: { 0x08: { env: [0, 50, 160] }, 0x09: { env: [255, 255, 255] } } },
        },
    ],
    /* En_Torch2 is built on Link's code: Link's stance with a sword in hand. EnTorch2_Draw's red eyes */
    dark_link: [
        'object_torch2',
        null,
        {
            anim: 'gPlayerAnim_link_normal_wait',
            animObject: 'gameplay_keep',
            colours: { base: { env: [255, 0, 0] } },
        },
    ],
    darunia: asPicturedOot('darunia'),
    /* En_Dh; the other skeleton is En_Dha's, one of the hands in the ground */
    dead_hand: ['object_dh', null, { skel: 'object_dh_Skel_007E88', anim: 'object_dh_Anim_005880' }],
    deku_baba: ['object_dekubaba', null],
    /* En_Hintnuts */
    deku_scrub: ['object_hintnuts', null, { skel: 'gHintNutsSkel', anim: 'gHintNutsStandAnim' }],
    dinolfos: ['object_zf', null, { skel: 'gZfDinolfosSkel' }],
    diving_zora: ['object_zo', null],
    dodongo: ['object_dodongo', null],
    fire_keese: ['object_firefly', null],
    /* En_Fd loads object_fw; object_fd is Volvagia's */
    flare_dancer: ['object_fw', null, { skel: 'gFlareDancerSkel', anim: 'gFlareDancerGettingUpAnim' }],
    floormaster: ['object_wallmaster', null],
    /* En_Tubo_Trap draws the dungeons' pot, whole */
    flying_pot: ['gameplay_dangeon_keep', null, { lists: ['gPotDL'] }],
    /* whole, not over its chipped states and its breath, in EnFz_Draw's ice colours */
    freezard: [
        'object_fz',
        null,
        {
            seen: 'whole',
            lists: ['gFreezardIntactDL'],
            tints: { gFreezardIntactDL: { dark: [200, 200, 200], bright: [155, 255, 255] } },
        },
    ],
    /* Boss_Ganon2: the middle of the tail's glow (BossGanon2_OverrideLimbDraw) */
    ganon: [
        'object_ganon2',
        null,
        {
            skel: 'gGanonSkel',
            anim: 'gGanonStunEndToWalkAnim',
            colours: {
                limbs: {
                    gGanonTail1DL: { env: [191, 191, 191] },
                    gGanonTail2DL: { env: [191, 191, 191] },
                    gGanonTail3DL: { env: [191, 191, 191] },
                    gGanonTail4DL: { env: [191, 191, 191] },
                    gGanonTail5DL: { env: [191, 191, 191] },
                },
            },
        },
    ],
    /* Boss_Ganon, of the final battle; his Ref picture is the young man of the castle */
    ganondorf: [
        'object_ganon',
        null,
        { skel: 'gGanondorfSkel', anim: 'gGanondorfFloatAnim', animObject: 'object_ganon_anime1' },
    ],
    /* EnGe3_OverrideLimbDraw hides the veil and both swords of the thieves' model */
    gerudo_official: [
        'object_geldb',
        null,
        {
            skel: 'gGerudoRedSkel',
            anim: 'gGerudoRedStandAnim',
            eyes: 'gGerudoRedEyeOpenTex',
            limbs: {
                gGerudoRedSkelLimbsLimb_00A318DL_0099A8: [],
                gGerudoRedSkelLimbsLimb_00A360DL_0097D0: [],
                gGerudoRedSkelLimbsLimb_00A39CDL_009460: [],
            },
            colours: {
                base: { env: [140, 0, 0] },
                limbs: { gGerudoRedSkelLimbsLimb_00A324DL_009B50: { env: [80, 60, 10] } },
            },
        },
    ],
    /* EnGeldB_OverrideLimbDraw: her clothes, her head and her swords, each in its colour */
    gerudo_thief: [
        'object_geldb',
        null,
        {
            seen: 'whole',
            eyes: 'gGerudoRedEyeOpenTex',
            colours: {
                base: { env: [140, 0, 0] },
                limbs: {
                    gGerudoRedSkelLimbsLimb_00A324DL_009B50: { env: [80, 60, 10] },
                    gGerudoRedSkelLimbsLimb_00A360DL_0097D0: { env: [140, 170, 230] },
                    gGerudoRedSkelLimbsLimb_00A39CDL_009460: { env: [140, 170, 230] },
                },
            },
        },
    ],
    /* EnGe1_PostLimbDraw: the straight hair of her commonest sort (GE1_TYPE_NORMAL) */
    gerudo_guard: [
        'object_ge1',
        null,
        {
            limbs: {
                gGerudoWhiteHeadDL: [
                    'objects/object_ge1/gGerudoWhiteHeadDL',
                    'objects/object_ge1/gGerudoWhiteHairstyleStraightFringeDL',
                ],
            },
        },
    ],
    gibdo: ['object_rd', null, { skel: 'gGibdoSkel', anim: FACE_UP }],
    /* EnGoma_OverrideLimbDraw, as it looks about (`visualState` 1) */
    gohma_larva: ['object_gol', null, { colours: { base: { env: [0, 255, 170] } } }],
    /* standing, as when spoken to (func_80A454CC, En_Go2) */
    goron: ['object_oF1d_map', null, { anim: 'gGoronAnim_0021D0', eyes: 'gGoronCsEyeOpenTex' }],
    rolling_goron: ['object_oF1d_map', null, { anim: 'gGoronAnim_0021D0', eyes: 'gGoronCsEyeOpenTex' }],
    graveyard_boy: ['object_cs', null],
    /* as she waits, not falling back into the fountain */
    great_fairy: [
        'object_dy_obj',
        null,
        {
            anim: 'gGreatFairySittingAnim',
            eyes: 'gGreatFairyEyeOpenTex',
            /* BgDyYoseizo_Draw */
            segments: { 0x0a: 'gGreatFairyMouthClosedTex' },
        },
    ],
    guay: ['object_crow', null],
    /* En_Heishi4 */
    hylian_soldier: ['object_sd', null, { anim: 'gEnHeishiIdleAnim' }],
    ice_keese: ['object_firefly', null, { instead: UNLIT_KEESE('gKeeseEyeTex') }],
    ingo: asPicturedOot('ingo'),
    /* not the armour breaking off Nabooru, nor its pieces */
    /* EnIk_OverrideLimbDrawEnemy: the skeleton holds Nabooru's helmet and head, which only she wears.
     * EnIk_PostLimbDrawEnemy adds the markings, EnIk_DrawEnemy the colours of the silver one */
    iron_knuckle: [
        'object_ik',
        null,
        {
            skel: 'gIronKnuckleSkel',
            anim: 'gIronKnuckleWalkAnim',
            limbs: {
                gIronKnuckleNabooruHelmetDL: [
                    'objects/object_ik/gIronKnuckleHelmetDL',
                    'objects/object_ik/gIronKnuckleHelmetMarkingDL',
                ],
                object_ik_DL_016658: ['objects/object_ik/object_ik_DL_016658', 'objects/object_ik/object_ik_DL_016F88'],
                object_ik_DL_016568: ['objects/object_ik/object_ik_DL_016568', 'objects/object_ik/object_ik_DL_016EE8'],
                object_ik_DL_0151F0: [
                    'objects/object_ik/object_ik_DL_0151F0',
                    'objects/object_ik/gIronKnuckleArmorRivetAndSymbolDL',
                ],
                object_ik_DL_015380: ['objects/object_ik/object_ik_DL_015380', 'objects/object_ik/object_ik_DL_016CD8'],
                gIronKnuckleShockedNabooruHeadDL: ['objects/object_ik/gIronKnuckleGerudoHeadDL'],
                gIronKnuckleTorsoDL: [],
                object_ik_DL_01C6D8: [],
            },
            colours: {
                segments: {
                    0x08: { prim: [245, 255, 205], env: [30, 35, 0] },
                    0x09: { prim: [185, 135, 25], env: [20, 20, 0] },
                    0x0a: { prim: [255, 255, 255], env: [30, 40, 20] },
                },
            },
        },
    ],
    kaepora_gaebora: asPicturedOot('kaepora_gaebora'),
    keese: ['object_firefly', null, { instead: UNLIT_KEESE('gKeeseEyeTex') }],
    /* Boss_Dodongo */
    king_dodongo: [
        'object_kingdodongo',
        null,
        { skel: 'object_kingdodongo_Skel_01B310', anim: 'object_kingdodongo_Anim_004E0C' },
    ],
    king_zora: ['object_kz', null],
    /* En_Ko takes its animations from object_os_anime; sModelInfo's first tunic and boots */
    kokiri: [
        'object_km1',
        null,
        {
            anim: 'gKokiriStandingAnim',
            animObject: 'object_os_anime',
            colours: { segments: { 0x08: { env: [0, 130, 70] }, 0x09: { env: [110, 170, 20] } } },
        },
    ],
    /* both in one label: Kotake's skeleton, on her broom */
    koume_kotake: ['object_tr', null, { skel: 'gKotakeSkel', eyes: 'gKotakeKoumeEyeOpenTex' }],
    lakeside_scientist: ['object_mk', null],
    leever: ['object_reeba', null],
    like_like: ['object_rr', null],
    lizalfos: ['object_zf', null, { skel: 'gZfLizalfosSkel' }],
    mad_scrub: ['object_dekunuts', null],
    malon: asPicturedOot('malon_and_talon'),
    /* En_Gm draws the Gorons' model with his own animation, all object_gm holds */
    medigoron: [
        'object_oF1d_map',
        null,
        { anim: 'object_gm_Anim_0002B8', animObject: 'object_gm', eyes: 'gGoronCsEyeOpenTex' },
    ],
    mido: asPicturedOot('mido'),
    /* the spear Moblin, two of En_Mb's three types; the third carries a club */
    moblin: ['object_mb', null, { skel: 'gEnMbSpearSkel', anim: 'gEnMbSpearStandStillAnim' }],
    /* BossMo_DrawCore: the nucleus, in about the reds its colours mix to (the water around it isn't
     * drawn) */
    morpha: [
        'object_mo',
        null,
        {
            lists: ['gMorphaCoreNucleusDL'],
            tints: { gMorphaCoreNucleusDL: { dark: [110, 0, 0], bright: [255, 100, 65] } },
        },
    ],
    /* En_Brob */
    muscle_block: ['object_brob', null, { anim: 'object_brob_Anim_001678' }],
    nabooru: asPicturedOot('nabooru'),
    octorok: ['object_okuta', null],
    /* EnBa_Draw: one list over 14 links (`tentacleLinks`), segment 8 its skin */
    parasitic_tentacle: [
        'object_bxa',
        null,
        { lists: ['object_bxa_DL_000890'], eyes: 'object_bxa_Tex_0024F0', hangs: true },
    ],
    peahat: ['object_peehat', null],
    /* Boss_Ganondrof, off his horse */
    /* BossGanondrof_Draw: his eyes lit, as he fights (GND_EYESTATE_BRIGHTEN) */
    phantom_ganon: [
        'object_gnd',
        null,
        {
            skel: 'gPhantomGanonSkel',
            anim: 'gPhantomGanonNeutralAnim',
            colours: { base: { env: [255, 255, 255] } },
        },
    ],
    pierre: ['object_ka', null],
    /* EnPoh_DrawRegular */
    poe: ['object_poh', null, { colours: { base: POE_FACE, limbs: { gPoeLanternDL: LANTERN_GLOW } } }],
    /* EnGb_Draw: his lantern flickers as the Poes' do */
    poe_collector: ['object_ps', null, { colours: { base: LANTERN_GLOW } }],
    /* En_Po_Desert, on the Poes' own model: EnPoDesert_Draw, EnPoDesert_PostLimbDraw */
    poe_guide: [
        'object_po_field',
        null,
        {
            skel: 'gPoeFieldSkel',
            anim: 'gPoeFieldFloatAnim',
            limbs: { gPoeFieldLanternDL: FIELD_LANTERN },
            colours: {
                limbs: { gPoeFieldLanternDL: LANTERN_GLOW },
                segments: { 0x08: POE_FACE, 0x0a: { env: [255, 85, 0] } },
            },
        },
    ],
    /* EnPoSisters_OverrideLimbDraw, Meg's */
    poe_sister: [
        'object_po_sisters',
        null,
        {
            colours: {
                limbs: {
                    gPoeSistersMegFaceDL: POE_FACE,
                    gPoeSistersSkelLimbsLimb_006590DL_0024A8: { env: [80, 0, 100] },
                },
            },
        },
    ],
    potion_granny: ['object_ds', null],
    princess_ruto: asPicturedOot('ruto_and_king_zora'),
    princess_zelda: asPicturedOot('princess_zelda'),
    /* Boss_Goma, as she waits (VISUALSTATE_DEFAULT): lit blue-green, which greys by turns, her eye white. From
     * above, her brow hides the eye */
    queen_gohma: [
        'object_goma',
        null,
        {
            skel: 'gGohmaSkel',
            anim: 'gGohmaIdleCrouchedAnim',
            seen: 'from_below',
            colours: {
                base: { env: [0, 255, 170] },
                limbs: { gGohmaEyeDL: { env: [255, 255, 255] }, gGohmaIrisDL: { env: [255, 255, 255] } },
            },
        },
    ],
    rauru: asPicturedOot('rauru'),
    redead: ['object_rd', null, { skel: 'gRedeadSkel', anim: FACE_UP }],
    /* En_Ani */
    rooftop_man: ['object_ani', null, { skel: 'gRoofManSkel', anim: 'gRoofManIdleAnim' }],
    /* EnMm_Draw: segment 8 his mouth */
    running_man: ['object_mm', null, { segments: { 0x08: 'gRunningManMouthClosedTex' } }],
    saria: asPicturedOot('saria'),
    shabom: ['object_bubble', null, SHABOM],
    sheik: asPicturedOot('sheik'),
    shellblade: ['object_sb', null],
    /* EnSyatekiMan_OverrideLimbDraw: his own head on the shopkeeper's body */
    shooting_gallery_operator: [
        'object_ossan',
        null,
        {
            skel: 'gObjectOssanSkel',
            anim: 'gObjectOssanAnim_000338',
            limbs: {
                gObjectOssanSkelLimbsLimb_009B0CDL_007428: ['objects/object_ossan/gObjectOssanEnSyatekiManDL_007E28'],
            },
        },
    ],
    shopkeeper: ['object_ossan', null],
    skull_kid: ['object_skj', null],
    /* EnSt_OverrideLimbDraw: its teeth, which redden only on the ground */
    skulltula: ['object_st', null, { colours: { limbs: { object_st_DL_001A40: { env: [0, 0, 0] } } } }],
    /* En_Sth, cured: the father, whose bearded head EnSth_OverrideLimbDraw swaps for the overlay's */
    skulltula_family: [
        'object_ahg',
        null,
        {
            anim: 'sParentDanceAnim',
            animObject: 'overlays/ovl_En_Sth',
            limbs: { object_ahg_DL_0030F0: ['overlays/ovl_En_Sth/D_80B0A050'] },
            colours: { segments: { 0x08: { env: [190, 110, 0] }, 0x09: { env: [190, 110, 0] } } },
        },
    ],
    /* En_Sw, which leaves the colour of its teeth (`unk_1F4`) at nothing */
    skullwalltula: ['object_st', null, { colours: { limbs: { object_st_DL_001A40: { env: [0, 0, 0] } } } }],
    /* EnNy_Draw draws all three */
    spike: ['object_ny', null, { lists: ['gEnNyMetalBodyDL', 'gEnNyRockBodyDL', 'gEnNySpikeDL'] }],
    /* EnSkb_OverrideLimbDraw and EnTest_OverrideLimbDraw: the glow in the skull, mid-swing */
    stalchild: ['object_skb', null, { colours: { limbs: { gStalchildHeadDL: { env: [207, 207, 207] } } } }],
    stalfos: ['object_sk2', null, { colours: { limbs: { gStalfosSkullDL: { env: [167, 0, 0] } } } }],
    stinger: ['object_ei', null],
    /* its head: a tail segment is a picture turned to the camera */
    tailpasaran: ['object_tp', null, { lists: ['gTailpasaranHeadDL'] }],
    /* EnTa_Draw: segment 9 his skin */
    talon: ['object_ta', null, { mouth: 'gTalonHeadSkinTex' }],
    /* EnTite_Draw, the blue one */
    tektite: [
        'object_tite',
        null,
        {
            segments: {
                0x08: 'object_tite_Tex_001300',
                0x09: 'object_tite_Tex_001700',
                0x0a: 'object_tite_Tex_001900',
            },
        },
    ],
    torch_slug: ['object_bw', null],
    /* En_Hy, one of its 21 sorts: the man with a moustache, whose clothes sModelInfo leaves
     * white. Segment 0x0a the eyes */
    townsperson: [
        'object_boj',
        null,
        {
            anim: 'gObjOsAnim_42AC',
            animObject: 'object_os_anime',
            segments: { 0x0a: 'object_boj_Tex_0005FC' },
            colours: { segments: { 0x08: { env: [255, 255, 255] }, 0x09: { env: [255, 255, 255] } } },
        },
    ],
    treasure_chest_man: ['object_ts', null, { eyes: 'object_ts_Tex_000970' }],
    /* BossTw_TwinrovaOverrideLimbDraw, as she is with her hair in plain buns and no brooms
     * (`unk_5F8`): the hair of fire and ice is see-through and scrolls. An eye on each of 8 and 9 */
    twinrova: [
        'object_tw',
        null,
        {
            skel: 'gTwinrovaSkel',
            anim: 'gTwinrovaWindUpAnim',
            seen: 'whole',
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
    /* Boss_Fd2, out of its hole; Boss_Fd flies in pieces. Segment 9 is the eyes, and
     * BossFd2_OverrideLimbDraw hides the 15 limbs below the hole. From above, its bowed head is a dark lump */
    volvagia: [
        'object_fd2',
        null,
        {
            skel: 'gHoleVolvagiaSkel',
            anim: 'gHoleVolvagiaIdleAnim',
            seen: 'from_below',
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
    wallmaster: ['object_wallmaster', null],
    white_wolfos: ['object_wf', null, { skel: 'gWolfosWhiteSkel', eyes: 'gWolfosWhiteEyeOpenTex' }],
    /* EnFu_Init: calm while Link is a child (his eyes shut as he plays), not the adult's anger */
    windmill_man: ['object_fu', null, { eyes: 'gWindmillManEyeClosedTex', mouth: 'gWindmillManMouthOpenTex' }],
    wolfos: ['object_wf', null, { skel: 'gWolfosNormalSkel', eyes: 'gWolfosNormalEyeOpenTex' }],
    zora: ['object_zo', null],
};
