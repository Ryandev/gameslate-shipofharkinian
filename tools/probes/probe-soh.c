/*
 * Every offset plugin/ship-of-harkinian/offsets.ts holds for Ship of Harkinian on x64, from
 * SoH's own headers at the build's tag. Each name is the table's: probe_<table>_<field>. No code
 * runs. In a checkout of the tag with its submodules:
 *
 *   clang-18 --target=x86_64-linux-gnu -S -o - -DF3DEX_GBI_2 -DENABLE_OPENGL \
 *     -Isoh/include -Isoh/src -Ilibultraship/include -Isoh -Isoh/assets -I. \
 *     [-DSOH_9_3] <this file> | grep -A1 '^probe_'
 *
 * For the Windows release, built with MSVC, the same files use nothing of Windows' own: give
 * `--target=x86_64-pc-windows-msvc -nostdlibinc` and `-isystem` a folder with an empty math.h and
 * stdlib.h, which lays structs out by MSVC's rules. That is
 * clang's word for MSVC's layout; MSVC's own is in the zip, whose debug/soh.pdb describes the
 * soh.exe beside it when `llvm-readobj --coff-debug-directory soh.exe` gives the GUID and age of
 * `llvm-pdbutil dump --summary`. `dump --types` holds every struct's members and their offsets (all
 * but the three #defined flags), and `dump --publics` gSaveContext and gPlayState, as section:offset.
 * Read them, never run them. The two must agree.
 *
 * SOH_9_3 is for a tag from 9.3 on, which renamed SaveContext.sceneSetupIndex to sceneLayer and
 * added the speedrun quests. Check sizeof_SaveContext against the program itself.
 */
#include "z64.h"
#include "z64player.h"
#include "overlays/actors/ovl_Boss_Dodongo/z_boss_dodongo.h"

#ifdef SOH_9_3
#define SCENE_LAYER_NAME sceneLayer
#endif
#ifndef SCENE_LAYER_NAME
#define SCENE_LAYER_NAME sceneSetupIndex
#endif

#define P(name, value) const int probe_##name = (int)(value)
#define SV(name, field) P(save_##name, offsetof(SaveContext, field))
#define PS(name, field) P(play_##name, offsetof(PlayState, field))
#define AC(name, field) P(actor_##name, offsetof(Actor, field))
#define PL(name, field) P(player_##name, offsetof(Player, field))
#define SF(name, field) P(save_##name, offsetof(SavedSceneFlags, field))

P(sizeof_SaveContext, sizeof(SaveContext));
P(sizeof_PlayState, sizeof(PlayState));
P(sizeof_Actor, sizeof(Actor));

SV(entranceIndex, entranceIndex);
SV(linkAge, linkAge);
SV(cutsceneIndex, cutsceneIndex);
SV(dayTime, dayTime);
SV(nightFlag, nightFlag);
SV(newf, newf);
SV(healthCapacity, healthCapacity);
SV(health, health);
SV(magicLevel, magicLevel);
SV(magic, magic);
SV(rupees, rupees);
SV(bgsFlag, bgsFlag);
SV(savedSceneNum, savedSceneNum);
SV(equipsButtonItems, equips.buttonItems);
SV(equipsMask, equips.equipment);
SV(invItems, inventory.items);
SV(invAmmo, inventory.ammo);
SV(invEquipment, inventory.equipment);
SV(invUpgrades, inventory.upgrades);
SV(invQuestItems, inventory.questItems);
SV(invDungeonItems, inventory.dungeonItems);
SV(invDungeonKeys, inventory.dungeonKeys);
SV(invGsTokens, inventory.gsTokens);
SV(gsFlags, gsFlags);
SV(worldMapAreaData, worldMapAreaData);
SV(sceneFlags, sceneFlags);
P(save_sceneFlagsStride, sizeof(SavedSceneFlags));
SV(eventChkInf, eventChkInf);
SF(sceneFlagsChest, chest);
SF(sceneFlagsCollect, collect);
SV(itemGetInf, itemGetInf);
SV(infTable, infTable);
SV(fileNum, fileNum);
SV(gameMode, gameMode);
SV(sceneSetupIndex, SCENE_LAYER_NAME);
SV(magicCapacity, magicCapacity);
SV(shipQuestId, ship.quest.id);

