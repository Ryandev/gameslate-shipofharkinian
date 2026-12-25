---
gameId: ship-of-harkinian
title: "The Legend of Zelda: Ocarina of Time"
builds:
  - id: 0cd3fd52dd8834afa2fee593e555cb3ea893fab2
    label: Ship of Harkinian 9.1.2 (Linux x64)
    verification: live_played
  - id: 1bef0c52c153f99b32de4776051d3c9a59beb19b
    label: Ship of Harkinian 9.3.3 (Linux x64)
    verification: live_route
  - id: CZLE.2
    label: N64 US 1.2 ROM in emulator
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
  vitals: [hearts, magic, rupees, smallKeys, skulltulas, bottlesOwned]
  inventory:
    items: full
    equipment: true
    counters: true
    icons: extracted_hd
  missions:
    main: true
    side: true
    collectibles: true
  reference: [medallions, stones, songs, warp_songs, quest_items, secrets, age_items, time_travel, backstory, story_so_far, people, how_to_play]
  timelines: false
  ai:
    stateFacts: true
    chips: true
    curatedHints: true
    wayfindNudges: true
---

# The Legend of Zelda: Ocarina of Time

## Builds & Asset Extraction

- **Native PC (`0cd3fd52…` and `1bef0c52…`)**: Ship of Harkinian 9.1.2 and 9.3.3 (`soh.elf` on Linux x64), each with its own table (`SOH_BUILDS`, `offsets.ts`), picked by the running program's build id; any other build is refused (OOT-29). The offsets are `tools/probes/probe-soh.c`'s, compiled against each tag's headers (9.1.2 `0dc6989`, 9.3.3 `f78e25d`), whole output in `fixtures/probe-soh-<version>.txt`. Of the fields read, only the quest id moved between them. 9.3.3's id is from the official `SoH-Dewey-Delta.appimage`, its sha256 checked against the one GitHub publishes (2026-12-23).
- **Enemies' health (both PC builds)**: what is left is the actor's own `colChkInfo.health`; the full amount is SoH's own note of it (`ActorMaximumHealth`, kept for its health bars, taken straight after the enemy's Init; each listed enemy's health is set there, read in the source at both versions, `enemy-health.test.ts`), or the enemy's own number where there is no note or it changes form. The note is found through its `ObjectExtension` map. SoH exports a name for the note's id only, not for where the map is, so both addresses were read on 2026-12-25 from the code of each official `soh.elf` (`SOH_ENEMY_HEALTH_*`, `offsets.ts`), with the map's node layout (`zelda/enemy-health.ts`); the actors' own fields are the probe's.
- **N64 Emulator (`CZLE.2`)**: US 1.2 ROM (`source-n64.ts`), offsets verified via `probe-oot-n64.c`.
- **Local Asset Extraction (`gameslate extract-assets ship-of-harkinian`)**: Reads the player's `.o2r` archive(s) and optional HD texture packs (preferring loaded HD packs and falling back to original `.o2r` textures) to generate textured 2D floorplans, `GS3D` 3D scene meshes + texture atlases, 4K item icons, top-down actor tokens, and (from the `soh-source` download, SoH's source at 9.1.2 for every version: `SOH_SHA`, `tools/build.ts`, says why) `notes/check-notes.json` logic notes. Without an `.o2r`, the item icons, logo and tab icons build from the US 1.2 cartridge itself (OOT-06, `tools/cartridge-icons.ts`), placed by SoH's own layout XMLs from the same download; maps still need the archive. The ROM folders are a `partial` source: a build from them adds the icons and drops nothing. **Needs a core with `partial` (sdk 0.4.2, core `bce7656`):** an older core ignores the field, and a build from the ROM folder would wipe the maps. The committed registry (`plugin/registry/games/ship-of-harkinian/`) holds location names and objectives but no maps: the map appears once extraction has run.

## Map

