/*
 * The fields Player_InBlockingCsMode reads, for Ship of Harkinian 9.1.2 on Linux x64
 * (plugin/ship-of-harkinian/offsets.ts), from SoH's own headers at tag 9.1.2 (0dc6989). The first
 * values reproduce the table already verified, as a check on the build setup. No code runs:
 *
 *   clang-18 --target=x86_64-linux-gnu -S -o - -DF3DEX_GBI_2 -DENABLE_OPENGL \
 *     -Isoh/include -Isoh/src -Ilibultraship/include -Isoh -Isoh/assets -I. \
 *     <this file> | grep -A1 '^probe_'
 */
#include "z64.h"
#include "z64player.h"

#define P(name, value) const int probe_##name = (value)
#define PS(name, field) P(play_##name, (int)offsetof(PlayState, field))
#define PL(name, field) P(player_##name, (int)offsetof(Player, field))

/* checks against offsets.ts: SaveContext 138240, csState, the npc list */
P(sizeof_SaveContext, sizeof(SaveContext));
PS(csState, csCtx.state);
PS(npcActorHead, actorCtx.actorLists[ACTORCAT_NPC].head);

PL(stateFlags1, stateFlags1);
PL(stateFlags3, stateFlags3);
PL(csAction, csAction);
P(sizeof_stateFlags3, sizeof(((Player*)0)->stateFlags3));
PS(transitionTrigger, transitionTrigger);
P(flags1_blocking, PLAYER_STATE1_DEAD | PLAYER_STATE1_IN_CUTSCENE | PLAYER_STATE1_LOADING);
P(flags3_hookshot, PLAYER_STATE3_FLYING_WITH_HOOKSHOT);
P(trans_trigger_start, TRANS_TRIGGER_START);
P(sizeof_PlayState, sizeof(PlayState));

/* 2026-12-09: the switch and room-clear words (saved and live) and double defense, for
 * SOH_EXTRAS_9_1_2; reproduced alongside: actorCtx.flags.chest 0x2350, .collect 0x235c,
 * SaveContext.sceneFlags 0xec, sizeof(SavedSceneFlags) 0x1c, bgsFlag 0x3e, dungeonItems 0xc0. */
PS(actorFlagsSwitch, actorCtx.flags.swch);
PS(actorFlagsClear, actorCtx.flags.clear);
P(sceneFlagsSwitch, (int)offsetof(SavedSceneFlags, swch));
P(sceneFlagsClear, (int)offsetof(SavedSceneFlags, clear));
/* 2026-12-23: the rooms entered, 0x14 */
P(sceneFlagsRooms, (int)offsetof(SavedSceneFlags, rooms));
P(save_isDoubleDefenseAcquired, (int)offsetof(SaveContext, isDoubleDefenseAcquired));
P(save_invDungeonItems, (int)offsetof(SaveContext, inventory.dungeonItems));
P(scene_ganons_tower, SCENE_GANONS_TOWER);