PS(stateFrames, state.frames);
PS(sceneNum, sceneNum);
PS(playerActorHead, actorCtx.actorLists[ACTORCAT_PLAYER].head);
PS(npcActorHead, actorCtx.actorLists[ACTORCAT_NPC].head);
PS(enemyActorHead, actorCtx.actorLists[ACTORCAT_ENEMY].head);
PS(propActorHead, actorCtx.actorLists[ACTORCAT_PROP].head);
PS(itemActionActorHead, actorCtx.actorLists[ACTORCAT_ITEMACTION].head);
PS(bossActorHead, actorCtx.actorLists[ACTORCAT_BOSS].head);
PS(actorFlagsChest, actorCtx.flags.chest);
PS(actorFlagsCollect, actorCtx.flags.collect);
PS(csState, csCtx.state);
PS(pauseState, pauseCtx.state);
PS(curRoomNum, roomCtx.curRoom.num);

AC(id, id);
AC(room, room);
AC(params, params);
AC(worldPos, world.pos);
AC(health, colChkInfo.health);
AC(shapeRotY, shape.rot.y);
AC(next, next);
AC(update, update);

/* SOH_CONTROL_*: what Player_InBlockingCsMode (z_player_lib.c) reads */
PL(stateFlags1, stateFlags1);
PL(stateFlags3, stateFlags3);
PL(csAction, csAction);
P(sizeof_stateFlags3, sizeof(((Player*)0)->stateFlags3));
PS(transitionTrigger, transitionTrigger);
P(flags1_blocking, PLAYER_STATE1_DEAD | PLAYER_STATE1_IN_CUTSCENE | PLAYER_STATE1_LOADING);
P(flags3_hookshot, PLAYER_STATE3_FLYING_WITH_HOOKSHOT);
P(trans_trigger_start, TRANS_TRIGGER_START);

/* SOH_EXTRAS_*: the switch and room-clear words (saved and live), the rooms entered, double defense */
SF(sceneFlagsSwitch, swch);
SF(sceneFlagsClear, clear);
SF(sceneFlagsRooms, rooms);
SV(isDoubleDefenseAcquired, isDoubleDefenseAcquired);
PS(actorFlagsSwitch, actorCtx.flags.swch);
PS(actorFlagsClear, actorCtx.flags.clear);

/* what the reader's own constants say: the counts, the tower's scene, the field widths */
P(count_invItems, sizeof(((SaveContext*)0)->inventory.items));
P(count_gsFlags, sizeof(((SaveContext*)0)->gsFlags) / 4);
P(count_eventChkInf, sizeof(((SaveContext*)0)->eventChkInf) / 2);
P(count_itemGetInf, sizeof(((SaveContext*)0)->itemGetInf) / 2);
P(count_infTable, sizeof(((SaveContext*)0)->infTable) / 2);
P(count_sceneFlags, sizeof(((SaveContext*)0)->sceneFlags) / sizeof(SavedSceneFlags));
P(width_shipQuestId, sizeof(((SaveContext*)0)->ship.quest.id));
P(scene_ganons_tower, SCENE_GANONS_TOWER);
P(quest_normal, QUEST_NORMAL);
P(quest_master, QUEST_MASTER);
P(quest_randomizer, QUEST_RANDOMIZER);
P(quest_bossrush, QUEST_BOSSRUSH);
#ifdef SOH_9_3
P(quest_speedrun, QUEST_SPEEDRUN);
P(quest_speedrun_master, QUEST_SPEEDRUN_MASTER);
#endif

/* SOH_ENEMY_HEALTH: the actor's init function (cleared once it has run) and draw function, a Poe Sister's own number (EnPoSisters_Init writes it here), and King Dodongo's
 * hit points, which he keeps himself */
