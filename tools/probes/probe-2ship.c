/*
 * Every offset plugin/2ship2harkinian/offsets.ts holds for 2 Ship 2 Harkinian on x64, from 2Ship's own
 * headers at the build's tag (4.0.2 is acfd617, 5.0.1 is 8a24047). Each name is the table's: probe_<table>_<field>. No
 * code runs. In a checkout of the tag with its submodules:
 *
 *   clang-18 --target=x86_64-linux-gnu -S -o - -DF3DEX_GBI_2 -DNON_MATCHING -DNON_EQUIVALENT \
 *     -DENABLE_OPENGL -Imm/include -Imm/include/PR -Imm/src -Ilibultraship/include -Imm \
 *     -Imm/2s2h -Imm/assets <this file> | grep -A1 '^probe_'
 *
 * For the Windows release, built with MSVC, use `--target=x86_64-pc-windows-msvc -nostdlibinc` and
 * `-isystem` a folder with an empty math.h, stdlib.h and string.h (nothing of theirs is used). The
 * layout is then clang's word for MSVC's; MSVC's own is in the zip's debug/2ship.pdb, read as
 * probe-soh.c's header says. The two must agree. Check sizeof_SaveContext against the program itself.
 *
 * The output for a version is plugin/2ship2harkinian/fixtures/probe-2ship-<version>.txt, and
 * probe-2ship-<version>-windows.txt.
 */
#include "z64play.h"
#include "z64save.h"
#include "z64player.h"

#define P(name, value) const int probe_##name = (int)(value)
#define SV(name, field) P(save_##name, offsetof(SaveContext, field))
#define PS(name, field) P(play_##name, offsetof(PlayState, field))
#define AC(name, field) P(actor_##name, offsetof(Actor, field))
#define PL(name, field) P(player_##name, offsetof(Player, field))

P(sizeof_SaveContext, sizeof(SaveContext));
P(sizeof_PlayState, sizeof(PlayState));
P(sizeof_Actor, sizeof(Actor));
P(sizeof_Player, sizeof(Player));

SV(entrance, save.entrance);
SV(equippedMask, save.equippedMask);
SV(isFirstCycle, save.isFirstCycle);
SV(cutsceneIndex, save.cutsceneIndex);
SV(time, save.time);
SV(isNight, save.isNight);
SV(day, save.day);
SV(playerForm, save.playerForm);
SV(snowheadCleared, save.snowheadCleared);
SV(newf, save.saveInfo.playerData.newf);
SV(resetCount, save.saveInfo.playerData.threeDayResetCount);
SV(healthCapacity, save.saveInfo.playerData.healthCapacity);
SV(health, save.saveInfo.playerData.health);
SV(magicLevel, save.saveInfo.playerData.magicLevel);
SV(magic, save.saveInfo.playerData.magic);
SV(rupees, save.saveInfo.playerData.rupees);
SV(doubleDefense, save.saveInfo.playerData.doubleDefense);
SV(owlActivationFlags, save.saveInfo.playerData.owlActivationFlags);
SV(savedSceneId, save.saveInfo.playerData.savedSceneId);
SV(equipsButtonItems, save.saveInfo.equips.buttonItems);
SV(equipsMask, save.saveInfo.equips.equipment);
SV(invItems, save.saveInfo.inventory.items);
SV(invAmmo, save.saveInfo.inventory.ammo);
SV(invUpgrades, save.saveInfo.inventory.upgrades);
SV(invQuestItems, save.saveInfo.inventory.questItems);
SV(invDungeonItems, save.saveInfo.inventory.dungeonItems);
SV(invDungeonKeys, save.saveInfo.inventory.dungeonKeys);
SV(invStrayFairies, save.saveInfo.inventory.strayFairies);
SV(permSceneFlags, save.saveInfo.permanentSceneFlags);
P(save_permSceneStride, sizeof(PermanentSceneFlags));
SV(skullTokenCount, save.saveInfo.skullTokenCount);
SV(weekEventReg, save.saveInfo.weekEventReg);
SV(regionsVisited, save.saveInfo.regionsVisited);
SV(worldMapCloudVisibility, save.saveInfo.worldMapCloudVisibility);
SV(saveType, save.shipSaveInfo.saveType);
SV(fileCompletedAt, save.shipSaveInfo.fileCompletedAt);
SV(fileNum, fileNum);
SV(gameMode, gameMode);
SV(magicCapacity, magicCapacity);
SV(cycleSceneFlags, cycleSceneFlags);
P(save_cycleSceneStride, sizeof(CycleSceneFlags));

