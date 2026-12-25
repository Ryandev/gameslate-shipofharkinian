---
gameId: 2ship2harkinian
title: "The Legend of Zelda: Majora's Mask"
builds:
  - id: 6d7eb1038a1eab8e024a0fa78c02b9ac4ccdff86
    label: 2 Ship 2 Harkinian 4.0.2 (Linux x64)
    verification: live_played
  - id: NZSE.0
    label: N64 US ROM in emulator
    verification: live_route
map:
  status: done
  assetSource: local_files
  geometry: 3d_mesh
  layers: multi_floor
  controls:
    panZoom: true
    rotate2d: true
    tilt3d: true
  player:
    position: true
    heading: true
    roomOrFloor: true
  actors:
    enemies: tokens
    npcs: tokens
    rivalsOrPlayers: none
  pins:
    exits: true
    collectiblesOrItems: true
    objectives: true
    pointsOfInterest: true
    autoHideCollected: true
    customNotes: true
    wayfinding: true
panels:
  vitals: [hearts, magic, clockMinutes, strayFairies, smallKeys]
  inventory:
    items: full
    equipment: true
    counters: true
    icons: extracted_hd
  missions:
    main: true
    side: true
    collectibles: true
  reference: [songs_utility, songs_story, temple_finds, cycle_persistence, transformation_forms, bank_and_smithy, backstory, story_so_far, people, how_to_play]
  timelines: true
  ai:
    stateFacts: true
    chips: true
    curatedHints: true
    wayfindNudges: true
---

# The Legend of Zelda: Majora's Mask

## Builds & Asset Extraction

- **Native PC (`6d7eb103…`)**: 2 Ship 2 Harkinian 4.0.2 (`2s2h.elf` on Linux x64), offsets verified via `tools/probes/probe-2ship.c`.
- **Enemies' health (the PC build)**: what is left is the actor's own `colChkInfo.health`; the full amount is 2Ship's own note of it (`ActorMaximumHealth`, kept for its health bars, taken straight after the enemy's Init), but for the Skulltula, whose health the game sets only once its object has loaded: 2Ship notes the default 8, so its 2 is given here. Every other listed enemy's health is set in its Init (read in the source, `enemy-health.test.ts`), or has its own number (a Gekko on its Snapper, a small Floormaster), or is one of the four remains beside Majora's Mask, which 2Ship itself notes at 5. The note is found through its `ObjectExtension` map: 2Ship exports a name for the note's id only, so both addresses were read on 2026-12-25 from the code of the official `2s2h.elf` (`TWOSHIP_ENEMY_HEALTH_4_0_2`, `offsets.ts`; the node layout is `../zelda/enemy-health.ts`'s).
- **N64 Emulator (`NZSE.0`)**: US ROM (`source-n64.ts`), offsets verified via `probe-mm-n64.c`.
- **Local Asset Extraction (`gameslate extract-assets 2ship2harkinian`)**: Reads the player's `.o2r` archive(s) and loaded HD texture packs (falling back to base `.o2r` textures) to build textured 2D floorplans, 3D `GS3D` scene meshes + atlases, 4K mask/item icons, and top-down enemy/NPC actor tokens.
- **Icons from the cartridge (MM-03, MM-04)**: without an `.o2r`, the item and mask icons, the title logo and the tab icons build from the US cartridge itself (`tools/cartridge-icons.ts`): its icon files are yar archives of Yaz0 blocks, placed by 2 Ship 2 Harkinian's layout XMLs (CC0) from the `2s2h-source` download. Maps still need the archive. The ROM folders are a `partial` source: a build from them adds the icons and drops nothing. **Needs a core with `partial` (sdk 0.4.2, core `bce7656`):** an older core ignores the field, and a build from the ROM folder would wipe the maps.

## Map

