import type { FoeEvidenceBook, FoeWeapons } from '../zelda/foe-tables.js';

/*
 * What each of foes.ts's tips rests on, by actor: its damage table and colliders, and the
 * functions that hold when it can be hurt. Test support (foes.test.ts), never shipped.
 */
export type MmWeapon =
    | 'nut'
    | 'stick'
    | 'bomb'
    | 'powderKeg'
    | 'zoraFins'
    | 'arrow'
    | 'hookshot'
    | 'goronPunch'
    | 'sword'
    | 'groundPound'
    | 'fireArrow'
    | 'iceArrow'
    | 'lightArrow'
    | 'spikedRoll'
    | 'bubble'
    | 'flowerLaunch'
    | 'zoraBarrier'
    | 'mirrorLight'
    | 'zoraPunch';

/* the bits of DMG_* in z64collision_check.h, the same order as a table's rows */
export const MM_WEAPONS: FoeWeapons<MmWeapon> = {
    rows: {
        nut: [0],
        stick: [1],
        bomb: [3],
        zoraFins: [4],
        arrow: [5],
        hookshot: [7],
        goronPunch: [8],
        sword: [9],
        groundPound: [10],
        fireArrow: [11],
        iceArrow: [12],
        lightArrow: [13],
        spikedRoll: [14],
        bubble: [16],
        flowerLaunch: [17],
        zoraBarrier: [19],
        mirrorLight: [21],
        zoraPunch: [23],
        powderKeg: [31],
    },
    any: ['stick', 'bomb', 'zoraFins', 'arrow', 'goronPunch', 'sword', 'zoraPunch'],
    words: [
        [/Deku Nuts?/g, ['nut']],
        [/Deku Sticks?/g, ['stick']],
        [/Deku bubble/g, ['bubble']],
        [/launch from (the|a) Deku Flower|Deku Flower launch/g, ['flowerLaunch']],
        [/bombs?\b/gi, ['bomb']],
        [/powder keg/gi, ['powderKeg']],
        [/fire, ice or light arrow/gi, ['fireArrow']],
        [/fire arrows?/gi, ['fireArrow']],
        [/ice arrows?/gi, ['iceArrow']],
        [/light arrows?/gi, ['lightArrow']],
        [/arrows?\b/gi, ['arrow']],
        [/hookshot/gi, ['hookshot']],
        [/Goron punch/g, ['goronPunch']],
        [/ground pound/gi, ['groundPound']],
        [/spiked Goron/g, ['spikedRoll']],
        [/Zora punch/g, ['zoraPunch']],
        [/fins/gi, ['zoraFins']],
        [/barrier/gi, ['zoraBarrier']],
        [/Mirror Shield/g, ['mirrorLight']],
        [/sword/gi, ['sword']],
        [/any weapon/gi, ['any']],
    ],
};

const REDEAD_ROWS = {
    hurts: ['sword', 'stick', 'bomb'],
    harmless: ['arrow'],
} as const;
const REDEAD = [
    {
        actor: 'En_Rd',
        ...REDEAD_ROWS,
        code: ['EnRd_AttemptPlayerFreeze', 'EnRd_Grab', 'EnRd_ShouldNotDance'],
    },
    {
        actor: 'En_Railgibud',
        ...REDEAD_ROWS,
        code: ['EnRailgibud_CheckForGibdoMask'],
    },
] as const;
const PIRATE_LEADER = [
    {
        actor: 'En_Ge3',
        code: ['EnGe3_AveilsChamberIdle', 'EnGe3_ThrowPlayerOut'],
    },
    { actor: 'Obj_Comb', hurts: ['arrow'] },
] as const;
const KEESE = [{ actor: 'En_Firefly', hurts: ['any'], code: ['EnFirefly_UpdateDamage'] }] as const;

