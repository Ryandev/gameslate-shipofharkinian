import type { FoeEvidenceBook, FoeWeapons } from '../zelda/foe-tables.js';

/*
 * What each of foes.ts's tips rests on, by actor: its damage table and colliders, and the
 * functions that hold when it can be hurt. Test support (foes.test.ts), never shipped.
 */
export type OotWeapon =
    | 'nut'
    | 'stick'
    | 'slingshot'
    | 'bomb'
    | 'boomerang'
    | 'arrow'
    | 'hammer'
    | 'hookshot'
    | 'sword'
    | 'smallSword'
    | 'laterSword'
    | 'jumpAttack'
    | 'fireArrow'
    | 'lightArrow'
    | 'dinsFire';

/* the bits of DMG_* in z64collision_check.h, the same order as a table's rows */
const KOKIRI = 8;
const MASTER = 9;
export const OOT_WEAPONS: FoeWeapons<OotWeapon> = {
    rows: {
        nut: [0],
        stick: [1],
        slingshot: [2],
        bomb: [3],
        boomerang: [4],
        arrow: [5],
        hammer: [6],
        hookshot: [7],
        sword: [KOKIRI, MASTER],
        smallSword: [KOKIRI],
        laterSword: [MASTER],
        jumpAttack: [25, 27],
        fireArrow: [11],
        lightArrow: [13],
        dinsFire: [17],
    },
    any: ['stick', 'slingshot', 'bomb', 'arrow', 'hammer', 'sword'],
    words: [
        [/Deku Nuts?/g, ['nut']],
        [/Deku Sticks?/g, ['stick']],
        [/slingshot( seeds)?/gi, ['slingshot']],
        [/bombs?\b/gi, ['bomb']],
        [/boomerang/gi, ['boomerang']],
        [/fire arrows?/gi, ['fireArrow']],
        [/light arrows?/gi, ['lightArrow']],
        [/arrows?\b/gi, ['arrow']],
        [/hammer/gi, ['hammer']],
        [/hookshot/gi, ['hookshot']],
        [/jump attack/gi, ['jumpAttack']],
        [/first sword’s plain swing|small sword/gi, ['smallSword']],
        [/sword/gi, ['sword', 'smallSword', 'laterSword']],
        [/Din’s Fire/g, ['dinsFire']],
        [/any weapon/gi, ['any']],
    ],
};

const NUT_BOOMERANG_HOOKSHOT = ['nut', 'boomerang', 'hookshot'] as const;
const REDEAD = [
    {
        actor: 'En_Rd',
        hurts: ['sword', 'stick'],
        nothing: ['arrow', 'bomb'],
        /* the Sun's Song freezes it, its stare, its grab */
        code: ['func_80AE2C1C', 'func_80AE4114'],
    },
] as const;
const WOLFOS = [
    {
        actor: 'En_Wf',
        when: 'blocks or sidesteps a nut, arrow or hookshot it sees coming, not while it swipes',
        stuns: NUT_BOOMERANG_HOOKSHOT,
        code: ['EnWf_DodgeRanged', 'EnWf_Blocking', 'EnWf_Slash', 'EnWf_UpdateDamage'],
    },
] as const;
const KEESE = [{ actor: 'En_Firefly', hurts: ['any'], code: ['EnFirefly_UpdateDamage'] }] as const;

