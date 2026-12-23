import type { ModelPick } from '../model.js';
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
 * actor's SkelAnime_Init names (zeldaret/oot, zeldaret/mm). An Ocarina of Time object with no
 * skeleton names the display lists its actor draws where it holds several (Majora's Mask's
 * don't yet: #4). Eyes are named where the guess takes a shut pair, or another actor's. A person
 * with a Ref picture draws the picture's model (`asPictured`).
 */

export type ActorObject = readonly [objectDir: string, variant: string | null, pick?: ModelPick];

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

export const MM_ACTOR_OBJECTS: Readonly<Record<string, ActorObject>> = {
    anju: asPictured('anju'),
    armos: ['object_am', null],
    /* her live name; pirate_leader is her pin's */
    aviel: ['object_gla', null],
    bad_bat: ['object_bat', null],
    bank_teller: ['object_boj', null],
    beamos: ['object_vm', null],
    big_octo: ['object_bigokuta', null],
    big_poe: ['object_bigpo', null],
    biggoron: ['object_dai', null],
    bio_deku_baba: ['object_boss05', null, { skel: 'gBioDekuBabaHeadSkel' }],
    blade_trap: ['object_trap', null],
    blue_bubble: ['object_bb', null],
    boe: ['object_mkk', null],
    bomb_shop_lady: asPictured('bomb_shop_lady'),
    bomber: asPictured('bombers'),
    bomber_guard: ['object_cs', null],
    boss_chest: ['object_box', 'ornate'],
    /* the Business Scrubs (En_Akindonuts) load object_dnt; object_dns is the King's guards */
    business_scrub: ['object_dnt', null],
    captain_keeta: ['object_bsb', null],
    carpenter: ['object_daiku', null],
    chest: ['object_box', 'standard'],
    chest_shop_girl: ['object_bg', null, { skel: 'gTreasureChestShopGalSkel' }],
    chuchu: ['object_slime', null],
    clock_town_guard: ['object_sdn', null],
    cremia: asPictured('cremia'),
    curiosity_shop_man: asPictured('curiosity_shop_man'),
    dampe: ['object_tk', null],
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
    dinolfos: ['object_dinofos', null],
    dodongo: ['object_dodongo', null],
    dragonfly: ['object_grasshopper', null],
    eeno: ['object_snowman', null, { skel: 'gEenoSkel' }],
    evan: ['object_zos', null],
    eyegore: ['object_eg', null],
    /* En_Kaizoku loads object_kz; object_kaizoku_obj is the fortress's props */
    fighter_pirate: ['object_kz', null, { anim: 'gFighterPirateWalkAnim' }],
    fire_keese: ['object_firefly', null],
    floormaster: ['object_wallmaster', null],
    flying_pot: ['object_tsubo', null],
    freezard: ['object_fz', null],
    frog: ['object_fr', null],
    gabora: ['object_kgy', null],
    garo: ['object_jso', null, { skel: 'gGaroSkel' }],
    garo_master: ['object_jso', null, { skel: 'gGaroMasterSkel' }],
    gekko: ['object_bigslime', null],
    gerudo_pirate: ['object_ge1', null],
    giant: asPictured('four_giants'),
    gibdo: ['object_rd', null, { skel: 'gGibdoSkel' }],
    gilded_chest: ['object_box', 'gilded'],
    goht: ['object_boss_hakugin', null],
    gomess: ['object_death', null],
    /* object_gm holds no model: En_Gm loads object_in2 */
    gorman: asPictured('gorman'),
    gorman_bros: asPictured('gorman_brothers'),
    goron: ['object_oF1d_map', null],
    /* not his drum's skeleton, nor its idle */
    goron_elder: ['object_jg', null, { skel: 'gGoronElderSkel', anim: 'gGoronElderIdleAnim' }],
    goron_elders_son: ['object_gk', null],
    grog: asPictured('grog'),
    guard: ['object_sdn', null],
    guay: ['object_crow', null],
    guru_guru: asPictured('guru_guru'),
    gyorg: ['object_boss03', null, { skel: 'gGyorgSkel' }],
    happy_mask_salesman: asPictured('happy_mask_salesman'),
    hiploop: ['object_pp', null, { skel: 'gHiploopSkel' }],
    ice_keese: ['object_firefly', null],
    igos_du_ikana: ['object_knight', null, { skel: 'gIgosSkel' }],
    iron_knuckle: ['object_ik', null],
    japas: ['object_zob', null],
    jim: ['object_cs', null],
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
    keese: ['object_firefly', null],
    /* En_Trt; object_tru is Koume's (En_Tru) */
    kotake: ['object_trt', null],
    /* En_Tru, in the Woods of Mystery; object_tro is her kiosk */
    koume: ['object_tru', null],
    leever: ['object_rb', null],
    like_like: ['object_rr', null],
    lulu: asPictured('lulu'),
    mad_scrub: ['object_dekunuts', null],
    madame_aroma: asPictured('madame_aroma'),
    /* the mask, the first form Link fights */
    majora: ['object_boss07', null, { skel: 'gMajorasMaskSkel', anim: 'gMajorasMaskFloatingAnim' }],
    mayor_dotour: asPictured('mayor_dotour'),
    mikau: asPictured('mikau'),
    mini_baba: ['object_dekubaba', null],
    /* the rope and the pole are props' skeletons */
    monkey: ['object_mnk', null, { skel: 'gMonkeySkel', anim: 'object_mnk_Anim_0105DC' }],
    moon_child: ['object_ob', null],
    mutoh: ['object_toryo', null],
    nejiron: ['object_goroiwa', null],
    octorok: ['object_okuta', null],
    /* not his moths' */
    odolwa: ['object_boss01', null, { skel: 'gOdolwaSkel', anim: 'gOdolwaReadyAnim' }],
    pamela: ['object_pamera', null],
    /* as a man, as in his Ref picture: the Gibdo would tell his curse */
    pamelas_father: asPictured('pamela_and_her_father'),
    peahat: ['object_ph', null],
    pierre: ['object_ka', null],
    pirate_leader: ['object_gla', null],
    playground_scrub: ['object_dnt', null],
    poe: ['object_po', null],
    poe_sister: ['object_po_sisters', null],
    postman: asPictured('postman'),
    real_bombchu: ['object_rat', null],
    red_bubble: ['object_bb', null],
    redead: ['object_rd', null, { skel: 'gRedeadSkel' }],
    redead_gibdo: ['object_rd', null, { skel: 'gRedeadSkel' }],
    romani: asPictured('romani'),
    rosa_sister: asPictured('rosa_sisters'),
    sakon: ['object_ps', null],
    shabom: ['object_bubble', null],
    shellblade: ['object_sb', null],
    shiro: asPictured('shiro'),
    skullfish: ['object_pr', null, { skel: 'object_pr_Skel_004188', anim: 'object_pr_Anim_004340' }],
    skulltula: ['object_st', null],
    skullwalltula: ['object_st', null],
    /* En_Hidden_Nuts loads object_hintnuts; object_dnq is the Deku Princess */
    sleeping_scrub: ['object_hintnuts', null, { anim: 'object_hintnuts_Anim_0024CC' }],
    snapper: ['object_tl', null, { skel: 'gSnapperSkel' }],
    stalchild: ['object_skb', null],
    swordsman: ['object_ah', null],
    takkuri: ['object_thiefbird', null],
    tektite: ['object_tite', null],
    tijo: ['object_zod', null],
    /* standing: floating, the token frames only his balloon */
    tingle: ['object_bal', null, { anim: 'gTingleIdleAnim' }],
    toto: asPictured('toto'),
    townsperson: ['object_boj', null],
    twinmold: ['object_boss02', null, { skel: 'gTwinmoldHeadSkel', anim: 'gTwinmoldHeadFlyAnim' }],
    viscen: ['object_sdn', null],
    wallmaster: ['object_wallmaster', null],
    wart: ['object_boss04', null],
    wizzrobe: ['object_wiz', null],
    wolfos: ['object_wf', null, { skel: 'gWolfosNormalSkel' }],
    zora: ['object_zo', null],
    zubora: ['object_kbt', null],
};

export const OOT_ACTOR_OBJECTS: Readonly<Record<string, ActorObject>> = {
    anubis: ['object_anubice', null],
    armos: ['object_am', null],
    baby_dodongo: ['object_dodojr', null],
    bari: ['object_vali', null],
    beamos: ['object_vm', null],
    bean_seller: ['object_ms', null],
    big_octo: ['object_bigokuta', null],
    big_poe: ['object_po_field', null],
    /* EnBili_Draw: segment 8 is the tentacles' texture */
    biri: ['object_bl', null, { anim: 'gBiriDefaultAnim', eyes: 'gBiriTentacles0Tex' }],
    /* not the landmine and unused spike beside it */
    blade_trap: ['object_trap', null, { lists: ['gSlidingBladeTrapDL'] }],
    bonooru: ['object_ka', null],
    boss_chest: ['object_box', 'ornate'],
    bowling_girl: ['object_bg', null],
    bubble: ['object_Bb', null],
    business_scrub: ['object_shopnuts', null],
    carpenter: ['object_daiku', null],
    carpenter_boss: ['object_toryo', null],
    /* the pins' name for Grog */
    carpenters_son: ['object_hs', null],
    carpet_merchant: ['object_js', null],
    castle_guard: ['object_sd', null],
    chest: ['object_box', 'standard'],
    cucco_lady: [
        'object_ane',
        null,
        { anim: 'gObjOsAnim_07D0', animObject: 'object_os_anime', eyes: 'gCuccoLadyEyeOpenTex' },
    ],
    cursed_rich_man: ['object_ssh', null],
    dampe: asPicturedOot('dampe'),
    dampes_ghost: ['object_tk', null],
    /* En_Torch2 is built on Link's code: Link's stance with a sword in hand */
    dark_link: [
        'object_torch2',
        null,
        { anim: 'gPlayerAnim_link_normal_wait', animObject: 'gameplay_keep' },
    ],
    darunia: asPicturedOot('darunia'),
    /* En_Dh; the other skeleton is En_Dha's, one of the hands in the ground */
    dead_hand: ['object_dh', null, { skel: 'object_dh_Skel_007E88', anim: 'object_dh_Anim_005880' }],
    deku_baba: ['object_dekubaba', null],
    dinolfos: ['object_zf', null, { skel: 'gZfDinolfosSkel' }],
    diving_zora: ['object_zo', null],
    dodongo: ['object_dodongo', null],
    /* En_Fd loads object_fw; object_fd is Volvagia's */
    flare_dancer: ['object_fw', null, { skel: 'gFlareDancerSkel', anim: 'gFlareDancerGettingUpAnim' }],
    floormaster: ['object_wallmaster', null],
    /* En_Tubo_Trap draws the dungeons' pot, whole */
    flying_pot: ['gameplay_dangeon_keep', null, { lists: ['gPotDL'] }],
    /* whole, not over its chipped states and its breath */
    freezard: ['object_fz', null, { lists: ['gFreezardIntactDL'] }],
    gerudo_thief: ['object_geldb', null, { eyes: 'gGerudoRedEyeOpenTex' }],
    gerudo_guard: ['object_ge1', null],
    gibdo: ['object_rd', null, { skel: 'gGibdoSkel' }],
    gohma_larva: ['object_gol', null],
    /* standing, as when spoken to (func_80A454CC, En_Go2) */
    goron: ['object_oF1d_map', null, { anim: 'gGoronAnim_0021D0', eyes: 'gGoronCsEyeOpenTex' }],
    graveyard_boy: ['object_cs', null],
    /* as she waits, not falling back into the fountain */
    great_fairy: ['object_dy_obj', null, { anim: 'gGreatFairySittingAnim', eyes: 'gGreatFairyEyeOpenTex' }],
    guay: ['object_crow', null],
    ingo: asPicturedOot('ingo'),
    /* not the armour breaking off Nabooru, nor its pieces */
    iron_knuckle: ['object_ik', null, { skel: 'gIronKnuckleSkel', anim: 'gIronKnuckleWalkAnim' }],
    kaepora_gaebora: asPicturedOot('kaepora_gaebora'),
    keese: ['object_firefly', null],
    king_zora: ['object_kz', null],
    /* En_Ko takes its animations from object_os_anime */
    kokiri: ['object_km1', null, { anim: 'gKokiriStandingAnim', animObject: 'object_os_anime' }],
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
    nabooru: asPicturedOot('nabooru'),
    octorok: ['object_okuta', null],
    peahat: ['object_peehat', null],
    pierre: ['object_ka', null],
    poe: ['object_poh', null],
    poe_collector: ['object_ps', null],
    poe_sister: ['object_po_sisters', null],
    potion_granny: ['object_ds', null],
    princess_ruto: asPicturedOot('ruto_and_king_zora'),
    princess_zelda: asPicturedOot('princess_zelda'),
    rauru: asPicturedOot('rauru'),
    redead: ['object_rd', null, { skel: 'gRedeadSkel' }],
    running_man: ['object_mm', null],
    saria: asPicturedOot('saria'),
    shabom: ['object_bubble', null],
    sheik: asPicturedOot('sheik'),
    shellblade: ['object_sb', null],
    shopkeeper: ['object_ossan', null],
    skull_kid: ['object_skj', null],
    skulltula: ['object_st', null],
    /* EnNy_Draw draws all three */
    spike: ['object_ny', null, { lists: ['gEnNyMetalBodyDL', 'gEnNyRockBodyDL', 'gEnNySpikeDL'] }],
    stalchild: ['object_skb', null],
    stalfos: ['object_sk2', null],
    stinger: ['object_ei', null],
    /* its head: a tail segment is a picture turned to the camera */
    tailpasaran: ['object_tp', null, { lists: ['gTailpasaranHeadDL'] }],
    talon: ['object_ta', null],
    tektite: ['object_tite', null],
    torch_slug: ['object_bw', null],
    treasure_chest_man: ['object_ts', null],
    wallmaster: ['object_wallmaster', null],
    white_wolfos: ['object_wf', null, { skel: 'gWolfosWhiteSkel', eyes: 'gWolfosWhiteEyeOpenTex' }],
    windmill_man: ['object_fu', null],
    wolfos: ['object_wf', null, { skel: 'gWolfosNormalSkel', eyes: 'gWolfosNormalEyeOpenTex' }],
    zora: ['object_zo', null],
};