- **Geometry & Camera**: Textured top-down floorplans and full 3D scene meshes (`3d_mesh`) with multi-floor layer switching (`multi_floor`), pan/zoom, two-finger 2D rotation, and two-finger vertical tilt to inspect 3D room geometry.
- **Painted rooms (OOT-43)**: the 19 places the game shows as a painted picture (Link's House, the houses and most shops, the Market and its two side streets, the Temple of Time's courtyard) are kept as plain shapes in marker colours. Their detailed map lays the picture back over those shapes, and the collision's tables and beds, through the fixed camera it was painted from (`zelda/tools/backdrop.ts`, `room-paint.ts`; the JPEG is decoded by `jpeg.ts`, written from the standard). Rebuild the maps in the cog to get it.
- **What a place's detailed map leaves out (OOT-44 to OOT-46)**: scenery off by itself, floors nobody can be on, and level sheets of black; a floor the game draws nothing on takes the colour of the ground beside it (`zelda/tools/scenery.ts`, `scene-ground.ts`). By rules, not names, and only in a place drawn whole: a dungeon drawn floor by floor is as it was. `scenery-archive.test.ts` measures every such place on the player's archive. Rebuild the maps in the cog to get it.
- **Live Entities**: Link's position, heading, and room/floor, plus live enemies and NPCs rendered as top-down actor tokens (`actors/<id>.webp`) outlined in red (hostile) or green (friendly/NPC). Each token draws the model its actor's own code loads (OOT-24; zeldaret/oot's ActorProfile and SkelAnime_Init): where an object holds several skeletons, or no skeleton and several display lists, the table names the actor's, and a person with a Ref picture is drawn as the picture. Every name the Map gives an enemy or a person has a token, the bosses' too (a "?" pin has none), and every face has its actor's own eyes, open (`zelda/tools/data/actor-tables.ts`; gated tests in `zelda/tools/map/archive.test.ts` draw every token from the player's `oot.o2r`).
- **Enemies' health (OOT-37, OOT-38)**: a hurt enemy has a bar under its pin, and a hurt boss one along the top of the Map (`enemy-health.ts` says which enemies, and why the others not). Watched on 2026-12-25 on a development copy of each version, warped from room to room with health taken off by the test rig: 35 kinds of enemy, and Queen Gohma, King Dodongo, Phantom Ganon, Volvagia, Morpha, Bongo Bongo and Ganondorf, each full amount the one the game started them at and no boss bar in an opening scene. Not watched: a blow struck in play, Twinrova joined up, and Ganon.
- **Routing**: each floor's walk graph (`navs/<layer>.json`, OOT-10) routes room to room through the scene's doors (Door_Shutter, En_Door, the loading halls and holes), one link each way a door can be crossed, and up and down floors where a door, hall or hole joins rooms on two of them (OOT-11, `toLayer`; needs a core on sdk >= 0.4.9), in every multi-floor dungeon (in the Deku Tree only down, by the drop from the lobby into the basement); a hole is dropped through, never climbed. A locked door names what opens it: a small key or its switch flag once unlocked, the boss key, a switch, or the room cleared of enemies, read from the `switches` and `clears` flag sets (`zelda/tools/map/door-rules.ts`, `nav.ts`). Rebuild the map in the cog to get it.
- **Rooms not entered (OOT-28)**: below the spoiler level "Everything" a dungeon's map hides the rooms Link hasn't been in, read from the save's own record (`SavedSceneFlags.rooms`), until he holds its Dungeon Map (`zelda/tools/map/fog.ts`). The game keeps rooms for the Deku Tree to the Ice Cavern only, so the Gerudo Training Ground, the Thieves' Hideout, Ganon's Castle and the overworld have no fog. In a running game the record took the Deku Tree's first room on entering it; the drawn fog is tested on built maps, not watched on a device.
- **Height shading (OOT-35)**: the plain map ("Outline") shades each floor by its height next to Link, lighter above and darker below, on every map, dungeons with hidden rooms included: each floor and line names its room, so a room he hasn't been in leaves no shading (a floor two rooms both draw shows with either). Needs a core on sdk >= 0.33.0 and the maps rebuilt in the cog (`zelda/tools/map/heights.ts`). Checked on maps built from `oot.o2r` with a made-up save, not watched in a running game.
- **Pins in rooms not entered (OOT-36)**: at "Only what I've found", a pin in a room Link hasn't been in is left out, and isn't in a group's count, until he enters the room or the pin is found: each pin names the room whose own actor list holds it (`roomPins`, `zelda/tools/map/room-pins.ts`), or both for one listed in two, and a way out the rooms that draw it and the two of the boss's door beside it (`roomsOfWayOut`, `exit-pins.ts`). At the other levels nothing changes. Rebuild the maps in the cog to get it.
- **Enemies and people in rooms not entered (OOT-41)**: at "Only what I've found", a live enemy or person in a dungeon room Link hasn't been in is not on the Map, nor told to the chat, until he enters it: each names the cell of the room the game says it is in (`inRoomCells`, `zelda/live.ts`, by the same `cellId` as the pins). At the other levels nothing changes, and nothing needs rebuilding.
- **A pin on its room's floor (OOT-42)**: in a dungeon, a way out and a Piece of Heart lying in the open are drawn on the floor that draws its room (`layersFor`, `zelda/tools/map/location.ts`), and two enemies one above the other each have a pin. Rebuild the maps in the cog to get it.
- **Pins & Wayfinding**: Chests (Piece of Heart, Small Key, Boss Key, Dungeon Map and Compass chests among them), Gold Skulltulas (the night and adult ones too, from the rooms' other setups), enemies and NPCs where they spawn, custom player map notes, automatic hiding/ticking of collected chests & Skulltulas (`gs` and `chests` flag sets), and multi-suggestion wayfinding HUD trails. Watched in Ship of Harkinian 9.1.2 (2026-12-23, headless on a prepared save, with Link placed at each spot rather than walked there): the Kokiri Sword's chest and a Piece of Heart at Zora's River each ticked as the game gave the item and stayed ticked from other places; every exit pin of Kakariko Village, eight of Kokiri Forest's nine (all but the Kokiri Shop's), three of Zora's River's four and the first six of the Market's eleven led where they say; and Link swam over the drawn water of a grotto (OOT-26, OOT-27). Not watched: the Kokiri Shop's and the Market's other five (a scene was playing, and the game lets no one out of a door during one), Zora's River's second way to Hyrule Field, and every other place's exits.

## Vitals, Inventory, Missions & Reference

- **Vitals**: Hearts, magic meter, wallet/rupees, small keys, Gold Skulltula count, and bottles owned; Child vs Adult age and Vanilla / Master Quest variants.
- **Inventory**: Complete 1:1 C-item, spell, equipment, upgrade, mask, and trade-item catalogue with Items and Equipment slot grids laid out like the game's subscreen (an upgrade chain, such as bracelet to gauntlets or Fairy Ocarina to Ocarina of Time, takes one slot showing the stage held), and extracted HD icons. A quiver, bomb bag or seed bag not yet found reads "None" (OOT-14). The quest screen's things are on Quest.
- **Missions & Collectibles**: Split **Main Quests** (Spiritual Stones, Master Sword, Medallions, Ganon's Castle) and **Side Quests** (Biggoron Sword, Happy Mask Shop, Epona, Gerudo's Fortress & Ice Arrows, Fire Arrows, Silver & Golden Scale, Sun's Song, Song of Storms), plus checklists for Gold Skulltulas, Pieces of Heart, and Chests, each with the game's picture (the Chests the minimap's 8x8 chest mark, the one chest picture the game draws, OOT-16).
- **Walkthrough** (top of Missions, sdk 0.4.1): thirteen chapters from Kokiri Forest to Ganon's Castle, in our own words. Each step is ticked off from the save where the decoder reads it (items, songs, `showed_mido`, `deku_tree_clear`, `dodongo_opened`, `king_zora_moved` and the other named flags; in Ganon's Castle each trial's barrier, `forest_trial_clear` to `light_trial_clear` and `ganons_tower_barrier_dispelled`, from `eventChkInf` as SoH's z64save.h names them); steps with nothing to read stay untracked and the next-step card passes over them. The card looks in the first chapter whose final tracked step isn't done, so a burnt shield or an upgraded item doesn't send an adult back to the forest, and a temple skipped for a later one is still offered. Key-item steps link their chest's pin (`chest_<flag>`, the flag from SoH's location table).
- **Item guide** (sdk 0.4.1, `itemGuide`): tapping an Items or Equipment slot shows what the item does, where to find it, what it needs, and Show on map for chest items. A Bottles card opens a checklist of the four bottles, each named by its giver with how to earn it on its Where line and the age on its Needs line (OOT-15). Bombs and the Fairy Bow give their bigger bags and quivers in a note after Where (OOT-17).
- **Quest** (Ref, slot sections): the quest screen's Sage Medallions, Spiritual Stones, songs (two rows, a song blank until learned) and Quest Items (Stone of Agony, Gerudo's card) as icon slots; a tap opens where it comes from and what it's for, and a song's notes.
- **Reference guide** (sdk 0.4.1): Secrets (Great Fairies, each ticked from the save, OOT-55, Gold Skulltulas, Pieces of Heart, Biggoron's Sword, the Scarecrow's Song, the river frogs); the three spells and Biggoron's Sword drawn with their items' pictures, OOT-18; the Great Fairy of Power's gifts on her Reward line and the bosses' Heart Containers in a note, OOT-17). Gold Skulltulas and Pieces of Heart have no picture there: a Ref entry draws only an item's, and neither is an item. Details open on tap, as labelled Where, Needs and Reward lines (sdk 0.5.16, OOT-13): the Gold Skulltulas' House of Skulltula rewards one tier a line, token count first, from the same table as the Missions tab's (`SKULLTULA_REWARDS`, OOT-12); an item's slot and a Quest slot open the same lines.
- **The manual (OOT-22, trial)**: Ref ends like the game's manual: Backstory, The Story So Far (one entry per walkthrough chapter, told once every chapter before it is behind the player, so a temple done out of order leaves the later entries a "?"), Characters (17, each named once the chapter they first appear in is reached, Malon by the game's own record of meeting her, `met_malon`), How to Play (buttons, moves, the ocarina). Our own words (`catalogue/manual-text.ts`), wired in `catalogue/manual.ts` and `zelda/manual.ts`. Characters have pictures (OOT-23): 15 of the 17, each drawn from the person's own model in the player's `oot.o2r` as a map token is (`zelda/tools/data/portraits.ts` names the object, and the skeleton, animation and face textures where the first guess is wrong); none for Navi (a light, no model) or the Great Deku Tree (part of its scene).
- **Reference & AI**: Ocarina melodies, Warp Songs, Child/Adult item compatibility, Time Travel notes, trade-sequence situational chips, and curated 3-tier hints with wayfind action buttons.

## Limitations

- **Not tracked:** on the title screen and the file select the inventory, the equipped item, the counters (hearts, rupees, upgrades), the objectives and the flags read "Not tracked", and the quest (vanilla or Master Quest) isn't given: the save context there isn't the player's file (`readsPlayersSave`, `zelda/live.ts`; `questFields`, `decode.ts`).
- **Not tracked:** 3 of the 36 Pieces of Heart in the checklist: the child fishing prize, the 1,000-point horseback archery prize and the Lost Dog (OOT-51). SoH's check list ties them to no flag the pack reads (`heartTrack`, `tools/build.ts`).
- **Not tracked:** a locked door's small key and boss key count those of the dungeon Link is in, so on another dungeon's map a route can pass a door Link couldn't open there.
- **Not tracked:** a door's switch flag counts only while the save keeps it (0x00-0x1F, the `switches` set): on a flag from 0x20 up, 30 barred doors and halls are routed as open, and the Treasure Chest Game's 6 locked doors as needing a small key alone, whose keys there aren't counted, so a route there names a key. On the N64 cartridge the `switches` and `clears` sets aren't read at all (the build has no verified offsets for them), so a locked door reads not tracked and a route through it names its key, and a door barred until a room is cleared names it (`SOH_EXTRAS_9_1_2`, `offsets.ts`).
- **Not tracked:** with a launch wrapper from before this release, and on the N64 cartridge (no verified offset), the rooms entered aren't read, so every room is drawn.
- **Not shown:** a dungeon's map with fog is flat below the spoiler level "Everything": the 3D view can't leave a room out (the core's MAP-19), so tilting shows the outline. Its other floors aren't ghosted behind the one shown.
- **Not shown:** no health for Barinade, Shabom, the Baby Dodongo, the withered Deku Baba, the Tailpasaran, Anubis, the Blade Trap, the Muscle Block and the Flying Pot (the game keeps no count that means anything), nor for Meg, the fourth Poe Sister (a bar would tell her from her copies). Twinrova has a bar only once the two witches join. On the N64 cartridge no enemy has one: it keeps no note of the full amount.
- **Not shown:** an enemy or person the game puts in no room (its room is -1) names none, so it is drawn wherever it is, as is one the player has hurt (the core's MAP-151).
- **Not shown:** the textured map ("Drawn"), which a place opens on once it is built, has no height shading: switch to "Outline" for it.
- **Not shown:** which room a few floors belong to can't be told: 10 triangles of the Water Temple's collision and 1 of the Spirit Temple's are drawn by no room and lie outside every room, so they go with the nearest one (`fileUnder`, `zelda/tools/map/floors.ts`).
- **Not shown:** until the player builds the assets, there is no map (the registry has none), and the Gold Skulltula, Piece of Heart and Chest checklists are empty: they come from `notes/check-notes.json`, built on the player's PC from SoH's source.
- **Not shown:** a Piece of Heart someone gives, or that appears once something is done, has no map pin; the checklist lists it. Those in chests and those lying in the open are pinned (`ootHeartPieces`, `zelda/tools/map/oot-pins.ts`).
- **Not shown:** in a painted room (OOT-43), what its picture never shows: a shop's picture looks at the counter, so the rest of its floor repeats the bit in view, and the gravekeeper's floor, out of view, is one plain colour.
- **Not shown:** the Market is drawn as the child's day has it, so once it lies in ruins only its three ways out keep a pin (`RUINED_MARKET_EXITS`, `zelda/tools/map/oot-pins.ts`), but its drawing and its people's pins are still the child's.
- **Not shown:** 28 of the 265 chests and Gold Skulltulas in the check notes have no map pin, because the game spawns them at run time rather than placing them in a room's actor list (in any of its child, night or adult setups): the Gold Skulltulas from bean patches (9), trees (5), crates and rocks (4: Death Mountain Crater, the Lakeside Laboratory, the Market guard house, Goron City's boulder maze), the Hidden Grottos' chests (9 notes) and the Treasure Chest Game's chests. The Forest Temple's Boss Key Chest, which its twisting corridor makes, is pinned at that corridor, and the small keys that lie loose or that somebody drops where they lie or stand (`ootKeyPins`, `zelda/tools/map/oot-spawn-pins.ts`). The checklists still list and track them (`roomPins`, `zelda/tools/map/room-pins.ts`).
- **Not shown:** a chest's pin names its contents only for the items in `OOT_CHEST_GI_LABELS` (`zelda/tools/data/actor-labels.ts`); others (rupees, hearts, ammo) read "Chest", with the check notes' title on the card.
- **Not shown:** an actor within 22 px of the floorplan's edge gets no pin (`PIN_MARGIN`, `zelda/tools/map/room-pins.ts`).
- **Not shown:** when two chest or Gold Skulltula actors on one map share a flag (one chest placed in two rooms; a chest or token of a night or adult setup takes no second pin for a flag already pinned), the second pin's card has no check-notes title or "Needs:" line: notes are keyed by `chest_<flag>` / `gs_<byte>_<mask>`, and the second pin's id gets its actor's suffix to stay unique (`trackedPin`, `zelda/tools/map/room-pins.ts`). It is still tracked by the same flag.
- **Not shown:** other players aren't on the map, and there are no timelines (front matter: `rivalsOrPlayers: none`, `timelines: false`).
- **Not shown:** a door to a room with no floor of its own has no link, on its floor or between floors: a room with no floor out of the water isn't an area (the Water Temple's rooms 1, 2 and 18). Scene exits have no link (the scene beyond is another location's map); such a leg is drawn straight (`sceneNavs`, `zelda/tools/map/nav.ts`).
- **Not shown:** a route never climbs up through a hole in the floor (the Forest, Spirit and Shadow Temples' between floors; the Bottom of the Well's and others within one): a ladder, a vine or a climb that would take Link up isn't in the scene data, so a hole is a drop only. Stairs inside one room don't change the area: a room is one area on one floor. No door between two rooms is child- or adult-only in the scenes' data (the child night, adult day and adult night setups differ only in doors within one room or out of the scene), so no route asks for an age.
- **Not shown:** at the spoiler levels "Only what I've found" and "What's left, not what it is", a boss's step, and the stone or medallion whose row names it, wait for the dungeon's item (the Slingshot for Queen Gohma, the Hover Boots for Bongo Bongo): the reader takes no "boss met" flag, so a player who reaches the boss another way sees a "?" until then (`QUEST_ITEM_REVEALS`, `catalogue/reveals.ts`). The escape and the last fight are named only while Link is in the collapsing castle or its arena: nothing in the save marks Ganondorf beaten (`AT_THE_COLLAPSE`).
- **Not shown:** map pins carry no `area`, so at those levels a pin on a map Link hasn't visited is held back only by its own name, not by the place (the registry is built on the player's PC; `zelda/tools/map/room-pins.ts` doesn't write one yet).
- **Not shown:** Hearts (on Items, of 20) opens no checklist of what's left (design rule 12): the Piece of Heart checklist lists the pieces, not the eight Heart Containers the bosses leave, so neither list is the whole 20 (`plugin/live.test.ts` names the counter; it only shrinks).
- **Not shown:** a new install of Ship of Harkinian's AppImage from 9.3 on keeps its files in `~/.local/share/soh`, a folder GameSlate lets no plugin read, so the cog can't build maps and icons from there. Until it can, copy `oot.o2r` (and a `mods` folder) from there to `~/Games/ShipOfHarkinan`. An install that already kept them beside the game is unchanged.
- **Not shown:** How to Play’s backflip, side-hop and dive aren’t drawn on the pad: no source in this repo’s record says which button does each.
- **Not shown:** on a Master Quest file, the twelve dungeons' chests, Gold Skulltulas, enemies and people: Master Quest puts its own elsewhere, and the notes take only SoH's vanilla checks (OOT-54; `MASTER_QUEST_PIN_RULES`, `catalogue/master-quest.ts`). Nothing on the Map says why its dungeons are bare: a pack has no way to put a line there. Missions does, in place of the walkthrough.
- **Can be wrong:** a floor the game draws nothing on is in the colour there is most of beside it, not one the game gave it (OOT-46).
- **Can be wrong:** Ganon's bar rises again partway through his fight, as the game refills him; the Flare Dancer's drops only as its core is beaten, as the game counts it; and with SoH's random enemy sizes and "Scale Health with Size" on, a Floormaster that joins up again or a Guay that comes back is refilled to its usual number, not its scaled one.
- **Can be wrong:** the game files a boss's arena under its dungeon, so entering it marks the dungeon's rooms of the same numbers as entered too, on this map as on the game's own.
- **Can be wrong:** a Map token lacks what the game adds as it draws: the Iron Knuckle is darker than in the game, without its armour's shine, the Flare Dancer has no fire, a Fire Keese and an Ice Keese look like any Keese (no flame or frost), Morpha is its red nucleus without the water around it, Twinrova's hair is grey buns rather than fire and ice, Volvagia has no mane, and the Like Like lies collapsed (the code stretches its body). What glows or flickers shows one moment of it: Queen Gohma is lit blue-green, a Poe's lantern is at its middle. Some mixes of colours aren't followed and show the plain texture: Barinade's and the Flare Dancer's bodies, Ganon's swords, Morpha, Volvagia, the Torch Slug and the chests. One token stands for every kind sharing a name: Zelda, Ruto and Malon are always the children, a Moblin has the spear, a Tektite is the blue one, the Windmill Man is the calm one Link meets as a child, a Gerudo Guard is the fortress's white-clad one, a Shopkeeper is the bazaar's, a Townsperson is a man with a moustache, the Skulltula Family is the father, and Koume & Kotake show Kotake. On a core before sdk 0.27 the Treasure Chest Man's pin shows a chest (`actorLabelToSlug`).
- **Can be wrong:** a route is straight within a room (no in-room navmesh: the maintainer, 2026-12-12), so it can cut across a wall, a ledge or water inside one room; a room is one area at its floor's median height.
- **Can be wrong:** on a Master Quest file, a route follows the vanilla dungeon's rooms and doors: the maps are built from the vanilla scenes (`sceneFolder`, `zelda/tools/map/scene-data.ts`).
- **Can be wrong:** on a Master Quest file, the Reference guide and the needs of the Ice Cavern's Piece of Heart describe the vanilla game, so a "where to find it" in a dungeon can mislead (`catalogue/guide-reference.ts`). The walkthrough stays hidden there (OOT-54).
- **Not supported:** randomizer files (the maintainer, 2026-12-12). Their quest reads as `unsupported`, a variant the catalogue doesn't declare, so the curated hints are withheld and a dungeon's objective reads not tracked, and a chest pin goes by its own flag alone, on the ordinary dungeons' maps even where the randomizer uses a Master Quest one (OOT-53; `questFields`, `decode.ts`; `chestItemRules`, `zelda/chests.ts`).
- **Not supported:** builds other than Ship of Harkinian 9.1.2 and 9.3.3 on Linux x64 and the N64 US 1.2 ROM (`CZLE.2`): US 1.0/1.1 ROMs and Windows SoH builds are not yet probed.

## Verification

- Verified live on ChimeraOS (`soh.elf` 9.1.2) and via `verify/oot-n64-links-house.json` on N64 US 1.2.
- 9.1.2 and 9.3.3, the same recorded recipe on each (2026-12-23, headless on the gaming PC, a prepared save, Link placed at each spot rather than walked there): the reader gave the same answers on both, in step with the game's screen. Link's place, room and heading; the Kokiri Sword's chest ticking as it opened; the Fairy Slingshot and the Deku Tree's Dungeon Map arriving as the game gave them; and the Deku Tree's rooms entered, the first and then the Slingshot's. Not watched on 9.3.3: any other place or dungeon, an adult file, a Master Quest or speedrun file, and a file made by 9.3.3 itself (the save came from 9.1.2).
