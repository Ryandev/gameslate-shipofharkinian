/*
 * Every offset plugin/ship-of-harkinian/offsets.ts holds for Ship of Harkinian on x64, from
 * SoH's own headers at the build's tag. Each name is the table's: probe_<table>_<field>. No code
 * runs. In a checkout of the tag with its submodules:
 *
 *   clang-18 --target=x86_64-linux-gnu -S -o - -DF3DEX_GBI_2 -DENABLE_OPENGL \
 *     -Isoh/include -Isoh/src -Ilibultraship/include -Isoh -Isoh/assets -I. \
 *     [-DSOH_9_3] <this file> | grep -A1 '^probe_'
 *
 * For the Windows release, built with MSVC, the same files need nothing of Windows' own: use
 * `--target=x86_64-pc-windows-msvc -nostdlibinc`, which lays structs out by MSVC's rules. That is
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
SV(sceneFlags, sceneFlags);
P(save_sceneFlagsStride, sizeof(SavedSceneFlags));
SV(eventChkInf, eventChkInf);
SF(sceneFlagsChest, chest);
SF(sceneFlagsCollect, collect);
SV(itemGetInf, itemGetInf);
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