export const OOT_FOE_EVIDENCE: FoeEvidenceBook<OotWeapon> = {
    /* the shield's collider bounces a blow before the body's takes it, but not from behind */
    Stalfos: [
        {
            actor: 'En_Test',
            when: 'blocks or sidesteps a nut or arrow and leaps the hookshot; it never watches for the boomerang',
            stuns: NUT_BOOMERANG_HOOKSHOT,
            code: [
                'EnTest_ReactToProjectile',
                'EnTest_UpdateDamage',
                'EnTest_WalkAndBlock',
                'EnTest_SetupStunned',
            ],
        },
    ],
    /* attacks a player within reach who isn't facing it (func_80ADEC9C) */
    Poe: [
        {
            actor: 'En_Poh',
            hurts: ['any'],
            code: ['func_80ADEC9C', 'EnPoh_Disappear'],
        },
    ],
    Octorok: [
        {
            actor: 'En_Okuta',
            code: ['EnOkuta_ProjectileFly', 'EnOkuta_ColliderCheck'],
        },
    ],
    Wallmaster: [{ actor: 'En_Wallmas', hurts: ['any'], stuns: NUT_BOOMERANG_HOOKSHOT }],
    Dodongo: [
        {
            actor: 'En_Dodongo',
            inCode: ['bomb'],
            code: ['EnDodongo_AteBomb', 'EnDodongo_SwallowBomb', 'EnDodongo_BreatheFire'],
        },
    ],
    Keese: KEESE,
    'Fire Keese': KEESE,
    'Ice Keese': KEESE,
    Tektite: [{ actor: 'En_Tite', hurts: ['any'], stuns: NUT_BOOMERANG_HOOKSHOT }],
    /* the boomerang and hookshot scratch it as well as stop it: no row of 0 */
    Leever: [{ actor: 'En_Reeba', hurts: ['any', 'boomerang', 'hookshot'] }],
    Peahat: [
        {
            actor: 'En_Peehat',
            code: [
                'EnPeehat_StateExplode',
                'EnPeehat_Init',
                'EnPeehat_Adult_CollisionCheck',
                'EnPeehat_Larva_StateSeekPlayer',
            ],
        },
    ],
    Dinolfos: [
        {
            actor: 'En_Zf',
            when: 'sidesteps a nut or arrow and leaps the hookshot; it never watches for the boomerang',
            stuns: NUT_BOOMERANG_HOOKSHOT,
            code: ['EnZf_DodgeRangedEngaging', 'EnZf_JumpBack', 'EnZf_Slash'],
        },
    ],
    Lizalfos: [
        {
            actor: 'En_Zf',
            when: 'sidesteps a nut or arrow and leaps the hookshot; it never watches for the boomerang',
            stuns: NUT_BOOMERANG_HOOKSHOT,
            code: ['EnZf_DodgeRangedEngaging', 'EnZf_Slash', 'EnZf_HopAndTaunt'],
        },
    ],
    'King Dodongo': [
        {
            actor: 'Boss_Dodongo',
            hurts: ['sword'],
            inCode: ['bomb'],
            code: ['BossDodongo_AteExplosive', 'BossDodongo_Vulnerable', 'BossDodongo_Roll'],
        },
    ],
    'Queen Gohma': [
        {
            actor: 'Boss_Goma',
            hurts: ['sword', 'slingshot'],
            stuns: ['nut'],
            code: ['BossGoma_UpdateHit', 'BossGoma_FallStruckDown', 'BossGoma_FloorStunned'],
        },
    ],
    'Gohma Larva': [
        {
            actor: 'En_Goma',
            hurts: ['any'],
            stuns: ['nut'],
            code: ['EnGoma_UpdateHit'],
        },
    ],
    Shabom: [
        {
            actor: 'En_Bubble',
            hurts: ['sword', 'stick'],
            inCode: ['boomerang', 'slingshot', 'arrow'],
            code: ['func_809CBCEC'],
        },
    ],
    'Baby Dodongo': [{ actor: 'En_Dodojr', hurts: ['any'] }],
    'Dark Link': [
        {
            actor: 'En_Torch2',
            when: 'he rolls from any arrow, nut, hookshot or explosion',
            borrowedCollider: true,
            hurts: ['sword', 'dinsFire'],
            /* his table takes these, but he rolls from any of them on its way, untouchable */
            inCode: ['arrow', 'bomb', 'nut', 'hookshot'],
            code: ['EnTorch2_SwingSword', 'EnTorch2_GetAttackItem', 'EnTorch2_Update'],
        },
    ],
    Biri: [
        {
            actor: 'En_Bili',
            hurts: ['sword', 'stick', 'boomerang', 'bomb'],
            stuns: ['nut'],
        },
    ],
    Tailpasaran: [
        {
            actor: 'En_Tp',
            when: 'the head is hard and takes no damage; the tail is soft',
            hurts: ['sword', 'hammer', 'stick', 'boomerang'],
            nothing: ['bomb', 'arrow'],
            code: ['EnTp_UpdateDamage'],
        },
    ],
    Skulltula: [
        {
            actor: 'En_St',
            /* EnSt_InitColliders: which weapons the body takes from every side, which only the back */
            inCode: ['nut', 'boomerang', 'arrow', 'bomb', 'hookshot', 'sword', 'stick'],
            code: [
                'EnSt_InitColliders',
                'EnSt_SetLegsCylinderAC',
                'EnSt_CheckBodyStickHit',
                'EnSt_CheckHitBackside',
                'EnSt_CheckHitFrontside',
                'EnSt_DecrStunTimer',
            ],
        },
    ],
    'Torch Slug': [
        {
            actor: 'En_Bw',
            hurts: ['jumpAttack', 'bomb', 'arrow'],
            stuns: ['nut', 'hookshot'],
            nothing: ['smallSword'],
        },
    ],
    Stinger: [
        {
            actor: 'En_Eiyer',
            stuns: ['nut', 'boomerang'],
            code: ['EnEiyer_SetupAppearFromGround', 'EnEiyer_Stunned'],
        },
        { actor: 'En_Weiyer', stuns: ['nut', 'boomerang'] },
    ],
    Moblin: [
        {
            actor: 'En_Mb',
            table: 'sSpearMoblinDamageTable',
            code: ['EnMb_SpearPatrolPrepareAndCharge', 'EnMb_ClubAttack', 'EnMb_Update'],
        },
    ],
    'Phantom Ganon': [
        {
            actor: 'Boss_Ganondrof',
            hurts: ['arrow', 'sword'],
            code: ['BossGanondrof_Paintings', 'BossGanondrof_Return', 'BossGanondrof_Stunned'],
        },
    ],
    Armos: [
        {
            actor: 'En_Am',
            hurts: ['bomb'],
            stuns: ['nut', 'boomerang'],
            inCode: ['smallSword'],
            code: ['EnAm_Stunned', 'EnAm_Statue'],
        },
    ],
    'Deku Baba': [
        {
            actor: 'En_Dekubaba',
            table: 'sDekuBabaDamageTable',
            when: 'hard while folded up on the ground, soft from the lunge on',
            hurts: ['any', 'boomerang'],
            stuns: ['nut'],
            inCode: ['stick'],
            code: ['EnDekubaba_StunnedVertical', 'EnDekubaba_DeadStickDrop', 'EnDekubaba_Lunge'],
        },
        /* upright, only blades and the boomerang touch it */
        {
            actor: 'En_Karebaba',
            when: 'hard while folded up, soft once upright',
            hurts: ['sword'],
            code: ['EnKarebaba_SetupUpright'],
        },
    ],
    'Mad Scrub': [{ actor: 'En_Dekunuts', code: ['EnDekunuts_BeginRun', 'EnDekunuts_Run'] }],
    Bari: [
        {
            actor: 'En_Vali',
            hurts: ['sword'],
            stuns: ['nut', 'boomerang'],
            code: ['EnVali_DischargeLightning', 'EnVali_DivideAndDie'],
        },
    ],
    Bubble: [
        {
            actor: 'En_Bb',
            table: 'sDamageTableBlueGreen',
            hurts: ['arrow', 'bomb'],
            stuns: NUT_BOOMERANG_HOOKSHOT,
            code: ['EnBb_Down', 'EnBb_CollisionCheck'],
        },
    ],
    'Blade Trap': [{ actor: 'En_Trap', code: ['EnTrap_Update'] }],
    Beamos: [
        {
            actor: 'En_Vm',
            hurts: ['bomb'],
            only: 'code',
            code: ['EnVm_CheckHealth', 'EnVm_SetupStun', 'EnVm_Die'],
        },
    ],
    Floormaster: [
        {
            actor: 'En_Floormas',
            when: 'hard from its hover until it lands, and while it splits',
            hurts: ['any'],
            stuns: NUT_BOOMERANG_HOOKSHOT,
            code: [
                'EnFloormas_SetupHover',
                'EnFloormas_MakeVulnerable',
                'EnFloormas_Split',
                'EnFloormas_Merge',
            ],
        },
    ],
    Gibdo: REDEAD,
    ReDead: REDEAD,
    /* surrounded, a sword's row makes Meg spin away (func_80ADC10C); copies vanish */
    'Poe Sister': [
        {
            actor: 'En_Po_Sisters',
            when: 'hard while she spins, untouchable while faded out',
            hurts: ['arrow', 'hookshot', 'sword'],
            code: ['func_80ADAD54', 'func_80ADC10C', 'func_80ADB770', 'func_80ADB338'],
        },
    ],
    Skullwalltula: [
        {
            actor: 'En_Sw',
            hurts: ['slingshot', 'arrow'],
            inCode: ['boomerang', 'hookshot'],
            code: ['func_80B0C9F0'],
        },
    ],
    Volvagia: [
        {
            actor: 'Boss_Fd2',
            hurts: ['hammer', 'sword'],
            code: ['BossFd2_CollisionCheck', 'BossFd2_Vulnerable'],
        },
        { actor: 'Boss_Fd', code: ['BossFd_Fly'] },
    ],
    'Flare Dancer': [
        {
            actor: 'En_Fd',
            inCode: ['bomb', 'hookshot', 'hammer'],
            code: ['EnFd_CheckHammer', 'EnFd_ColliderCheck', 'EnFd_WaitForCore'],
        },
        { actor: 'En_Fw', code: ['EnFw_CheckCollider'] },
    ],
    'Dead Hand': [
        {
            actor: 'En_Dh',
            hurts: ['sword'],
            nothing: ['arrow'],
            code: ['EnDh_Attack', 'EnDh_Walk'],
        },
        { actor: 'En_Dha', code: ['EnDha_Wait'] },
    ],
    'Muscle Block': [
        {
            actor: 'En_Brob',
            inCode: ['boomerang'],
            code: ['EnBrob_Update', 'func_809CB054'],
        },
    ],
    Barinade: [
        {
            actor: 'Boss_Va',
            hurts: ['sword'],
            stuns: ['boomerang'],
            code: ['BossVa_SupportAttached', 'BossVa_BodyPhase4', 'BossVa_BariPhase3Attack'],
        },
    ],
    Morpha: [
        {
            actor: 'Boss_Mo',
            hurts: ['hookshot', 'sword'],
            code: ['BossMo_CoreCollisionCheck', 'BossMo_Tentacle'],
        },
    ],
    Shellblade: [
        {
            actor: 'En_Sb',
            hurts: ['sword', 'dinsFire'],
            code: ['EnSb_UpdateDamage', 'EnSb_Lunge'],
        },
    ],
    'Big Octo': [
        {
            actor: 'En_Bigokuta',
            hurts: ['smallSword'],
            stuns: ['boomerang'],
            harmless: ['bomb', 'arrow'],
            code: ['EnBigokuta_UpdateDamage'],
        },
    ],
    Twinrova: [
        {
            actor: 'Boss_Tw',
            code: ['BossTw_CheckBeamReflection', 'BossTw_BlastShieldCheck', 'BossTw_TwinrovaStun'],
        },
    ],
    'Like Like': [
        {
            actor: 'En_Rr',
            hurts: ['any'],
            stuns: ['boomerang', 'hookshot'],
            code: ['EnRr_GrabPlayer', 'EnRr_SetupReleasePlayer', 'EnRr_Death'],
        },
    ],
    'Parasitic Tentacle': [{ actor: 'En_Ba', hurts: ['boomerang'], only: 'table' }],
    Anubis: [
        {
            actor: 'En_Anubice',
            hurts: ['dinsFire', 'fireArrow'],
            code: ['EnAnubice_FindFlameCircles', 'EnAnubice_Update'],
        },
    ],
    Ganondorf: [
        {
            actor: 'Boss_Ganon',
            hurts: ['sword', 'lightArrow'],
            code: ['BossGanon_HitByLightBall', 'BossGanon_Vulnerable', 'BossGanon_UpdateDamage'],
        },
    ],
    'Bongo Bongo': [
        {
            actor: 'Boss_Sst',
            when: 'a hand turns hard while it punches, or once stunned; the head is soft only while stunned',
            hurts: ['arrow', 'hookshot', 'sword'],
            code: [
                'BossSst_HeadSetupVulnerable',
                'BossSst_HandStunned',
                'BossSst_HeadCharge',
                'BossSst_HeadVulnerable',
            ],
        },
    ],
    /* the switch on damageEffect runs only with the spikes in: unk_1E0 at 0.25 (EnNy_TurnToStone) */
    Spike: [
        {
            actor: 'En_Ny',
            hurts: ['laterSword', 'arrow', 'bomb', 'hookshot'],
            code: ['EnNy_TurnToStone', 'EnNy_CollisionCheck'],
        },
    ],
    'Iron Knuckle': [
        {
            actor: 'En_Ik',
            hurts: ['sword'],
            inCode: ['arrow'],
            code: ['func_80A75FA0'],
        },
    ],
    'Flying Pot': [{ actor: 'En_Tubo_Trap', code: ['EnTuboTrap_HandleImpact'] }],
    Freezard: [
        {
            actor: 'En_Fz',
            hurts: ['fireArrow', 'dinsFire', 'laterSword', 'bomb', 'hookshot'],
            harmless: ['arrow'],
        },
    ],
    'Big Poe': [{ actor: 'En_Po_Field', hurts: ['any'] }],
    Ganon: [
        {
            actor: 'Boss_Ganon2',
            hurts: ['lightArrow', 'laterSword'],
            code: ['func_80902348', 'BossGanon2_Update'],
        },
    ],
    'Gerudo Thief': [
        {
            actor: 'En_GeldB',
            when: 'blocks or sidesteps shots and leaps the hookshot: the tip offers her none',
            code: ['EnGeldB_Block', 'EnGeldB_SpinAttack'],
        },
    ],
    'White Wolfos': WOLFOS,
    Wolfos: WOLFOS,
    /* it burrows by day (func_80AFCF48) */
    Stalchild: [
        {
            actor: 'En_Skb',
            hurts: ['any'],
            code: ['func_80AFCF48', 'EnSkb_SetupAttack'],
        },
    ],
    Guay: [{ actor: 'En_Crow', hurts: ['any'] }],
};