- **Geometry & Camera**: Textured multi-floor 2D floorplans and tiltable 3D scene meshes (`3d_mesh`), supporting pan/zoom, two-finger rotation, and two-finger pitch/tilt.
- **What a place's detailed map leaves out (MM-60 to MM-63)**: scenery off by itself, floors nobody can be on (a cutscene's shaft over the intro's Lost Woods), and level sheets of black; a floor the game draws nothing on takes the colour of the ground beside it, and Twinmold's lair has its sand, which is the boss's own object (`../zelda/tools/scenery.ts`, `scene-ground.ts`, `scene.ts`). By rules, not names, and only in a place drawn whole: a temple drawn floor by floor is as it was. `scenery-archive.test.ts` measures every such place on the player's archive. Rebuild the maps in the cog to get it.
- **Live Entities**: Link's live position, heading, and room/floor, plus enemies and NPCs rendered with extracted top-down actor iconography (`tokens`) and hostile/friendly status rings. Each token draws the model its actor's own code loads (zeldaret/mm's ActorProfile and SkelAnime_Init): where an object holds several skeletons the table names the actor's (`object_osn` lists the Deku Mask first, `object_jg` the Goron Elder's drum), and Kafei and Kamaro are posed with the animations of Link's their code plays; a person with a Ref picture is drawn as the picture, and every face has its actor's own eyes, open (`zelda/tools/data/actor-tables.ts`; gated tests in `zelda/tools/map/archive.test.ts` draw every token from the player's `mm.o2r`).
- **Enemies' health (MM-35, MM-36)**: an enemy the player hasn't touched has a full bar under its name, and one hurt what it has left; a boss has the same bar, not one along the top of the Map, and both Twinmolds have their own (`enemy-health.ts` says which enemies, and why the others not). Watched on 2026-12-25 on a development copy, warped from room to room with health taken off by the test rig: 27 kinds of enemy, and Odolwa, Goht, Gyorg, both Twinmolds and Majora's Mask, each full amount 2Ship's note. That run took the note for the truth, so it missed that an untouched Skulltula showed 2 of 8 (reported from play the same day; since fixed to a full 2 of 2, not yet seen in play). Not watched: a blow struck in play, Majora's Incarnation and Wrath, Igos du Ikana, and an Eeno or a Gekko changing form.
- **Routing**: each floor's walk graph (`navs/<layer>.json`, MM-05) routes room to room through the scene's doors (Door_Shutter, En_Door, the loading halls and holes, the staircases), one link each way a door can be crossed, and up and down floors where a door, hall, hole or staircase joins rooms on two of them (MM-07, `toLayer`; needs a core on sdk >= 0.4.9): Woodfall Temple's small-key door between rooms 1 and 3, the door between 5 and 6, both staircases (1 to 10 and 3 to 9, each way) and the five holes from room 10 down into the main room; the Ancient Castle of Ikana's front hall and the two holes in its roof, which are ways out that lead back into the castle (MM-70, `zelda/tools/map/own-exits.ts`). A hole is dropped through, and climbed back up only where the scene marks a wall there as a ladder or a vine (Ikana Canyon's rooms 0 and 3); a cracked floor over one waits for that to be broken (Stone Tower Temple's rooms 2 and 4; `zelda/tools/map/holes.ts`). A locked door names what opens it (MM-06): a small key or its switch flag once unlocked, the boss key, a switch, or the room cleared of enemies, read from the current scene's live `switches:<scene>` and `clears:<scene>` flag sets (`zelda/tools/map/door-rules.ts`, `nav.ts`). Rebuild the map in the cog to get it.
- **Rooms not entered (MM-30)**: below the spoiler level "Everything" a temple's map hides the rooms Link hasn't been in this cycle, read from the save's own record (`PermanentSceneFlags.rooms`), until he holds its Dungeon Map (`zelda/tools/map/fog.ts`). The Song of Time empties the record, as the game's own map shows. No other place has a record, so none has fog. In a running game the record took Woodfall Temple's room on entering it; the drawn fog is tested on built maps, not watched on a device.
- **Floor names (MM-69)**: a temple's floors are named by the floors the game's own map has their rooms on, read from the scene's map data as the map is built (`zelda/tools/map/floor-names.ts`): Woodfall Temple's are `2F`, `1F` and `1F lower`. Rebuild the map in the cog to get them.
- **Height shading (MM-33)**: the plain map ("Outline") shades each floor by its height next to Link, lighter above and darker below, on every map, dungeons with hidden rooms included: each floor and line names its room, so a room he hasn't been in leaves no shading (a floor two rooms both draw shows with either). Needs a core on sdk >= 0.33.0 and the maps rebuilt in the cog (`zelda/tools/map/heights.ts`). Checked on maps built from `mm.o2r` with a made-up save, not watched in a running game.
- **Pins in rooms not entered (MM-34)**: at "Only what I've found", a pin in a room Link hasn't been in is left out, and isn't in a group's count, until he enters the room or the pin is found: each pin names the room whose own actor list holds it (`roomPins`, `zelda/tools/map/room-pins.ts`), or both for one listed in two, and a way out the rooms that draw it and the two of the boss's door beside it (`roomsOfWayOut`, `exit-pins.ts`). At the other levels nothing changes. Rebuild the maps in the cog to get it.
- **Enemies and people in rooms not entered (MM-38)**: at "Only what I've found", a live enemy or person in a dungeon room Link hasn't been in is not on the Map, nor told to the chat, until he enters it: each names the cell of the room the game says it is in (`inRoomCells`, `zelda/live.ts`, by the same `cellId` as the pins). At the other levels nothing changes, and nothing needs rebuilding.
- **A pin on its room's floor (MM-39)**: in a dungeon, a way out is drawn on the floor that draws its room (`layersFor`, `zelda/tools/map/location.ts`), but for one the files give no room, the inverted Stone Tower Temple's to Twinmold, which goes by its height. Rebuild the maps in the cog to get it.
- **Beaten enemies (MM-29)**: an enemy's pin goes once its room is cleared, by the save's room-cleared flags, or once the enemy's own flag says it is beaten (an Eyegore, a Fighter Pirate, a Skulltula, a Big Poe or a Big Octo that has one, and Captain Keeta) (`mmEnemyGoneWhen`, `zelda/tools/map/enemy-gone.ts`), and comes back with the enemy after the Song of Time. The game marks a room cleared only where something waits for it (a barred door, a chest, a timer), so any other enemy keeps its pin once beaten, and is back when Link next comes in. Tested on hand-made memory, not watched in a running game.
- **Pins & Wayfinding**: Exits, Owl Statues, Stray Fairies, masks/heart pieces, custom map notes, automatic pin hiding by cycle day and collection bits (`owls`, `pinRules`), and multi-waypoint wayfinding HUD suggestions.
- **What ticks (MM-23 to MM-26)**: every chest, Stray Fairy, Gold Skulltula and freestanding Piece of Heart on a map goes once taken, wherever Link is: the reader takes every scene's flags from the save's `cycleSceneFlags`, with the current scene's live ones (`sceneFlagsEverywhere`, `mm-reader.ts`), as the `chests`, `collect` and `switches` sets. A season's scene reads the flags it shares (spring's Mountain Village those of winter's, `mmFlagScene`, `zelda/live.ts`). The Song of Time shuts chests and returns fairies and tokens, and their pins with them; a chest that held a Piece of Heart or a bottle stays ticked, by the flag the game keeps for it. Watched in 2 Ship 2 Harkinian 4.0.2 (2026-12-23, headless on a prepared save, with Link placed at each spot rather than walked there): the chest on South Clock Town's straw roof, the Piece of Heart on the Clock Tower's platform and a Stray Fairy's chest in Woodfall Temple each ticked as the game gave the item and stayed ticked from other scenes, and the heart's row on Items' checklist with it; every exit pin of South, North and West Clock Town led where it says; and Link swam over the drawn water of a grotto. Not watched: a Stray Fairy or Gold Skulltula caught loose, a season's shared flags, the Song of Time's reset (proved on hand-made memory).

## Vitals, Inventory, Missions & Reference

- **Vitals & Status Strip**: Live 3-day clock, Day/Night phase badge, and hours-until-Moonfall countdown bar (`ui.statusStrip`), alongside hearts, magic, bottles, wallet/quiver/bomb-bag tiers, Stray Fairies, and Small Keys.
- **Inventory**: 24-slot Pause Mask Grid, 4 transformation masks & Boss Remains, the items, equipment and what is carried for now as slots that open what each does and where it came from (MM-83), and capacity counters with extracted HD icons: the Wallet, Bomb Bag and Hearts cards draw Majora's Mask's own wallet, bag and heart container, and each temple's fairy count its stray fairy (MM-12); a quiver or bomb bag not yet found reads "None" (MM-16). A mask's slot opens labelled Where (place and days) and Needs (a mask, song or form) lines, then how to get it (sdk 0.5.16, MM-09). In a temple the Stray Fairies card opens its 15: the room, what holds each and what it takes, ticked, with Show on map (MM-65). The Small Keys card says the keys held and opens the keys found (MM-66); the Boss Key, Dungeon Map and Compass cards open their chests (MM-67, MM-84). Outside the temples the two key cards give way to the keys found over all four, which open the same lists (MM-80). The Bottles card opens the six, each ticked by whoever gave it (MM-68). The Hearts card opens what the 20 are made of: the three at the start, the four bosses' Heart Containers, each by its flag, and the 13 from Pieces of Heart (MM-81). The Wallet, Quiver and Bomb Bag cards open their sizes, ticked up to the one owned, with who gives or sells the next (MM-82).
- **Missions & Timeline**: Split **Main Quests** (Four Regions + Moon) and **Side Quests** (20 masks & notebook events), **Owl Statues** and **Pieces of Heart** (all 52, each with where and how, MM-27) checklists, and a live **Bombers' Notebook** schedule timeline (`ui.timelines`) marking events `now`, `soon`, `missed`, `later`, or `done` against the current 3-day clock (MM-51), an entry given once its person is in the save's own notebook, with no mask or song named before it is held (MM-54, `notebook.ts`), and on now only with what it takes in hand (MM-55); each entry gives its time, then its place, needs and reward on labelled Where, Needs and Reward lines, then how to get it, and its title names the event, not the reward (sdk 0.5.17, MM-10, MM-13). Its header counts the masks as Items' grid does, all 24 with the forms (MM-11). An Owl Statues row is named by its place (MM-14).
- **Walkthrough (MM-40 to MM-45)**: Missions opens on the story in 11 chapters (`walkthrough.ts`): the first three days in full, the mask salesman, the way to each region and its temple, and the last night. It is drawn in place of the Main Quests list, whose stages still head Ref's The Story So Far. Each step's `done` says in the code whether it rests on something the Song of Time keeps, or on something it wipes (`thisCycle`), which then comes back until what follows it is won. Tested on hand-made saves at every stage, and at each again right after the Song of Time (`walkthrough.test.ts`, `fixtures/cycle.ts`); untested in play, and one way in is read from the scene data alone: the castle's front gate, opened with its floor switch and the Mirror Shield (`elegy`).
- **The manual (MM-20, trial)**: Ref ends like the game's manual: Backstory, The Story So Far (one entry per Main Quest, told once every quest before it is done), Characters (the story's 11, and the Bombers' Notebook's 20, each named once the game writes them in the notebook: `met_<id>`, weekEventReg 66-68, set only while Link holds it), How to Play (buttons, moves, the three days). Every item opens what it does and where it is from its slot. Our own words (`data/manual-text.ts`), wired in `manual.ts`. Characters have pictures (MM-21): 27 of the 31, drawn from each person's own model in `mm.o2r` (`zelda/tools/data/portraits.ts`); none for Tatl and Tael (lights, no model), Koume and Kotake (one model faces away, the other draws garbled) or Kafei (his object holds no animation). "Pamela and her father" shows him as a man: his first skeleton, the Gibdo, would tell what the text keeps back. The whole weekEventReg is read since (it was 32 of 100 bytes, so Snowhead's and Great Bay's cleared flags read 0).
- **Reference & AI**: Utility & Temple Ocarina melodies, Song of Time persistence table, transformation abilities (each form with its mask's picture, MM-15), the bank's rewards one tier a line by rupees deposited (MM-08), the Gilded Sword on Where and Needs lines (MM-15), curated 3-tier hints, and multi-wayfind nudge buttons.

## Limitations

- **Not tracked:** on the title screen and the file select the inventory, the equipped item, the counters (hearts, rupees, upgrades), the objectives and the flags read "Not tracked": the save context there isn't the player's file (`readsPlayersSave`, `zelda/live.ts`). There the day and night, and the variant, aren't given either (`cycleFields`, `decode.ts`), so the Bombers' Notebook is left out and the AI isn't told a day (`timelines`, `describeState`, `pack.ts`).
- **Not tracked:** once the moon crashes (the save's day 4) and in the credits (day 9) the day and night aren't given: neither is a day of the cycle (`cycleDay`, `decode.ts`).
- **Not tracked:** with a launch wrapper from before 0.8.18 the chests, fairies, tokens and Pieces of Heart of other scenes read not tracked until the game is relaunched, and a map built before 0.8.18 keeps its old pins until it is rebuilt from the cog.
- **Not tracked:** with a launch wrapper from before this release the rooms entered and cleared aren't sent, so every room is drawn and every enemy keeps its pin until the game is relaunched; on the N64 cartridge the rooms entered aren't read (no verified offset), so every room is drawn.
- **Not tracked:** a door's switch and room-cleared flags are streamed for the scene Link is in only (`switches:<scene>`, `clears:<scene>`, `flagSetsFor`, `decode.ts`): on another scene's map a locked door reads not tracked, so a route through it names its key. A small key and the boss key count those of the dungeon Link is in, so on another dungeon's map a route can pass a door Link couldn't open there.
- **Not tracked:** the last fight, here and in the walkthrough: the save keeps nothing of it. "Summon the Four Giants" ticks while Link is on the moon, and for good once Link has entered the Deku, Goron or Zora trial there (MM-53): for someone who went up, entered none of the three and has left again, it is open once more.
- **Not tracked:** an egg step ticks once its eggs are bottled, so one poured out anywhere but the lab still counts. With a launch wrapper too old to send every scene's flags, the two egg steps and turning Stone Tower read not tracked.
- **Not shown:** a temple's map is flat below the spoiler level "Everything": the 3D view can't leave a room out (the core's MAP-19), so tilting shows the outline. Its other floors aren't ghosted behind the one shown.
- **Not shown:** an enemy or person the game puts in no room (its room is -1) names none, so it is drawn wherever it is, as is one the player has hurt (the core's MAP-151).
- **Not shown:** no health for Shabom, the Death Armos, the Mini Baba, the Beamos, the Flying Pot, the Blade Trap, the Snapper a Gekko rides, Nejiron, Boe, the Real Bombchu, the Big Octo, the Dexihand, the Gerudo Pirates and their Leader, the Deku Guard, and a large Eeno, which only splits (the game counts no hits for them), nor for Meg, the fourth Poe Sister (a bar would tell her from her copies). On the N64 cartridge no enemy has one: it keeps no note of the full amount.
- **Not shown:** the inverted Stone Tower Temple's way to Twinmold shows before its room is entered: it is a drop no room draws, by no door, so the game's files don't say whose it is.
- **Not shown:** the textured map ("Drawn"), which a place opens on once it is built, has no height shading: switch to "Outline" for it.
- **Not shown:** which room a few floors belong to can't be told: 41 triangles of Snowhead Temple's collision and 2 of Stone Tower Temple's (all within 15 units of a room), and 8 of the inverted Stone Tower Temple's, are drawn by no room and lie outside every room, so they go with the nearest one (`fileUnder`, `../zelda/tools/map/floors.ts`).
- **Not shown:** the Stray Fairies count of the temple Link is in shows only there (MM-57), and not Clock Town's one fairy, which is a pin and a quest.
- **Not shown:** a chest's pin names its contents only for the items in `MM_CHEST_GI_LABELS` (`../zelda/tools/data/actor-labels.ts`); others read "Chest".
- **Not shown:** pins come from each room's main setup only; its alternate setups aren't read (`PLAYED_SETUPS`, `../zelda/tools/map/scene-data.ts`).
- **Not shown:** an actor within 22 px of the floorplan's edge gets no pin (`PIN_MARGIN`, `../zelda/tools/map/room-pins.ts`).
- **Not shown:** other players aren't on the map (front matter: `rivalsOrPlayers: none`).
- **Not shown:** a door to a room with no floor of its own has no link, on its floor or between floors: a room with no floor out of the water isn't an area (Stone Tower Temple's room 6, the inverted temple's rooms 5 to 7, one room of Pirates' Fortress and one of the Clock Tower's inside). Between floors that leaves out one way, Pirates' Fortress's rooms 12 and 14. Scene exits have no link either, but for one back into the same place: the scene beyond is another location's map. Such a leg is drawn straight (`sceneNavs`, `zelda/tools/map/nav.ts`).
- **Not shown:** which ways up a route leaves out: up a hole with nothing to climb (Woodfall Temple's five from room 10 to 1, Stone Tower Temple's from 2 to 4, the two in the Ancient Castle of Ikana's roof), where it takes the stairs instead, and every ladder (the wooden one in Woodfall Temple's main room), vine, Deku Flower, hookshot target and lift inside one room. A climb back up a hole is a `walk` link, as the sdk has no kind for a climb. Stairs inside one room don't change the area: a room is one area on one floor.
- **Not shown:** doors come from each scene's main setup only; its alternate setups aren't read (Ikana Canyon's differ).
- **Not shown:** at the spoiler levels "Only what I've found" and "What's left, not what it is", the Clock Tower's last quest waits for a Boss Remains (a Giant freed), and Quest's "What the Song of Time keeps" for the song; a temple's quest says "beat its boss", never the boss (`GIANTS_MET`, `catalogue.ts`). Map pins carry no `area`, so a pin on a map Link hasn't visited (the moon's) is held back only by its own name (`zelda/tools/map/room-pins.ts` doesn't write one yet).
- **Not shown:** one count toward a whole on Items opens no checklist of what's left (design rule 12): the Spider House's Gold Skulltulas (of 30). Each token is a pin on its map (`plugin/live.test.ts` names it; the list only shrinks).
- **Not shown:** Items' option "Key & token counters" does nothing here: the keys, fairies and tokens are cards, which open their lists, and "Status & capacity subscreen" shows or hides them with the rest.
- **Not shown:** the Bombers' Notebook leaves out the people Link hasn't met at every spoiler level, "Everything" too: a pack isn't told the level. Items' masks tell where each is.
- **Not shown:** the Deku Scrub’s spin isn’t drawn on the pad, only listed: the pad has no word for a move that belongs to one form.
- **Not shown:** the ground Link fights Twinmold on as a giant isn't painted on the detailed map: it lies high above the lair's sand, which shows (MM-63).
- **Can be wrong:** a floor the game draws nothing on is in the colour there is most of beside it, not one the game gave it (MM-62): a doorway in some Clock Town shops, and the dark first room of the way to Clock Town, are plain blocks.
- **Can be wrong:** one Map token stands for every kind sharing a name: a Boe is the black one, a Chuchu the green one, a Tektite the blue one, a Beaver Bro the older one, a Composer Bro. is Sharp and a Great Fairy the Fairy of Magic. Those the game tells apart by colour show one: the yellow frog, the first carpenter, the first Juggler, the orange Fighter Pirate and the tan Iron Knuckle, darker than in the game without its armour's shine. A Poe's flickering lantern shows its middle, and some mixes of colours aren't followed and show the plain texture (an Eyegore's eye, Kotake's head). A Moon Child wears Odolwa's mask and a Hiploop its own, though others wear another or none. Mad Jelly & Gekko shows the Gekko without the jelly. A Real Bombchu lacks the bomb on its tail. '??? (Hand)' has no picture, as the core makes no name of it. The Trading Post's shopkeeper by day has none on purpose: it would give away who he is. Tingle's is drawn standing beside his balloon, as floating the token frames the balloon alone. On a core before sdk 0.27 the Chest Shop Girl's pin shows a chest (`actorLabelToSlug`).
- **Can be wrong:** an Iron Knuckle's bar goes back up to half as its armour breaks, and a Wizzrobe's to full for its second fight, and Igos du Ikana's and his knights' as they get back up, as the game refills them. A hurt Freezard melted by fire, or a Snapper killed at one blow, keeps its bar until it has gone.
- **Can be wrong:** the floors of a place the game's map numbers none of (the Ancient Castle of Ikana, Pirates' Fortress, the Deku Shrine, the moon's Link trial) are named by height alone: `B1/1F` and `2F+`.
- **Can be wrong:** a route is straight within a room (no in-room navmesh: the maintainer, 2026-12-12), so it can cut across a wall, a ledge or water inside one room; a room is one area at its floor's median height.
- **Can be wrong:** doors that keep hours (the day, night and schedule doors of Clock Town's buildings, 14 between rooms) and the Secret Shrine's four doors that open from the back only with enough heart containers are routed as always open (`unmodelled`, `door-rules.ts`).
- **Not supported:** randomizer files (the maintainer, 2026-12-12). Their variant reads as `unsupported`, which the catalogue doesn't declare, so the curated hints are withheld and an objective decided by an item reads not tracked, a chest pin goes by its own flag alone (MM-50), and Missions says the walkthrough stays hidden (MM-56) (`cycleFields`, `decode.ts`; `chestItemRules`, `zelda/chests.ts`).
- **Not supported:** builds other than 2S2H 4.0.2 on Linux x64 and the N64 US ROM (`NZSE.0`): Japanese/PAL N64 revisions and Windows 2S2H builds are not yet probed.

## Verification

- Verified live on ChimeraOS (`2s2h.elf` 4.0.2, Clock Town & Woodfall Temple) and via `verify/mm-n64-lost-woods.json`.