const LIVING_REMAINS = [
    {
        actor: 'Boss_07',
        table: 'sRemainsDamageTable',
        when: 'once off the wall',
        hurts: ['sword', 'zoraFins', 'arrow', 'fireArrow', 'iceArrow', 'lightArrow'],
        harmless: ['hookshot'],
        pulls: 'it',
        code: ['Boss07_Remains_Move', 'Boss07_Remains_UpdateDamage'],
    },
] as const;

export const MM_FOE_EVIDENCE: FoeEvidenceBook<MmWeapon> = {
    Gekko: [
        {
            actor: 'En_Pametfrog',
            when: 'ducks shots while it rides the Snapper; soft on the ground and on the wall',
            hurts: ['sword', 'arrow', 'goronPunch'],
            code: [
                'EnPametfrog_FallOffSnapper',
                'EnPametfrog_SetupWallCrawl',
                'EnPametfrog_SetupClimbDownWall',
            ],
        },
        {
            actor: 'En_Bigpamet',
            hurts: ['bomb', 'groundPound', 'flowerLaunch'],
            code: ['func_80A286C0'],
        },
    ],
    Octorok: [
        {
            actor: 'En_Okuta',
            when: 'only the blue one is hard, and the game never places it',
            hurts: ['arrow', 'hookshot'],
            code: ['EnOkuta_SetupHide', 'EnOkuta_Projectile_Fly'],
        },
    ],
    Wallmaster: [
        {
            actor: 'En_Wallmas',
            hurts: ['sword', 'arrow'],
            stuns: ['nut'],
            harmless: ['hookshot'],
        },
    ],
    /* func_80877278 is a bomb by its mouth, func_80877E60 the bomb going off inside */
    Dodongo: [
        {
            actor: 'En_Dodongo',
            inCode: ['bomb'],
            code: ['EnDodongo_Init', 'EnDodongo_Update', 'func_80877278', 'func_80877E60'],
        },
    ],
    Keese: KEESE,
    'Fire Keese': KEESE,
    'Ice Keese': KEESE,
    Tektite: [
        {
            actor: 'En_Tite',
            when: 'hard only while the blue one slides on ice',
            hurts: ['any'],
            stuns: ['nut'],
            harmless: ['hookshot'],
        },
    ],
    Peahat: [{ actor: 'En_Peehat', code: ['EnPeehat_Update', 'func_808986A4'] }],
    Dinolfos: [
        {
            actor: 'En_Dinofos',
            when: 'sidesteps arrows and the hookshot close in front; it does not watch for a nut',
            pulls: 'you',
            stuns: ['nut'],
            harmless: ['hookshot'],
            inCode: ['arrow'],
            code: ['EnDinofos_Dodge', 'EnDinofos_BreatheFire', 'EnDinofos_Slash'],
        },
    ],
    Shabom: [
        {
            actor: 'En_Bubble',
            hurts: ['sword', 'goronPunch'],
            inCode: ['arrow'],
            code: ['EnBubble_Update'],
        },
    ],
    /* func_808A6220: which side takes what */
    Skulltula: [
        {
            actor: 'En_St',
            hurts: ['sword', 'hookshot', 'arrow', 'bomb'],
            stuns: ['nut'],
            code: ['func_808A6220', 'EnSt_Update'],
        },
    ],
    'Death Armos': [
        {
            actor: 'En_Famos',
            hurts: ['lightArrow'],
            only: 'code',
            code: ['EnFamos_UpdateFlipStatus', 'EnFamos_DeathSlam'],
        },
    ],
    Armos: [
        {
            actor: 'En_Am',
            hurts: ['bomb', 'sword', 'goronPunch'],
            harmless: ['arrow', 'nut'],
            code: ['EnAm_ApplyEnemyTexture', 'EnAm_UpdateDamage'],
        },
    ],
    'Deku Baba': [
        {
            actor: 'En_Dekubaba',
            when: 'hard while folded up on the ground, soft from the lunge on',
            pulls: 'you',
            hurts: ['sword', 'arrow'],
            stuns: ['nut'],
            harmless: ['hookshot'],
            code: ['EnDekubaba_Lunge'],
        },
    ],
    'Mad Scrub': [{ actor: 'En_Dekunuts', hurts: ['any'] }],
    'Red Bubble': [
        {
            actor: 'En_Bbfall',
            hurts: ['any'],
            stuns: ['nut'],
            harmless: ['hookshot'],
        },
    ],
    'Blue Bubble': [
        {
            actor: 'En_Bb',
            hurts: ['sword'],
            stuns: ['nut', 'hookshot'],
            code: ['EnBb_SetupDamage'],
        },
    ],
    Gomess: [
        {
            actor: 'En_Death',
            when: 'soft once the bats are gone; it can bat a shot away as it comes',
            hurts: ['lightArrow', 'sword', 'arrow'],
            code: ['EnDeath_UpdateCore', 'EnDeath_UpdateDamage'],
        },
    ],
    /* func_808CCDE4: a hit on the eye from the side it looks to */
    Beamos: [
        {
            actor: 'En_Vm',
            hurts: ['bomb', 'powderKeg'],
            only: 'table',
            code: ['func_808CCDE4'],
        },
    ],
    Floormaster: [
        {
            actor: 'En_Floormas',
            when: 'hard from its hover until it lands, and while it splits',
            hurts: ['sword', 'arrow', 'goronPunch'],
            harmless: ['hookshot'],
            code: ['func_808D08D0', 'func_808D1380'],
        },
    ],
    Gibdo: REDEAD,
    ReDead: REDEAD,
    'ReDead / Gibdo': REDEAD,
    Skullwalltula: [
        {
            actor: 'En_Sw',
            table: 'sDamageTable',
            hurts: ['arrow', 'hookshot', 'zoraFins'],
        },
    ],
    Shellblade: [
        {
            actor: 'En_Sb',
            hurts: ['zoraFins', 'zoraPunch'],
            code: ['EnSb_UpdateDamage', 'EnSb_Lunge'],
        },
    ],
    'Mad Jelly & Gekko': [
        {
            actor: 'En_Bigslime',
            hurts: ['iceArrow', 'bomb', 'goronPunch', 'sword', 'arrow'],
            code: ['EnBigslime_SetPlayerParams', 'EnBigslime_BreakIntoMinislime'],
        },
    ],
    'Mini Baba': [
        {
            actor: 'En_Karebaba',
            when: 'hard while folded up, soft once upright',
            hurts: ['any'],
            nothing: ['nut'],
        },
    ],
    'Like Like': [
        {
            actor: 'En_Rr',
            pulls: 'you',
            hurts: ['arrow', 'sword'],
            stuns: ['zoraFins'],
            harmless: ['hookshot'],
        },
    ],
    'Iron Knuckle': [
        {
            actor: 'En_Ik',
            table: 'sDamageTableArmor',
            hurts: ['sword', 'goronPunch'],
            harmless: ['arrow'],
            code: ['EnIk_UpdateArmor', 'EnIk_VerticalAttack'],
        },
        { actor: 'En_Ik', table: 'sDamageTableNoArmor', hurts: ['arrow'] },
    ],
    'Flying Pot': [{ actor: 'En_Tubo_Trap' }],
    Freezard: [
        {
            actor: 'En_Fz',
            hurts: ['goronPunch', 'sword', 'bomb', 'fireArrow'],
            harmless: ['arrow'],
        },
    ],
    'Gerudo Pirate': [
        {
            actor: 'En_Ge2',
            hurts: ['arrow'],
            code: ['EnGe2_LookForPlayer', 'EnGe2_KnockedOut', 'EnGe2_CapturePlayer'],
        },
        { actor: 'En_Ge1' },
    ],
    'Aviel (Pirate Leader)': PIRATE_LEADER,
    'Pirate Leader': PIRATE_LEADER,
    Wolfos: [
        {
            actor: 'En_Wf',
            table: 'sDamageTable1',
            when: 'blocks or backflips from arrows and the hookshot close in front; it does not watch for a nut',
            pulls: 'you',
            stuns: ['nut'],
            harmless: ['hookshot'],
            inCode: ['arrow'],
            code: ['func_8099408C'],
        },
        {
            actor: 'En_Wf',
            table: 'sDamageTable2',
            when: 'blocks or backflips from arrows and the hookshot close in front; it does not watch for a nut',
            pulls: 'you',
            stuns: ['nut'],
            harmless: ['hookshot'],
            inCode: ['arrow'],
            code: ['func_8099408C'],
        },
    ],
    Stalchild: [{ actor: 'En_Skb', hurts: ['any'] }],
    Guay: [{ actor: 'En_Crow', hurts: ['any'] }],
    'Blade Trap': [
        {
            actor: 'Obj_Toge',
            inCode: ['iceArrow'],
            code: ['ObjToge_Update', 'func_809A481C'],
        },
    ],
    Dragonfly: [
        {
            actor: 'En_Grasshopper',
            pulls: 'it',
            hurts: ['arrow'],
            harmless: ['hookshot'],
            code: ['EnGrasshopper_LowerTail', 'EnGrasshopper_Attack'],
        },
    ],
    Garo: [
        {
            actor: 'En_Jso',
            when: 'hard while he guards, soft from the dash until just after the slash',
            hurts: ['fireArrow', 'iceArrow', 'lightArrow', 'arrow'],
            code: ['EnJso_Guard', 'EnJso_DashAttack', 'EnJso_WaitAfterSlash'],
        },
    ],
    'Garo Master': [
        {
            actor: 'En_Jso2',
            when: 'hard until he slashes, soft until just after it',
            code: ['EnJso2_Guard', 'EnJso2_DashAttack', 'EnJso2_WaitAfterSlash', 'EnJso2_BlowUp'],
        },
    ],
    'Igos du Ikana': [
        {
            actor: 'En_Knight',
            table: 'sDamageTableStanding',
            hurts: ['arrow', 'sword'],
            code: ['EnKnight_FallOver', 'EnKnight_GetBackUp', 'EnKnight_Die'],
        },
        {
            actor: 'En_Knight',
            table: 'sDamageTableFallenOver',
            hurts: ['arrow', 'mirrorLight'],
        },
        { actor: 'Boss_06', inCode: ['fireArrow'], code: ['Boss06_Update'] },
    ],
    Odolwa: [
        {
            actor: 'Boss_01',
            table: 'sOdolwaDamageTable',
            hurts: ['arrow', 'zoraFins', 'sword'],
            stuns: ['nut'],
            code: ['Boss01_Guard', 'Boss01_SetupDazed', 'Boss01_UpdateDamage'],
        },
    ],
    Twinmold: [
        {
            actor: 'Boss_02',
            table: 'sBlueTwinmoldDamageTable',
            hurts: ['fireArrow', 'sword'],
            code: ['Boss02_Twinmold_Update', 'Boss02_Tail_Update'],
        },
        {
            actor: 'Boss_02',
            table: 'sRedTwinmoldDamageTable',
            hurts: ['iceArrow', 'sword'],
        },
    ],
    Gyorg: [
        {
            actor: 'Boss_03',
            hurts: ['arrow', 'zoraFins', 'zoraPunch'],
            code: ['Boss03_UpdateCollision', 'Boss03_Stunned'],
        },
    ],
    Wart: [
        {
            actor: 'Boss_04',
            hurts: ['arrow', 'hookshot', 'sword'],
            code: ['Boss04_Update'],
        },
    ],
    'Bio Deku Baba': [
        {
            actor: 'Boss_05',
            table: 'sLilyPadWithHeadDamageTable',
            hurts: ['arrow', 'hookshot', 'zoraFins'],
            code: ['Boss05_LilyPadWithHead_UpdateDamage', 'Boss05_FallingHead_Fall'],
        },
        {
            actor: 'Boss_05',
            table: 'sWalkingHeadDamageTable',
            hurts: ['sword'],
            stuns: ['nut'],
        },
    ],
    Majora: [
        {
            actor: 'Boss_07',
            table: 'sMajorasMaskDamageTable',
            hurts: ['arrow', 'zoraFins', 'sword'],
            code: ['Boss07_Mask_UpdateDamage', 'Boss07_Mask_Stunned'],
        },
        {
            actor: 'Boss_07',
            table: 'sMajorasIncarnationDamageTable',
            hurts: ['any'],
        },
        {
            actor: 'Boss_07',
            table: 'sMajorasWrathDamageTable',
            hurts: ['any'],
            code: ['Boss07_Wrath_UpdateDamage'],
        },
    ],
    "Odolwa's Remains": LIVING_REMAINS,
    "Gyorg's Remains": LIVING_REMAINS,
    "Goht's Remains": LIVING_REMAINS,
    "Twinmold's Remains": LIVING_REMAINS,
    Snapper: [
        {
            actor: 'En_Kame',
            when: 'hard in its shell, soft once flipped',
            hurts: ['bomb', 'flowerLaunch'],
            inCode: ['groundPound'],
            code: [
                'EnKame_SetupFlip',
                'EnKame_RetreatIntoShell',
                'EnKame_Flip',
                'EnKame_UpdateDamage',
            ],
        },
        {
            actor: 'En_Bigpamet',
            hurts: ['bomb', 'groundPound', 'flowerLaunch'],
            code: ['func_80A286C0'],
        },
    ],
    Chuchu: [
        {
            actor: 'En_Slime',
            pulls: 'it',
            hurts: ['sword', 'arrow', 'bomb'],
            harmless: ['goronPunch', 'bubble', 'hookshot'],
            code: ['EnSlime_ReactToBluntHit'],
        },
    ],
    Desbreko: [{ actor: 'En_Pr', hurts: ['zoraFins', 'zoraPunch', 'zoraBarrier'] }],
    Skullfish: [{ actor: 'En_Pr2', hurts: ['zoraFins', 'zoraPunch', 'zoraBarrier'] }],
    Nejiron: [
        {
            actor: 'En_Baguo',
            when: 'hard as it comes up; a hookshot, fins or a bomb set it off once it rolls',
            hurts: ['hookshot', 'zoraFins', 'bomb'],
            harmless: ['arrow'],
            code: ['EnBaguo_CheckForDetonation', 'EnBaguo_Roll'],
        },
    ],
    'Bad Bat': [{ actor: 'En_Bat', hurts: ['any'] }],
    /* the nut's flash clears the ghosts (R_TRANS_FADE_FLASH_ALPHA_STEP) */
    Wizzrobe: [
        {
            actor: 'En_Wiz',
            table: 'sFireWizrobeDamageTable',
            hurts: ['arrow', 'hookshot'],
            inCode: ['nut'],
            code: ['EnWiz_Appear', 'EnWiz_UpdateDamage', 'EnWiz_WindUp'],
        },
        {
            actor: 'En_Wiz',
            table: 'sIceWizrobeDamageTable',
            hurts: ['arrow', 'hookshot'],
            code: ['EnWiz_Appear'],
        },
    ],
    Boe: [{ actor: 'En_Mkk', hurts: ['any'] }],
    'Real Bombchu': [
        {
            actor: 'En_Rat',
            pulls: 'it',
            hurts: ['arrow'],
            stuns: ['nut'],
            harmless: ['hookshot'],
            code: ['EnRat_Update', 'EnRat_Explode'],
        },
    ],
    'Deku Guard': [{ actor: 'En_Look_Nuts', code: ['EnLookNuts_DetectedPlayer'] }],
    /* the eye's collider takes hits only while SlamWait or Stunned run */
    Eyegore: [
        {
            actor: 'En_Egol',
            when: 'shuts its eye to shots as it walks or fires, not while bent down after a slam',
            hurts: ['arrow', 'hookshot', 'bomb'],
            nothing: ['sword'],
            code: ['EnEgol_SlamWait', 'EnEgol_CollisionCheck', 'EnEgol_Laser'],
        },
    ],
    'Big Octo': [
        {
            actor: 'En_Bigokuta',
            hurts: ['arrow', 'hookshot'],
            code: ['EnBigokuta_CheckOneHitKill', 'EnBigokuta_SuckInPlayer'],
        },
    ],
    Dexihand: [
        {
            actor: 'En_Wdhand',
            only: 'table',
            hurts: ['bomb', 'powderKeg', 'zoraFins', 'zoraBarrier'],
            code: ['EnWdhand_GrabbedPlayer'],
        },
    ],
    Goht: [
        {
            actor: 'Boss_Hakugin',
            when: 'his body is hard until he is downed, but his damage code takes the blow itself, so arrows still count',
            hurts: ['spikedRoll', 'arrow', 'bomb'],
            code: [
                'BossHakugin_UpdateCrushingRocksCollision',
                'BossHakugin_UpdateDamage',
                'BossHakugin_Downed',
            ],
        },
    ],
    Eeno: [
        {
            actor: 'En_Snowman',
            hurts: ['fireArrow', 'goronPunch', 'sword', 'arrow'],
            stuns: ['nut'],
            code: ['EnSnowman_Melt', 'EnSnowman_UpdateDamage', 'EnSnowman_CreateSplitEeno'],
        },
    ],
    'Poe Sister': [
        {
            actor: 'En_Po_Sisters',
            when: 'hard while she spins, untouchable while faded out',
            hurts: ['arrow', 'hookshot', 'sword'],
            code: ['EnPoSisters_MegCloneVanish', 'EnPoSisters_SpinToInvis'],
        },
    ],
    Hiploop: [
        {
            actor: 'En_Pp',
            hurts: ['hookshot', 'bomb', 'goronPunch', 'sword'],
            code: ['EnPp_Mask_Detach', 'EnPp_UpdateDamage'],
        },
    ],
    Poe: [
        {
            actor: 'En_Poh',
            pulls: 'it',
            harmless: ['hookshot'],
            code: ['func_80B2D7D4'],
        },
    ],
    'Big Poe': [
        {
            actor: 'En_Bigpo',
            when: 'hard while it spins',
            pulls: 'it',
            hurts: ['arrow', 'sword'],
            harmless: ['hookshot'],
            code: ['EnBigpo_SetupSpinUp', 'EnBigpo_SpinAttack', 'EnBigpo_ApplyDamage'],
        },
    ],
    Leever: [
        {
            actor: 'En_Neo_Reeba',
            pulls: 'it',
            hurts: ['sword', 'arrow'],
            harmless: ['hookshot'],
            nothing: ['nut'],
        },
    ],
    'Deep Python': [
        {
            actor: 'En_Dragon',
            hurts: ['zoraFins', 'zoraPunch', 'zoraBarrier'],
            code: ['EnDragon_Extend', 'EnDragon_Grab', 'EnDragon_UpdateDamage'],
        },
    ],
    'Fighter Pirate': [
        {
            actor: 'En_Kaizoku',
            when: 'hard while she blocks, and she jumps from arrows and the hookshot',
            stuns: ['nut', 'zoraFins'],
            inCode: ['arrow'],
            code: ['EnKaizoku_Block', 'EnKaizoku_DodgeRanged', 'EnKaizoku_PlayerLoss'],
        },
    ],
    'Captain Keeta': [
        {
            actor: 'En_Bsb',
            hurts: ['sword', 'goronPunch'],
            stuns: ['nut', 'arrow'],
            code: ['func_80C0E618', 'func_80C0C610'],
        },
    ],
    Takkuri: [
        {
            actor: 'En_Thiefbird',
            when: 'swerves from shots only as it flies off with something',
            hurts: ['any'],
            code: ['func_80C12B1C'],
        },
    ],
};
