# gameslate-shipofharkinian

A [GameSlate](https://www.npmjs.com/package/@gameslate/sdk) plugin for The Legend of Zelda:
Ocarina of Time and Majora's Mask, read live from the Harbour Masters PC ports (Ship of Harkinian,
2 Ship 2 Harkinian) and from the N64 cartridges in an emulator, which share the ports' packs. Each
game's folder under `plugin/<game-id>/` carries its own `README.md`, with its support record in the
`support.json` beside it; `plugin/zelda/` holds the code both games share.

```bash
yarn install
yarn run check # typecheck, lint caps, tests (in the core's own sandbox), build, validate, support
yarn check-and-commit -m "type(scope): description" <path>...   # the check, then a commit of only those paths, on exit 0
```

Built against `@gameslate/sdk` ^0.4.9. The agent skills in `.claude/skills/` are the how-to, and
`.claude/rules/` the rules they cite.

**Decided (the maintainer, 2026-12-12): no randomizer support.** The packs cover the plain games
(and OoT's Master Quest), and read nothing of a randomizer's own data. A randomizer save is told as
one (`randomizer`, a shuffled variant), so the core withholds the walkthrough and says the items are
shuffled, and no list, item or Quest entry gives the plain game's place for a thing
(`plugin/zelda/moved.ts`). What is still the plain game's there is in each pack's Limitations: the names on the
Map, and the side quests. The core records the call in `docs/plugin-architecture.md`.

## Support Matrix

<!-- gameslate:support-table:start -->

| Game | Builds | Map & Layers | Camera | Live on Map | Pins & Wayfind | Inventory & Missions | Ref & AI |
|---|---|---|---|---|---|---|---|
| [The Legend of Zelda: Ocarina of Time](plugin/ship-of-harkinian/README.md) | `0cd3fd52…` (live), `1bef0c52…` (live route), `2def128a…` (live route), `CZLE.2` (live route) | 3D mesh + 2D · multi-floor | pan/zoom, 2D rotate, 3D tilt | player (heading+room), enemies (tokens), NPCs (tokens) | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+gear+HD icons; missions (main+side+collectibles) | ref (12), chips, hints, wayfind UI |
| [The Legend of Zelda: Majora's Mask](plugin/2ship2harkinian/README.md) | `6d7eb103…` (live), `8b97d00a…` (live route), `647eaa9b…` (live route), `4900875e…` (live route), `NZSE.0` (live route) | 3D mesh + 2D · multi-floor | pan/zoom, 2D rotate, 3D tilt | player (heading+room), enemies (tokens), NPCs (tokens) | exits, items, objectives, POIs, auto-hide, wayfind, notes | items (full)+gear+HD icons; missions (main+side+collectibles) | ref (12), timeline, chips, hints, wayfind UI |

<!-- gameslate:support-table:end -->

## Maps & Local Extraction

Everything drawn from the game's files is built on the player's PC from their own `oot.o2r` /
`mm.o2r` (and texture packs straight in `mods/`), via the cog's build button or `gameslate extract-assets
<game-id>`, inside GameSlate's QuickJS asset sandbox: item icons, actor tokens, and each
location's map. A map (`map.<location>`) is traced from the scene's collision: the walkable floors
outlined room by room (each filed under the room that draws it), split into floors by height, with the
water, map frames, calibration points and pins for the actors the room files spawn (chests, Gold
Skulltulas, Stray Fairies, Owl Statues, enemies, NPCs), plus each scene's exits and freestanding
Pieces of Heart. Each layer also gets a walk graph (`navs/<layer>.json`) for routing room to room:
an area per room (its floor outlines at its floor height) and a link for each way through a door
between two rooms (the scene's transition actors), with what a locked door needs as the game
decides it (`zelda/tools/map/door-rules.ts`, from the zeldaret decompilations). A door, hall,
hole or staircase between rooms on two floors is a link to the other floor's graph (`toLayer`,
sdk 0.4.9), so a route goes up and down floors; **that needs a core on sdk >= 0.4.9** (an older
one reads such a link as one within the floor: a wrong route). Its
layers' top-down renders and 3D meshes are `render.<location>`. Ocarina of Time's per-check notes are built in the same sandbox from Ship of Harkinian's source
at the pinned commit, which the manifest declares as the `soh-source` download: GameSlate fetches
it (sha256-checked) on the player's PC when the build needs it (`yarn check-notes --tarball FILE
--out FILE` runs the same step by hand). Nothing from a game file is committed to this repository.

Beside each plain map goes a heights file (`maps/<layer>.heights.bin`): the same floors as triangles, and the
lines where they end, which the app shades by their height next to Link (OOT-35, MM-33). In a dungeon each
names its room, so the app leaves a hidden room's out. An older core can't write that file, and
the dungeon's map with it; and one older than 0.34.0 would draw the enemies of a hidden room, whose live
actors each name their room too (OOT-41, MM-38). How to Play's rows name their buttons (PAD-01), which
a core older than 0.36.0 refuses; and each way between a dungeon's rooms names the room it leaves (OOT-61, MM-72),
which one older than 0.39.0 drops. Items' "Carrying now" has no total (OOT-87, MM-83), which a core older than
0.40.0 would draw; and one older than 0.41.0 refuses a new install's folder, `~/.local/share/soh` (OOT-131), and one
older than 0.42.0 draws no pages in Ref (OOT-140, MM-140). Each game's `support.json` came with 0.44.0. A core older
than 0.46.0 refuses a side quest's Show on map (OOT-170, MM-180), so the plugin declares `minSdk` 0.46.0.

A build makes the place Link is in first, its plain map and then its detailed one, then every other
place's plain map, all the pictures, the other detailed maps, and last Ocarina's check notes (OOT-32, MM-31). Each of a place's two
parts names it in `locations`, which the core orders by (sdk 0.23.0); an older core drops the names
and builds in the listed order. The detailed part hands in the place's entry again, so the core
tells screens to look again when it lands.

A build whose files hold the N64 cartridge and no port archive gets the icons, logo and tab
icons from the cartridge instead (`plugin/zelda/tools/cartridge/`): Ocarina of Time US 1.2
(`CZLE.2`, placed by SoH's layouts in the `soh-source` download) and Majora's Mask US (`NZSE.0`,
whose icon files are yar archives of Yaz0 blocks, placed by 2 Ship 2 Harkinian's layouts in the
`2s2h-source` download, CC0). The files are read through the cartridge's file table; no offset
is copied. Maps and tokens still need the port's archive. The ROM folders are a `partial` source: a build from them adds the icons and drops nothing. **Needs a core with `partial` (sdk 0.4.2, core `bce7656`):** an older core ignores the field, and a build from the ROM folder would wipe the maps.

## Registry Data

`plugin/registry/games/<game-id>/` holds what this repository writes itself: location names,
areas and objectives, items, chat chips and hints (`manifest.json`, `hints.json`), from the tables
in `plugin/zelda/tools/data/` and `tools/zelda-registry/data/`. `yarn registry:build` rewrites
them, and `tools/zelda-registry/registry.test.ts` fails when they're out of step. The maps aren't
here: the extractor builds them locally and the core merges them over this entry.

`plugin/zelda/tools/map/archive.test.ts` builds every map from your own archives when
`ZELDA_OOT_O2R` / `ZELDA_MM_O2R` name them (see `.env.local.example`), and otherwise skips.

## Running Verify Routes

`verify/*.json` specs drive an N64 cartridge from boot to a known moment and check GameSlate's
live state:

```sh
export GAMESLATE=/path/to/gameslate/dist/gameslate.mjs
export GOPHER64=/path/to/gopher64
export N64_ROMS=/path/to/your/roms
GAMESLATE_PLUGINS_DIR=$PWD/dist node "$GAMESLATE" &
yarn dlx -p @gameslate/sdk gameslate-plugin verify verify/oot-n64-links-house.json
```

The PC ports' struct offsets come from `tools/probes/*.c`, compiled against each port's headers
at the pinned tag (and the zeldaret decompilations for the cartridges); see each probe's header.

## Tests against your own files

Tests that need a game's files (an archive, a ROM, a large made-up archive) run only when their
variable is set, and the normal check skips them. `.env.local.example` lists every variable the
repo reads: copy it to `.env.local` (git-ignored) and fill in your paths.

## Release

Bump the version in `package.json` and `plugin/manifest.json`, then push a `vX.Y.Z` tag. The release
workflow runs the whole check, then uploads `shipofharkinian-X.Y.Z.zip`, its `.sha256` and
`manifest.json`. Players add the plugin in GameSlate's settings (the cog, "Add plugin") with
`https://github.com/<owner>/gameslate-shipofharkinian/releases/latest/download/manifest.json`, and
GameSlate checks that URL for updates.

## Licence

This plugin is free software under the GNU General Public License, version 3 or later (`LICENSE`).
Releases up to 0.8.43 stay under the MIT licence they came with. GameSlate itself is under the same
licence, with an added permission that lets a plugin carry any licence
([PLUGIN-EXCEPTION.md](https://github.com/Ryandev/gameslate/blob/main/PLUGIN-EXCEPTION.md)).

## Disclaimer

GameSlate is an unofficial, free, open source project. It is not made, endorsed or sponsored by, or
affiliated with, any game's publisher or developer, or any console maker. Game and console names
are trademarks of their owners and are used only to say what GameSlate works with. This repository
contains no games, ROMs, or artwork or audio copied from them: maps and pictures are built on your
own PC from your own copy of the game.

If you hold rights in something you think this repository contains, please
[open an issue](https://github.com/Ryandev/gameslate-shipofharkinian/issues/new) saying what and where, and
it will be looked at promptly.
