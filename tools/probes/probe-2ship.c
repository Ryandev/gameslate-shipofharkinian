/*
 * The fields Player_InBlockingCsMode reads, for 2 Ship 2 Harkinian 4.0.2 on Linux x64
 * (plugin/2ship2harkinian/offsets.ts), from 2Ship's own headers at tag 4.0.2 (acfd617). The first
 * three values reproduce the table already verified, as a check on the build setup. No code runs:
 *
 *   clang-18 --target=x86_64-linux-gnu -S -o - -DF3DEX_GBI_2 -DNON_MATCHING -DNON_EQUIVALENT \
 *     -DENABLE_OPENGL -Imm/include -Imm/include/PR -Imm/src -Ilibultraship/include -Imm \
 *     -Imm/2s2h -Imm/assets <this file> | grep -A1 '^probe_'
 */
#include "z64play.h"
#include "z64save.h"
#include "z64player.h"

#define P(name, value) const int probe_##name = (value)
#define PS(name, field) P(play_##name, (int)offsetof(PlayState, field))
#define PL(name, field) P(player_##name, (int)offsetof(Player, field))

/* checks against offsets.ts: 47592, 0x2580, 0x2198 */
P(sizeof_SaveContext, sizeof(SaveContext));
PS(csState, csCtx.state);
PS(npcActorFirst, actorCtx.actorLists[ACTORCAT_NPC].first);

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
P(sizeof_Player, sizeof(Player));
P(sizeof_PlayState, sizeof(PlayState));

/* the door flags (plugin/zelda/tools/map/door-rules.ts reads them through the 2S2H reader):
 * 9216, 9232 (offsets.ts actorFlagsChest, as a check), 9236 */
PS(flagsSwitches, actorCtx.sceneFlags.switches);
PS(flagsChest, actorCtx.sceneFlags.chest);
PS(flagsClearedRoom, actorCtx.sceneFlags.clearedRoom);

/* every scene's saved flags (mm-reader.ts sceneFlagsEverywhere): 9244 and 45144, as offsets.ts has
 * them, then an entry's size and words: 20, 0, 4, 8, 16 */
PS(flagsCollect, actorCtx.sceneFlags.collectible);
P(cycleSceneFlags, (int)offsetof(SaveContext, cycleSceneFlags));
P(cycleSceneFlags_size, sizeof(CycleSceneFlags));
P(cycleSceneFlags_chest, (int)offsetof(CycleSceneFlags, chest));
P(cycleSceneFlags_switch0, (int)offsetof(CycleSceneFlags, switch0));
P(cycleSceneFlags_switch1, (int)offsetof(CycleSceneFlags, switch1));
P(cycleSceneFlags_collectible, (int)offsetof(CycleSceneFlags, collectible));

/* the rooms entered in a temple (PermanentSceneFlags), 24 of 28 bytes; a cycle entry's cleared rooms, 12 */
P(permSceneFlags_rooms, (int)offsetof(PermanentSceneFlags, rooms));
P(permSceneFlags_size, sizeof(PermanentSceneFlags));
P(cycleSceneFlags_clearedRoom, (int)offsetof(CycleSceneFlags, clearedRoom));

/* enemies' health (offsets.ts TWOSHIP_ENEMY_HEALTH_4_0_2): 203 (as offsets.ts has it), the
 * actor's init function, cleared once it has run, 352, and draw function, 376, then the Poe Sister's own number, 315, and
 * Meg's, 80 */
P(actor_health, (int)offsetof(Actor, colChkInfo.health));
P(actor_init, (int)offsetof(Actor, init));
P(actor_draw, (int)offsetof(Actor, draw));
P(actor_hintId, (int)offsetof(Actor, hintId));
P(hint_poe_sister_meg, TATL_HINT_ID_POE_SISTER_MEG);

/* the Great Bay fairy's gift (offsets.ts doubleDefense): 66 */
P(doubleDefense, (int)offsetof(SaveContext, save.saveInfo.playerData.doubleDefense));