P(enemy_initAt, offsetof(Actor, init));
P(enemy_drawAt, offsetof(Actor, draw));
P(enemy_naviEnemyId, offsetof(Actor, naviEnemyId));
P(enemy_kingDodongoHealth, offsetof(BossDodongo, health));
P(width_kingDodongoHealth, sizeof(((BossDodongo*)0)->health));

/* SOH_BEATEN_KINDS: SoH's own count of each enemy beaten, one u32 a kind, and each kind's place in it */
SV(beatenCounts, ship.stats.count);
P(width_beatenCount, sizeof(((SaveContext*)0)->ship.stats.count[0]));
/* when SoH saw Ganon beaten, 0 until then */
SV(ganonBeatenAt, ship.stats.itemTimestamp[TIMESTAMP_DEFEAT_GANON]);
P(width_ganonBeatenAt, sizeof(((SaveContext*)0)->ship.stats.itemTimestamp[0]));
P(count_beatenCounts, COUNT_MAX);
#define BEATEN(kind) P(beaten_##kind, COUNT_ENEMIES_DEFEATED_##kind)
BEATEN(ANUBIS);
BEATEN(ARMOS);
BEATEN(ARWING);
BEATEN(BARI);
BEATEN(BEAMOS);
BEATEN(BIG_OCTO);
BEATEN(BIRI);
BEATEN(BUBBLE_GREEN);
BEATEN(BUBBLE_BLUE);
BEATEN(BUBBLE_WHITE);
BEATEN(BUBBLE_RED);
BEATEN(BUSINESS_SCRUB);
BEATEN(DARK_LINK);
BEATEN(DEAD_HAND);
BEATEN(DEKU_BABA);
BEATEN(DEKU_BABA_BIG);
BEATEN(DEKU_SCRUB);
BEATEN(DINOLFOS);
BEATEN(DODONGO);
BEATEN(DODONGO_BABY);
BEATEN(DOOR_TRAP);
BEATEN(FLARE_DANCER);
BEATEN(FLOORMASTER);
BEATEN(FLYING_POT);
BEATEN(FLOOR_TILE);
BEATEN(FREEZARD);
BEATEN(GERUDO_THIEF);
BEATEN(GIBDO);
BEATEN(GOHMA_LARVA);
BEATEN(GUAY);
BEATEN(IRON_KNUCKLE);
BEATEN(IRON_KNUCKLE_NABOORU);
BEATEN(KEESE);
BEATEN(KEESE_FIRE);
BEATEN(KEESE_ICE);
BEATEN(LEEVER);
BEATEN(LEEVER_BIG);
BEATEN(LIKE_LIKE);
BEATEN(LIZALFOS);
BEATEN(MAD_SCRUB);
BEATEN(MOBLIN);
BEATEN(MOBLIN_CLUB);
BEATEN(OCTOROK);
BEATEN(PARASITIC_TENTACLE);
BEATEN(PEAHAT);
BEATEN(PEAHAT_LARVA);
BEATEN(POE);
BEATEN(POE_BIG);
BEATEN(POE_COMPOSER);
BEATEN(POE_SISTERS);
BEATEN(REDEAD);
BEATEN(SHABOM);
BEATEN(SHELLBLADE);
BEATEN(SKULLTULA);
BEATEN(SKULLTULA_BIG);
BEATEN(SKULLTULA_GOLD);
BEATEN(SKULLWALLTULA);
BEATEN(SKULL_KID);
BEATEN(SPIKE);
BEATEN(STALCHILD);
BEATEN(STALFOS);
BEATEN(STINGER);
BEATEN(TAILPASARAN);
BEATEN(TEKTITE_BLUE);
BEATEN(TEKTITE_RED);
BEATEN(TORCH_SLUG);
BEATEN(WALLMASTER);
BEATEN(WITHERED_DEKU_BABA);
BEATEN(WOLFOS);
BEATEN(WOLFOS_WHITE);