PS(stateFrames, state.frames);
PS(sceneId, sceneId);
PS(playerActorFirst, actorCtx.actorLists[ACTORCAT_PLAYER].first);
PS(npcActorFirst, actorCtx.actorLists[ACTORCAT_NPC].first);
PS(enemyActorFirst, actorCtx.actorLists[ACTORCAT_ENEMY].first);
PS(propActorFirst, actorCtx.actorLists[ACTORCAT_PROP].first);
PS(itemActionActorFirst, actorCtx.actorLists[ACTORCAT_ITEMACTION].first);
PS(bossActorFirst, actorCtx.actorLists[ACTORCAT_BOSS].first);
/* the door flags (plugin/zelda/tools/map/door-rules.ts), and the scene's own chests and collectibles */
PS(actorFlagsSwitches, actorCtx.sceneFlags.switches);
PS(actorFlagsChest, actorCtx.sceneFlags.chest);
PS(actorFlagsClearedRoom, actorCtx.sceneFlags.clearedRoom);
PS(actorFlagsCollect, actorCtx.sceneFlags.collectible);
PS(csState, csCtx.state);
PS(pauseState, pauseCtx.state);
PS(pauseDebug, pauseCtx.debugEditor);
PS(curRoomNum, roomCtx.curRoom.num);

AC(id, id);
AC(room, room);
AC(flags, flags);
AC(params, params);
AC(worldPos, world.pos);
AC(health, colChkInfo.health);
AC(shapeRotY, shape.rot.y);
AC(next, next);
AC(update, update);

/* TWOSHIP_CONTROL: what Player_InBlockingCsMode (z_player_lib.c) reads */
PL(stateFlags1, stateFlags1);
PL(stateFlags3, stateFlags3);
PL(csAction, csAction);
PS(transitionTrigger, transitionTrigger);
PS(transitionMode, transitionMode);
PS(isOverrideInputOn, actorCtx.isOverrideInputOn);
P(flags1_blocking, PLAYER_STATE1_DEAD | PLAYER_STATE1_200 | PLAYER_STATE1_20000000 | PLAYER_STATE1_1);
P(flags3_hookshot, PLAYER_STATE3_FLYING_WITH_HOOKSHOT);
P(trans_trigger_start, TRANS_TRIGGER_START);
P(trans_mode_off, TRANS_MODE_OFF);

/* a scene's saved flags, a word each: the same five begin both kinds of entry (mm-reader.ts, FLAG_ENTRY) */
P(perm_own, offsetof(PermanentSceneFlags, unk_14));
P(perm_rooms, offsetof(PermanentSceneFlags, rooms));
P(perm_chest, offsetof(PermanentSceneFlags, chest));
P(cycle_chest, offsetof(CycleSceneFlags, chest));
P(cycle_switch0, offsetof(CycleSceneFlags, switch0));
P(cycle_switch1, offsetof(CycleSceneFlags, switch1));
P(cycle_clearedRoom, offsetof(CycleSceneFlags, clearedRoom));
P(cycle_collectible, offsetof(CycleSceneFlags, collectible));
P(count_cycleSceneFlags, sizeof(((SaveContext*)0)->cycleSceneFlags) / sizeof(CycleSceneFlags));
P(count_invItems, sizeof(((SaveContext*)0)->save.saveInfo.inventory.items));
P(count_weekEventReg, sizeof(((SaveContext*)0)->save.saveInfo.weekEventReg));
P(width_saveType, sizeof(((SaveContext*)0)->save.shipSaveInfo.saveType));
P(width_fileCompletedAt, sizeof(((SaveContext*)0)->save.shipSaveInfo.fileCompletedAt));

/* TWOSHIP_ENEMY_HEALTH: the actor's init function (cleared once it has run), its draw function, the
 * number that tells the Poe Sisters apart, and Meg's */
P(enemy_initAt, offsetof(Actor, init));
P(enemy_drawAt, offsetof(Actor, draw));
P(enemy_hintId, offsetof(Actor, hintId));
P(hint_poe_sister_meg, TATL_HINT_ID_POE_SISTER_MEG);
