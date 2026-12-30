# Ocarina of Time

- **OOT-01** A dungeon's floors are named as the game names them, never "Upper Floors"
  _(the maintainer, 2026-12-09)_: by the floors its own pause map numbers, as OOT-58.
- **OOT-02** Every song has its own coloured note on Ref's Songs page, no two alike; the warp
  songs take their temple's colour. _(the maintainer, 2026-12-09)_
- **OOT-03** The Bottles checklist agrees with the Bottles count: with every bottle held, none is
  left to find. The Poe collector's bottle, which sets no flag, is worked out from the count.
  _(the maintainer, 2026-12-09: "mine says 4/4 bottles but tapping it reveals 1 still to find")_
- **OOT-04** The last Great Fairy ticks off once the save has double defence, read from the save.
  _(the maintainer, 2026-12-09)_
- **OOT-05** A beaten enemy that won't return (a cleared room, an Iron Knuckle's own flag) carries
  the rule that hides its pin. _(the maintainer, 2026-12-09: "Iron Knuckle still registering")_
- **OOT-06** A player with the N64 cartridge (US 1.2) and no `oot.o2r` still gets the game's
  icons, logo and tab icons, read from the cartridge; where each sits comes from SoH's layouts
  for that build, and nothing from the cartridge is committed. Maps still need the archive. The ROM
  folders are a `partial` source, so a build from them keeps the maps.
  _(the maintainer, 2026-12-09: "the game-skin for the n64 emulator version of OOT as well")_
- **OOT-07** Items and equipment are described from one text: their inventory slot opens it, and Ref's
  Items page shows the same for what has been found (OOT-141). _(the maintainer, 2026-12-09: "there's a lot of cross over between
  ref & inventory", and "go with your overlap proposal")_
- **OOT-08** The inventory's grids are the game's own pages, Items and Equipment, with no Tools
  split. _(the maintainer, 2026-12-09: "the game doesn't have this split")_
- **OOT-09** Ref's Songs page says they are the ocarina's, and that the last six warp. _(the maintainer, 2026-12-09)_
- **OOT-10** A route on an Ocarina of Time map goes room to room through the doors, on each floor
  the map draws, built from the player's own `oot.o2r`; a locked door names what opens it, as the
  game decides it. _(the maintainer, 2026-12-12, issue #13: "then OoT")_
- **OOT-11** A route on an Ocarina of Time map goes up and down floors where the game joins two
  rooms on different floors, as MM-07: a door, a sloped hall, or a hole (up it too where the
  scene marks a wall there as climbed, OOT-59), from the scene data alone. _(the maintainer, 2026-12-12, issue #13)_
- **OOT-12** The Gold Skulltulas entry in Ref gives where they hide, what reaches them and the
  House of Skulltula's rewards apart, each reward on its own line with the token count first
  (10, 20, 30, 40, 50, 100). _(the maintainer, 2026-12-16: "I'd split per reward line and lead
  with count under gold skulltulas")_
- **OOT-13** No entry in Ref or an item's details runs where, needs and reward into one
  sentence or note: each is its own labelled line, and a reward given by count is listed by
  count. _(the maintainer, 2026-12-16, the core's design rule 10: "I think this split applies to
  alot")_
- **OOT-14** With no quiver, bomb bag or seed bag yet, its card says "None", never a dash a
  player could read as not reported. _(the core's design rule 4, from the 2026-12-16 design
  audit)_
- **OOT-15** A Bottles checklist row is named by who gives the bottle ("Talon’s bottle"), with
  how to earn it on its Where line and the age it takes on its Needs line, never a how-to
  sentence with the age inside as its name. _(the core's design rule 10, from the 2026-12-16
  design audit)_
- **OOT-16** Every item, card and checklist in Ocarina of Time names a picture the extractor
  builds; the Chests checklist draws the minimap's chest, the one chest picture the game has.
  _(the core's design rules 1 and 5, from the 2026-12-16 design audit)_
- **OOT-17** An entry's Where line says only where: the Great Fairy of Power's gifts are her
  Reward line, and the bigger bags and quivers, and the bosses' Heart Containers, are notes
  after it. _(the core's design rule 10, from the 2026-12-16 design audit)_
- **OOT-18** A secret in Ref that is an item (Din's Fire, Farore's Wind, Nayru's Love, Biggoron's
  Sword) draws the item's picture, as Items does. _(the core's design rules 1 and 7, from the
  2026-12-16 design audit)_
- **OOT-19** Ref's Gold Skulltulas and Pieces of Heart entries draw the game's token and heart
  piece, as their counters do. _(the core's design rule 1 and QUEST-08, from the 2026-12-16
  design audit's O3)_
- **OOT-20** Ocarina of Time's always-drawn text names places, not bosses or the second half, at
  the core's spoiler levels 1 and 2: everything after the seven-year skip (Sheik, the Sages,
  Ganon's Castle, Link grown) waits for the Master Sword at least (OOT-96); a dungeon's boss, and the stone or
  medallion that names it, wait for the dungeon's item; the escape and the last fight wait for
  the collapsing castle. _(the core's design rule 11 and SPOILERS-06, 17; sdk 0.6.0)_
- **OOT-21** A hacked save's counters and meters show as the game holds them: Rupees, Gold Skulltula tokens, small
  keys and heart containers past or below what play allows, health and magic past 100% or below
  0%. A meter whose capacity reads 0 or less is left out, never shown full. A dungeon's small
  keys below 0 are the game's own "no keys yet" and show as 0. _(the maintainer, 2026-12-17: "If someone has hacked the game, we should be as authentic to
  the game memory data as we can, if they have stats above 999 show it")_
- **OOT-22** Ref reads like the game's manual (its pages: OOT-140). Backstory and How to Play show from the start. The story has one entry
  per walkthrough chapter, in its order, each told once its chapter is reached (the chapter
  before it put behind the player, as the walkthrough counts it): a "?" at spoiler level 2 and
  left out at level 1 until then. Each entry tells how the chapter before ended and how this one
  starts, never how it ends. A character is named once the game records meeting them (Malon) or
  once the chapter they first appear in is reached. _(the maintainer, 2026-12-21: "think of [the
  Ref page] a little like the manuals that used to come with some games ... we can trial run it
  on that, revise & then build out the rules for the rest")_
- **OOT-23** A Characters entry shows the person's picture beside their name, drawn on the
  player's PC from the person's own model in their archive (the object the decomp's actor for them
  loads, posed, with its own face, eyes open), as a map token is; an entry whose archive gives no right
  picture shows none. A summary never repeats its title (three words in a row). _(the maintainer, 2026-12-21: "your
  ref looks fine, the only thing I'd add is images if you can, like how enemies have pictures")_
- **OOT-24** A Map token draws its actor, as MM-22: the model the actor's own code loads, from the
  skeleton it poses (or the display lists it draws) where the object holds several, posed by an
  animation, in the colours its code gives it, with something drawn, under the name its pin asks
  for; a person with a Characters picture is drawn as the picture. Every name the Map gives an enemy or a person has one, and a
  face has the textures its actor's code gives it, eyes open unless that has them shut. A tall one is drawn from its
  head, or whole where that looks cut off, and Bongo Bongo from below, where his eye is. _(found 2026-12-23 fixing MM-22: Medigoron's token drew nothing,
  the Flare Dancer's a piece of Volvagia, the Lizalfos's a Dinolfos;
  mabelguide-shipofharkinian#3; 27 names had none, and Malon and Ruto slept, #4)_
- **OOT-146** A picture of a model that is nearly all black, as Dark Link's, has a pale edge round it, so it shows on
  Ref's dark tiles and on a dark Map. Which do is measured on the picture (how much of it is light enough to be told from
  the dark), never listed by name; every other picture is as it was. _(the lead, 2026-12-26)_
- **OOT-25** A quest's detail line names nothing the pack holds back elsewhere until its moment: a
  medallion's row says where its temple stands, not the temple's name (the walkthrough chapter's to
  give), and the Sun's Song's says "the royal family's song". _(the core's SPOILERS-38, 2026-12-23)_
- **OOT-26** The Map pins every way out of a place, named by where it leads ("Exit to Kokiri Forest"), in
  each spot it is: one on every grotto, one on each of the Lost Woods' wrong turns. A boss's door says "the
  boss", never which, and the falling tower's say which way they go (OOT-203); the adult temples, the Ice Cavern,
  Ganon's Castle and his tower are named once Link has grown up, and so is what the castle has become. The Market's shop doors go once it lies in ruins. _(found 2026-12-23: only Majora's Mask had exit pins)_
- **OOT-27** A Piece of Heart lying in the open is a pin, for either age, and goes once taken, wherever
  Link is; the Tektite Grotto's ticks in the checklist too. One the game lists where Link never meets it
  (Gerudo's Fortress as a child) is none. _(found 2026-12-23, as MM-26)_
- **OOT-28** A dungeon's map hides the rooms Link hasn't been in, by the spoiler level (the core's
  MAP-19): a flat fog at "What's left, not what it is", not drawn at "Only what I've found". The rooms
  are those the game's own save keeps for its dungeon map, in the ten dungeons it keeps them for
  (the Deku Tree to the Ice Cavern); holding the dungeon's Map draws every room, as it shows them in the
  game. A room that can't be read is drawn, and where rooms lie over one another the shared part is drawn
  with either. _(the maintainer, 2026-12-23: "if the game supports it, we support it too (fog of
  war)"; mabelguide-shipofharkinian#8)_
- **OOT-29** Ship of Harkinian 9.1.2 and 9.3.3 on Linux are both read, each by the offsets checked against
  its own source; any other version is never read, not even with the nearest one's offsets.
  _(the maintainer, 2026-12-23: mabelguide-shipofharkinian#6)_
- **OOT-30** A speedrun file (new in Ship of Harkinian 9.3) reads as the quest it is played on, the plain game
  or Master Quest, not as an unsupported one. _(found 2026-12-23 comparing 9.3.3 with 9.1.2)_
- **OOT-31** A scheduled check opens one issue on this repo when Ship of Harkinian publishes a version
  newer than those the pack supports, and none for one it has already reported.
  _(the maintainer, 2026-12-23: mabelguide-shipofharkinian#6)_
- **OOT-32** A build of the maps starts with the place Link is in: its plain map, then its detailed one.
  Then come every other place's plain map, all the pictures (items, characters, enemies), the other
  places' detailed maps, and last the check notes and the enemies' tips. The Map shows a detailed map as soon as it is
  built, not when the build ends. _(mabelguide-shipofharkinian#7, the core's MAP-51, 2026-12-24;
  the pictures moved ahead of the other detailed maps the same day: last, they took nine minutes)_
- **OOT-33** The maps build from `~/Games/ShipOfHarkinian`, or `~/Games/ShipOfHarkinan`, as the
  plugin first spelt it: the cog offers each that holds the port's files, and the command line takes
  the first, the right spelling when both do. _(mabelguide-shipofharkinian#7, 2026-12-24; the order, 2026-12-29)_
- **OOT-131** The maps build from a new install's own folder too, `~/.local/share/soh`, where Ship of Harkinian's AppImage
  keeps its files from 9.3 on: nothing is copied by hand. Of the files there the plugin asks for the archives, the texture packs in `mods` and
  `shipofharkinian.json` by its name, never a save, a log or another settings file. It is offered after the
  `~/Games` folders, and the player is asked first. _(the maintainer, 2026-12-24, core #341: yes, to that folder alone)_
- **OOT-34** Ship of Harkinian 9.3.3 for Windows has an entry of its own: its build id, its two addresses
  from where the program is loaded, and offsets checked against what its own compiler wrote. Any other
  Windows build is never read. Enemies have their health there and a boss is
  marked, as on Linux (OOT-37, OOT-38). _(mabelguide-shipofharkinian#11, 2026-12-24; seen in the running game 2026-12-25)_
- **OOT-35** Every place's plain map (the outline, not the drawn one) shades its floor by its height next to
  Link: lighter above him, darker below, smooth across slopes (the core's MAP-65 and MAP-109 to 114). On a
  dungeon's map each floor and line belongs to the room that draws it, or to each room that draws all of it,
  and shows once he has been in one of them: nothing of any other room shows as shading, over, under or
  beside one he has. A floor at a doorway belongs to the room that draws nearest the rest of it. _(the maintainer, 2026-12-24: "the maps look
  massively cleaner")_
- **OOT-36** On a dungeon's map that hides rooms, a pin goes with the room it is in: at "Only what I've
  found" a chest, a token, an enemy, a person or a way out in a room Link hasn't been in is neither drawn nor
  counted, until the room is entered or its thing found (the core's MAP-99). One in two rooms, such as a
  boss's door, shows with either. The room is the one whose own list holds it in the player's files, never
  worked out from where rooms overlap; a way out is in the rooms that draw it and those of the door beside
  it, and one with neither names no room and shows.
  _(the maintainer's session, 2026-12-25, from OOT-35's pictures: a Well with one room entered showed the
  markers of all of them)_
- **OOT-37** A live enemy on Ship of Harkinian's Map has a bar of what it has left, of the full health the
  game itself noted when the enemy appeared, or the number the enemy's own code sets where that note is
  missing or not its. One never touched has a full bar, as the core's MAP-301, and one hurt before the app
  connected has the right one. One whose hits the game counts nowhere, or whose bar would give away a trick
  (Meg among her copies), has none; a dead one has none; and a failed read drops the sample. _(the
  maintainer, 2026-12-24: "no enemy health bars", the core's #458)_
- **OOT-38** Each boss with a health count has a bar as any enemy has, full until the first hit (the core's
  MAP-300: none along the top of the Map), and is marked as the boss from the moment the game has set it up until it is beaten: it stands only in its lair, where
  its pin names it as Link comes in, so the mark gives nothing away.
  Its copies, hands, tentacles and shots have no bar and no mark (OOT-200). Barinade's fight keeps no count, so it has none.
  _(#458, #553; from the start, the lead, 2026-12-28: a play test saw the boss as a nameless enemy beside his own pin until first hurt)_
- **OOT-39** When any address a sample reads can't be read, or a pointer leads where nothing is mapped, that
  sample is dropped and the app keeps the last one: a room's switches never fall back to the saved ones, a boss's
  bar never blinks off and the phase never flickers. What the game rightly lacks (no gameplay on the file
  select, no Link while a scene loads) and what a build has no offset for are not failed reads. _(#9)_
- **OOT-40** A supported version of the program without the `gSaveContext` or `gPlayState` symbol is not read,
  and the log says which is missing, once, with no path. _(#9)_
- **OOT-41** In the ten dungeons whose rooms the game keeps, every live enemy and person names the cell of the room
  the game says it is in, the same cell as that room's pins, so at "Only what I've found" one in a room Link hasn't
  entered is neither on the Map nor told to the chat. One in no room names none and is drawn; in any other place
  none is named. _(the core's #484)_
- **OOT-42** In every place of several floors a way out and a Piece of Heart lying in the open are drawn on a floor that draws their
  room, whatever their height (one whose room the files don't tell goes by its height); and two enemies of one kind, one above the other, each have a pin naming their own room.
- **OOT-50** Every Gold Skulltula, Piece of Heart and chest in the checklists is named by where it is, as a
  person would say it ("On the ledge above the door"), never by the randomizer list's shorthand ("OGC GS",
  "HBA 1000 Points") nor by "Chest" or "GS" alone; what one needs is in the same plain words, and a build of
  the notes stops on a check that has no name of ours. _(the launch review of 2026-12-25)_
- **OOT-51** The Pieces of Heart checklist has all 36 that Ref counts, the business scrub's in a Hyrule Field
  grotto and the Treasure Chest Game's among them, each tracked by the flag the game sets, the two for the
  frogs and the one for 50 tokens included. The lost dog's, the 1,000-point archery's and the child's fishing
  prize set no flag the checklist can read, so they are untracked. The card counts the four toward the next
  heart; the list is headed "Pieces of Heart found" and counts its own. _(the launch review of 2026-12-25)_
- **OOT-52** A chest has one name: its pin, the pin's card and its row in the checklist all begin with what the
  Map calls it, with the place after. _(the launch review of 2026-12-25)_
- **OOT-53** In a randomizer a chest's pin ticks by its own flag alone, never because the item the plain game
  keeps in it is held; and its row in the checklist, and a token's, are told from the save as in the plain game. _(the launch review of 2026-12-25)_
- **OOT-54** On a Master Quest file the walkthrough stays hidden, as in a randomizer; in the twelve dungeons it
  lays out anew the ordinary chests, tokens, enemies and people are neither on the Map nor in the checklists;
  and the ways out stay. _(the launch review of 2026-12-25)_
- **OOT-55** Each Great Fairy who gives something for good is in Ref's Secrets, the one in Death Mountain
  Crater who doubles the magic meter among them, and ticks from the save once met. _(the launch review of 2026-12-25)_
- **OOT-56** With all six trials done Next goes on to the tower, whatever was left undone by choice: no step
  of the walkthrough is optional. _(the launch review of 2026-12-25)_
- **OOT-57** The Golden Scale asks for the weight at which the pond pays an adult: 13 pounds. _(the launch review of 2026-12-25)_
- **OOT-43** A room the game shows as a painted picture (Link's House, the houses and most shops, the Market,
  its entrance and back alley, the Temple of Time's courtyard) is drawn as a room seen from above: its floor
  and what stands on it in the picture's own colours, laid back over the room from where it was
  painted, each piece of furniture with a dark edge. What the picture never shows takes the look of the
  same floor where it does; with no picture at all the room is in plain neutral colours. None
  of the marker colours of its stand-in shapes shows. _(the maintainer's session, 2026-12-25: the first room of the
  game was a flat bright green block)_
- **OOT-44** Scenery that stands off by itself beyond the ground (a mountain hung in the sky, a castle's far
  towers) is left off a place's detailed map; land that runs on from the ground, or lies near it, stays. A dungeon drawn floor by floor is as it was, here and in OOT-46.
  _(2026-12-25: Kakariko Village's loose slab and specks)_
- **OOT-45** A floor nobody can be on is on neither map, with what is drawn above it when it covers most of the place:
  one the game draws nothing on, where nothing stands, no way in or out is, and which is out of reach of
  every other floor, and which is dead level or pitched like a roof. A floor with any sign of use stays, whatever else is true of
  it, and so does ground that rolls, which is not painted over what lies under it. Only a place
  drawn whole loses any (not a dungeon drawn floor by floor), and only where the place keeps the
  floors it is split into. _(2026-12-25: the grey
  wheel round Lon Lon Ranch in Hyrule Field)_
- **OOT-46** On a detailed map a floor the game draws nothing on, or only a level sheet of black, is in the colour of
  the ground beside it, not a grey patch; where all is dark, in a plain colour that can be seen.
  _(2026-12-25: Kakariko Village's grey patch)_
- **OOT-58** Each floor of a dungeon's map is named by the floors the game's pause map says its rooms are on:
  one ("1F"), two or more that don't follow on ("B1/1F", "2F/3F/5F"), or three or more that do ("B1-2F").
  A tall room counts as the floor it is drawn at. Two of ours on one floor share its name, as in the game: no word is added
  (the maintainer, 2026-12-26).
  How the rooms are split into floors doesn't change. A place the pause map numbers no floors of
  (Ganon's Castle and Tower, the Gerudo Training Ground, the Lost Woods, Dampé's grave) keeps `B1/1F`, `2F`,
  `3F+` or `2F+`, by height. _(the maintainer, 2026-12-25: the game's map has every room of our 2F and B1/1F
  on its 1F, in Woodfall Temple; "I dont want to break out maps because of that")_
- **OOT-59** Every door, hall, hole, ladder, vine and lift between two of our floors is a link in the walk data,
  both ways where Link can go both ways, at its place, with what opens it: a hole with a vine or ladder down
  its side is climbed back up (`walk`); a lift is a `lift`; a hole with something over it (a web, a pillar, a
  cracked floor, a Song of Time block) waits for that to be gone. _(the maintainer, 2026-12-25: "we are missing a few exits/links
  between floors here")_
- **OOT-47** On Hybrid, a place's lines are those of the floors near Link's height, as the plain map's are
  (the core's MAP-244), and not every storey's at once. A bed, a table or a block, up to about twice his
  height, is lined from the floor it stands on, on both. An app older than that rule draws every line on
  Hybrid, as before. _(the maintainer's session, 2026-12-25, from the pictures of the core's #575: the Forest
  Temple and Snowhead stayed a tangle)_
- **OOT-60** A dungeon's Boss Key, Dungeon Map or Compass chest is ticked on the Map by its own chest alone, never
  by what is held in the dungeon Link is in. _(the review of 2026-12-25: at the Water Temple with its Boss Key, every
  other temple's Boss Key chest read as opened)_
- **OOT-61** On a dungeon's map each way between its rooms names the room it leaves, for the Map to keep the tag of a
  way to another floor back with a room not entered yet, once the core's own half of #604 does so (MAP-340). A place that hides no rooms names
  none. _(the core's #604, 2026-12-25)_
- **OOT-80** Every small key and Boss Key of the game as made is on its place's map, once, and goes from it by the game's own flag:
  the ones in chests, the ones that lie loose or that somebody drops, and the Forest Temple's Boss Key, whose chest
  is in no room's list. A loose one is called "Small Key" and drawn as one. The Treasure Chest Game's
  keys, which are part of its game, are left out.
  _(the maintainer's session, 2026-12-25: "small key too?")_
- **OOT-81** In a dungeon with small keys, a Boss Key or a Dungeon Map and Compass, Items has a card for each, which
  opens a list of that dungeon's: each named by the place its pin names, with how to get there, what that takes and
  the way to the pin. A key spent on a door stays found. The boss's room is still the
  dungeon's. Outside the dungeons the cards are Small Keys found and Boss Keys found, over all of them, and open the
  same lists.
  _(the maintainer's session, 2026-12-25)_
- **OOT-82** A list that isn't true on this file is not shown: in the twelve dungeons that Master Quest lays out anew, and
  everywhere in a randomizer, the cards say what is held and open nothing, and there is no count of those found.
  The Thieves' Hideout and Ganon's Tower are the same in both quests, so their lists open in both. The
  Treasure Chest Game's keys are counted and open nothing. _(the maintainer's session, 2026-12-25)_
- **OOT-83** An item that has been traded up still counts as had: with the Longshot, what takes the Hookshot is
  ticked, and so for the gauntlets, the scales and the ocarina. _(the maintainer's session, 2026-12-25)_
- **OOT-84** Every count toward a whole on Items opens its list. The Hearts card opens what the 20 are made of: the three at the
  start, each of the eight bosses' Heart Containers, with the way in to the boss, and the nine the Pieces
  of Heart come to, each ticked once had. _(the maintainer's session, 2026-12-25)_
- **OOT-85** The Wallet, Quiver, Bomb Bag and Seed Bag cards on Items each open their sizes: ticked up to the one
  owned, and for each still to get who gives it, what that takes and the way there. Two people each give
  whichever size comes next, so the next names the one who hasn't given theirs yet. The horseback archery
  and the Lost Woods' hanging target are on the Map. _(the maintainer's session, 2026-12-25)_
- **OOT-86** In a randomizer or a Boss Rush the Hearts, the Bottles and the four sizes are ticked by what Link has, and name
  nobody and no place; in Master Quest the smallest quiver and bags name their dungeon and no chest.
  _(the maintainer's session, 2026-12-25)_
- **OOT-87** Everything Link can hold is a slot or a card on Items or an entry in Ref, never a plain row that opens
  nothing. What he carries for a while (the trade items, the masks, letters, eggs, fish, Blue Fire) is in "Carrying
  now" only while held, with no total beside its name: a total of what is in hand always reads full. Each slot
  opens what the thing is for and where it came from. _(the maintainer's session, 2026-12-25; no total: the
  coordinator, 2026-12-26)_
- **OOT-88** With none held, the Small Keys, Boss Key, Dungeon Map and Compass cards, and the counts of keys
  found, say so ("No", "0") at the middle spoiler level: none is a "?". The names Boss Key, Dungeon Map and Compass
  are kept back nowhere else at that level either, the title screen and file select included: their entries on Ref say so themselves, as the core names nothing unread on a title (its SPOILERS-84). _(the maintainer's session,
  2026-12-25)_
- **OOT-89** What a row of the Hearts, Small Keys, Boss Keys, Dungeon Maps and Compasses lists says it takes is
  everything the way there takes from the dungeon's door on, what is found further in too, and a boss's takes all that
  its Boss Key does. What nearly any weapon does isn't named. Where one of several things does, the row says
  which. _(the lead's review, 2026-12-25: the Hearts and Boss Keys lists disagreed on the Water, Spirit and Shadow
  Temples)_
- **OOT-90** A randomizer file is known for one: Missions says its items are shuffled, and the chat is told so. A
  Boss Rush, whose items are handed out and not shuffled, is never called a randomizer, nor is Master Quest.
  Neither is supported for it (the maintainer, 2026-12-12). _(the coordinator, 2026-12-25, randomizer audit)_
- **OOT-91** In a randomizer or a Boss Rush a pin on the Map ticks by its own flag alone, whatever is held and
  however full a count is. A side quest there ticks by the game's own record of the place, where it keeps one, and never
  by a mask or a prize that came from somewhere else. _(the coordinator, 2026-12-25, randomizer audit)_
- **OOT-92** In a randomizer or a Boss Rush no list, item sheet or Ref entry gives a Where, a Show on map, or what
  getting the thing takes: the game's own places aren't this file's. Ref leaves out an entry that says how a thing
  is got (OOT-128). An item's sheet is its name and its tick alone. The Pieces of Heart card opens nothing. People keep their place. In the
  plain game all of it is as it was. _(the coordinator, 2026-12-25, randomizer audit)_
- **OOT-93** In a randomizer the Gold Skulltulas card counts the spiders beaten, by their own flags, as its list
  does, and not the tokens held. The House of Skulltula's rewards go by the tokens held, in every file. _(the coordinator, 2026-12-25: "count the spiders' own flags in a randomizer")_
- **OOT-94** On a Master Quest file, the sheet of an item that lies in one of the twelve dungeons Master Quest lays
  out anew doesn't send the player to the plain game's chest: it is the item's name and tick alone. Every other
  item's sheet is as in the plain game. _(the coordinator, 2026-12-25, randomizer audit)_
- **OOT-95** Below "Everything", a side quest is named once Link could first hear of it: the House of Skulltula's
  rewards with the first token, the mask selling once the Kakariko guard can be shown Zelda's Letter, Epona once he
  has met Malon or is grown. Until then none is counted as reached, and an adult's part of one isn't told to a
  child as such. The headings over the tokens' rewards, Biggoron's trade, the mask shop and the Great Fairies' spells wait
  too, the last until a Great Fairy has given him magic. _(the coordinator, 2026-12-26, from a player's-eye review: a new
  game named all four mask buyers and "Beat Ingo in two races")_
- **OOT-96** Below "Everything", an adult's chapter after the first is named once a step in it is done, it is next, or
  Link has been in one of its dungeons; Ganon's Castle once all six medallions are held. _(the coordinator,
  2026-12-26: "the last one never before the ones it needs")_
- **OOT-97** The Hearts list's rows each say how many hearts they are, and the ticked ones add up to the count at its
  head: the hearts made from Pieces of Heart so far have a row, and those still to come another, at every spoiler level.
  The card of the four pieces says they count toward a heart. _(the coordinator, 2026-12-26: "9/20 collected" over
  five ticked rows read as a wrong sum)_
- **OOT-98** The card of a small key's, Boss Key's, Dungeon Map's or Compass's chest on the Map says it needs what its
  row on Items does, and so does the Chests list, in all 66. The tunic is named
  where the way there crosses a room too hot or too deep to stay in without it.
  _(the lead's review, 2026-12-25: 13 cards said "nothing special" where the row named up to five items)_
- **OOT-99** The Kokiri Sword and the Deku Shield are named from the first minute, on Missions and on Items: Mido asks for
  both by name. _(the coordinator, 2026-12-26: the step to buy the shield was hidden from a new player)_
- **OOT-103** As MM-97: the card of every slot on Items says what the thing does, and has Show on map wherever it is got in
  one place the maps mark. _(the coordinator, 2026-12-26)_
- **OOT-100** Tapping an enemy or a boss on the Map says how to beat it: every name one is drawn under has a tip
  of its own on its card, once the maps have been built with this version. _(a player's-eye review, 2026-12-25: a card with a
  name and a bar and "nothing on how to beat it" was "the worst thing in the app")_
- **OOT-101** A tip can be read mid-fight on a phone: at most three short sentences and 170 characters. As a card shows
  it whatever the spoiler setting, it names no place and no turn of the story. _(the lead's brief, 2026-12-25)_
- **OOT-102** A tip says only what this game does. Each weapon it names is borne out by the enemy's own damage table,
  its colliders or a named piece of the game's code. One said to do nothing has no damage and no effect there, a hookshot
  said to pull has the flag for it, and an "only" leaves no other weapon that hurts. An enemy that
  dodges shots, or turns hard and soft as it moves, has a note of when its claims hold. _(the lead's brief, 2026-12-25)_
- **OOT-130** A boss's card shows its picture over the tip, the eight temples' bosses', Ganondorf's and Ganon's, once the
  maps have been built with this version. Each is drawn whole (Ganondorf from the knees up) and shows its face: Queen
  Gohma and Volvagia look down, so they are seen from below, as Bongo Bongo is. One held back as a "?" (OOT-120) has no picture on the Map or its card until its
  name is shown. _(the lead's look at the Map's pictures, 2026-12-26: Queen Gohma's card had none)_
- **OOT-104** As MM-103: once a step of the walkthrough is open, the Map names every way out to a place the step names.
  _(with MM-103, 2026-12-26)_
- **OOT-120** Each boss has one pin, in its lair, where the game stands it: the eight temples', Ganondorf and Ganon. It
  is ticked "Beaten" by the game's own record of the win (the lair's clear flag; the last two keep none, so are
  never ticked). Its name waits, below the spoiler level "Everything", until Link has been in the lair: he is there,
  the fight is on record as begun (but in a Boss Rush, which starts with all of them marked so), or it is won. _(the lead's sweep, 2026-12-25: no boss had a pin)_
- **OOT-121** A chest that the game fills differently for the child and the adult is named by the Piece of Heart it holds in
  either: the one on the roofs of Gerudo's Fortress read "Odd Mushroom Chest". _(the lead's sweep, 2026-12-25)_
- **OOT-122** Mist, light, shade and glass are drawn as see-through on a detailed map as the game has them, over the floor
  behind them, whatever their depth mode; a decal the game doesn't blend stays solid. A colour only the game's code sets
  is drawn as the texture. The top of water stays painted, told by the scene's own water boxes: from above, water has to
  read as water at a glance; a path, foam or a glare beside it, told by the shape in its texture's alpha, is
  see-through. _(a player's look, 2026-12-25: Gohma's Lair, the first boss's room, was a white slab: its
  mist, half see-through in the game, was drawn solid over the floor. Water: the lead's look at the sheet, 2026-12-26,
  the maintainer's to choose. Kokiri Forest's path to the pond was a white strip: it lies at the pond's height,
  2026-12-26)_
- **OOT-123** On Hybrid and Outline a sloping edge is drawn only where it is near Link's height, not the whole side of a
  hill or a root he is level with one end of. _(a player's look, 2026-12-25: white zigzags by the Deku Tree's meadow,
  seen from the village, were the tree's roots and the slope behind it)_
- **OOT-124** Tilt gives every surface its own texture: where a map's don't all fit at full size, as with an HD
  texture pack, they are made smaller together. _(the lead's question, 2026-12-26: with every texture at a pack's
  size, 17 maps drew some surfaces plain)_
- **OOT-125** The daylight a dark place ends in (white at its doorway, or on the floor under the hole Link fell
  through) isn't on its detailed map: the floor is, right up to the way out. _(a player's-eye review, 2026-12-26: "a bright
  white block" at the Deku Tree's exit)_
- **OOT-126** A boss's lair shows the floor before the boss's door and nothing of the room round it, which nobody can
  walk: on the detailed map as on the outline. The lair's own room is drawn whole, and so is the scenery of every
  other place. _(a player's-eye review, 2026-12-26: a slab under the exit in Gohma's Lair, a strip of lava and brick beside
  Volvagia's)_
- **OOT-127** Two ways out to the same place that meet (a path, and the river beside it) are one opening, and have one
  pin. Ways to one place that stand apart, as two doors of a shop do, keep a pin each. _(a player's-eye review,
  2026-12-26: "Exit to Zora's River" twice, almost on one spot, in Hyrule Field)_
- **OOT-128** Nothing is drawn twice in Ref, Items, Missions or a list, whether the save says its things are where the game
  put them, says they aren't, says nothing of it, or isn't read at all; where it says nothing, or isn't read, what is
  drawn is the plain game's. _(the coordinator, 2026-12-26: the demo drew 12 medallions of 6)_
- **OOT-132** On a place of several floors, the detailed map draws all that a floor's rooms have a floor to: a pipe or a
  shaft down from a room is painted to its bottom, as Outline draws it. A pit Link is lost in stays a hole there. Tilt
  shows its walls too, as far down as a floor's other walls go, and all the walls of a shaft that has a floor; a floor
  down there with no wall of its own isn't in it, as it would hang by itself. _(with MM-132, 2026-12-26: the hall behind
  the statue in the Spirit Temple was empty; then the walls of a pit in Dodongo's Cavern were gone in Tilt)_
- **OOT-133** Every step of the walkthrough names a pin on the Map: who or what the player goes to, at the age they are by
  then, or the way in to it when it lies past a door or moves about inside; a boss's step names him in his own room
  (OOT-199). The pin is on its place's map, drawn, and not yet done when the step is next. A step that is no one place (a
  song's scene that comes by itself, a run through a tower) names none, and the test lists it with its reason. _(the
  coordinator, 2026-12-26: the Map is to ring where Next is, and 15 of 64 steps had a pin)_
- **OOT-134** What a step ends at with no pin of its own gets one: the letter on the bed of Lake Hylia, whose name says
  nothing of who wrote it, and the orb at the end of each trial in Ganon's Castle, named only once the player is grown.
  Each ticks by the event the game sets, once the maps are built with this version. _(with OOT-133)_
- **OOT-135** Whoever a step names is called the same on the Map's pin as the live person is, so the mark on where Next is
  goes to the one who stands there and never to both. _(the coordinator, 2026-12-26: the core matches the two by name)_
- **OOT-136** Which enemies this file has beaten is Ship of Harkinian's own count of each kind, read from the save with the
  rest: where it is kept is the compiler's answer for each supported version, a sample whose counts can't be read is
  dropped, and a build that doesn't read them says so, never that none were beaten. _(the lead, 2026-12-26: Ref's enemies
  are to be named by the game's own record)_
- **OOT-137** Ref lists every enemy and boss as a grid under "Enemies": its name, the picture the maps' build draws of it,
  and the same tip its card on the Map has, in the order the story comes to them. Buttons narrow it: one for each area, which
  waits until Link has been there, then "Bosses". Its card has no health: the game keeps no list of it.
  _(the maintainer's plan for Ref, 2026-12-26: Castlevania's page of enemies, everywhere)_
- **OOT-138** An enemy is named there once Link has been to a place it lives in, or this file has beaten one, by OOT-136's
  counts, whichever is first. The save's own record says where he has been: the areas of the world map, the rooms entered in
  a dungeon, and past the Ice Cavern, where no rooms are kept, something taken there. The grottos, the graveyard's tombs and
  the bosses' lairs have no record, so what lives only there waits to be beaten; the Market's wait for the Master Sword too,
  and so do those a country has for the grown Link alone (a Big Poe in Hyrule Field, a Poe in the graveyard).
  A boss is named once Missions may name it, or once Link has stood before it, and Ganon only
  then. On the title screen, before a file is open, and on a cartridge build, whose counts aren't read, each is a "?"
  with its Reveal: never named because nothing is known. _(with OOT-137; #12, 2026-12-26: as Majora's Mask does, for the page
  was missing until the first kill)_
- **OOT-139** Its card says where it is met, read from the player's own game as the maps are built: every place with one
  in its rooms, in any setup Link walks in, and those that come out of something there. What a place becomes later is
  that place: the Market in ruins, whose ReDeads stand on "other places" and whose button waits for the Master Sword. A
  scene of the game with a listed enemy that isn't read is named with why. A boss's lair is said as the
  temple its door is in, for its name names the boss. The card is the same on every save, so a dungeon is named on it only where
  Link has been to it however he came to meet the enemy; the countries are named, and the rest are "other places", which
  is true wherever he is, in one of them too.
  _(with OOT-137; the lead, 2026-12-26: no temple's name before Link has reached it)_
- **OOT-140** Ref is the game's manual, page by page: Story, Characters, Controls, On screen, Songs, Items,
  Quest status, Enemies, The way on, In dungeons, Secrets, and Child and adult, which isn't named until the Master Sword is
  pulled. Songs is there from the first song and Quest status from its first thing, not a page of "?" before it, and Enemies from the first place with enemies reached, or the first beaten. The tab is called Manual, and every page but
  Story and On screen opens with a line saying what it holds. All that Ref said before is on one of them. _(the core's docs/specs/ref-manual.md, 2026-12-26)_
- **OOT-141** Ref's Items page has only what Link has found, or has had and traded up from: what is still to find is
  neither shown nor counted there. It says what the item's slot says, so where the game's things are moved it says
  nothing. _(the lead, 2026-12-26, for the maintainer)_
- **OOT-142** Controls says every button of the N64 pad that does something, and the moves on it: the back-flip, the
  side-hop, the dive, pushing a block, letting go of a ladder, the notes of the ocarina. Each is what the game's own code
  does. _(the lead, 2026-12-26)_
- **OOT-143** Ref's On screen page says what each thing the game draws over play is, numbered on a picture of Kokiri
  Forest as a new file has it: three hearts, no Rupees, no sword, empty C buttons. The picture is drawn on the player's PC
  from their own `oot.o2r`, and the page says so; on maps built before it, or from a cartridge alone, the
  numbers stand on an empty frame, and the page says when that is. Each
  number is beside its thing and over none of its words or digits, on a phone too, and nothing there names what is still
  to find. _(the lead, 2026-12-26, after the maintainer's notes on Castlevania's)_
- **OOT-144** Ref has a page "The way on", after Enemies: a card for each kind of obstacle, saying what it is and what gets
  Link past it. A card says "Open to you" only when what he owns opens it at the age he is now, magic and an
  ocarina included where it takes one; owning a thing counts, not how many are left. Barred doors, locked doors and deep
  water never say it: a room, a key or the depth decides those. At every spoiler setting below "Everything" no card
  names a thing not found or a place, and the three met only once grown wait for the Master Sword. The
  page is the same in a randomizer, which moves no obstacle. _(the lead, 2026-12-26)_
- **OOT-145** A player on a version of Ship of Harkinian that Mabel can't read is told which it can: the
  manifest names the version of every build of the port (9.1.2 and 9.3.3). _(the first-run trial, 2026-12-26)_
- **OOT-147** The chat's question for a dungeon's stone or medallion says the task in plain words. It names no Sage, no item
  not yet held, and no boss outside the boss's own lair: a child in Death Mountain Crater was offered "Awaken the Fire
  Sage". And it can be asked before the dungeon is done, which one naming the reward never could: the app holds that name
  back until it is won. _(the lead, 2026-12-26)_
- **OOT-148** Maps and icons use texture packs as Ship of Harkinian does: the pack it loads last wins, in the order of its mod
  menu's list, then any pack not on the list by its path. A picture under `alt/` in any pack or in the game's archive comes
  before a plain one in any, unless "Use Alternate Assets" is off: it is on until the player changes it. A settings file that
  can't be read, or without a setting, gives the port's own defaults, and the build says when it can't be read. One caught
  half written by one builder alone fails that part, which the next build draws. _(the lead,
  2026-12-26: the first pack by name won, and each pack's own `alt/` only came before its own plain ones)_
- **OOT-149** A texture pack is a file from the internet: a picture in it that is damaged, isn't the size it claims or is bigger
  than 4096 x 4096 is drawn as the game's own, and never stops a map. The build says how many of a pack's pictures its list
  alone rules out, and names a pack it can't read. Its pictures are drawn the same, pixel for pixel, by the plugin's
  WebAssembly module as they were by the interpreter, whatever kind of texture they are, and a map stays inside the core's
  time and read limits: past four minutes of a pack's pictures its other ones are the game's own. All that a pack can make
  slow counts: opening it, and unpacking, decoding and scaling its pictures. A pack whose list of files is over 16 MB isn't read. _(#14, the lead,
  2026-12-26: a pack of 1024 px pictures ran a map past ten minutes, and it was lost)_
- **OOT-160** Every Gold Skulltula, Piece of Heart and chest on Items' lists opens the Map on a mark of its own, ticked as its
  row is. A Skulltula that something hides is marked there: soft soil, a tree to roll into, a crate. A heart somebody gives, or
  a game is won for, is marked beside whoever gives it, named by where, as MM-160. The three hearts the pack reads no flag for open on the pond,
  the archery and the dog's owner, with nothing to tick. Only Mido's chests have none, for his house has no map; that list only
  gets shorter. _(the lead, 2026-12-26)_
- **OOT-161** The holes in the ground are on the Map. Several lead to one same grotto, whose chest is another's for each: that
  chest is marked at its hole, named and ticked as a chest, with what opens the hole. Any other open hole is a way out, seen
  from the start. Any other hidden one is a secret at every spoiler level that keeps secrets, for the game never keeps that it
  was found. _(the lead, 2026-12-26)_
- **OOT-162** A tap on a way out opens the map of the place it leads to, by the scene's exit list and the game's entrance
  table and never by its label, and never a map that doesn't show where the way goes. Both sides of the way to Ganon's Castle
  open; so do the Desert Colossus and the Spirit Temple, by the way in and by each hand; the Thieves' Hideout and the Great
  Fairy's Fountains, whose map is plainly that place; and the windmill from the village, whose one way back lights. These say
  none: one back wherever Link came from; a way back into the same place; a hole in the ground, for the grottos are one map and
  nothing on it would say which, but for a fairy fountain's (OOT-187); the ranch's house and tower, for the same reason; and Dampé's grave from the
  graveyard, for the map opens on the windmill's floor. Ganon's Tower as it falls is OOT-203's. The Market's way to the castle is
  two, the child's to Hyrule Castle and the grown Link's to what stands there then, each only in its own time. Where the
  place's parts don't join (the hideout, a fountain, the temple by a hand, the windmill) the door says only where it goes, and
  isn't marked as the way to what Next is after, which it may never reach; it is a "?" until the place is reached. Of the rest,
  two ways out of one map to one place arrive in rooms its doors join. _(core #689 and #794, on the pictures, 2026-12-27; it said none for
  each place in parts before)_
- **OOT-163** An actor's picture shows a mirrored texture whole: held to the tile the game sets, which may be twice the
  texture's own size, so half a face is drawn as both halves. _(the lead, 2026-12-26: the Giant of "Call the four you freed"
  had a smear for a face. It also mends Pamela, the receptionist, the monkey and Wart in Majora's Mask, and less in others)_
- **OOT-150** Each step of the walkthrough shows who or what it is about, one or two pictures the pack already has
  (MISSIONS-43), or `step-pictures.ts` says why it shows none; never more than its own title and text tell. _(core #731, the maintainer, 2026-12-26:
  "the rest has lots of pictures, this is just a bit of a slab of text")_
- **OOT-170** A side quest still to do has Show on map, on the person or place its next part needs: a trade's on whoever wants
  the thing Link holds now, the masks' on the buyer of the one he carries or the shop, the carpenters' on the next one still
  locked up, Epona's on Malon where she is: at Hyrule Castle until her father is home, then at the ranch. A part only a child can
  do says so. Where there is nowhere to send him yet (Epona between her song and growing up, the Bunny Hood until its buyer is
  there), the row says so and has no button. On a file whose things are moved, it points only at what is wanted, freed or won
  there. The House of Skulltula's rows have none: a hundred tokens are no one place. _(core #744, the lead, 2026-12-26)_
- **OOT-171** Those a side quest points at whom only a later day has are on the Map: Biggoron, the two in the Lost Woods, the
  carpenters' boss at Gerudo Valley, the running man, the ranch's horses to ride and where to shoot the sunrise. Each is there
  only when the game has them there: the Kokiri girl while Link holds the Odd Potion, the running man for a child, the horses until
  Epona is won. _(with OOT-170, 2026-12-26)_
- **OOT-172** No pin a row sends the player to is one the Map keeps hidden, a "?", or named for what a spoiler level still
  keeps back: a place a drawn row names counts as named. Nor is it one the Map ticks as done. _(with OOT-170; core #745)_
- **OOT-173** A row that is itself a "?" has no button, and a test lists which those are. _(with OOT-170, 2026-12-26)_
- **OOT-174** What Show on map opens on is in the row's own words, as MM-186: "the man napping in Kakariko" is Talon.
  _(the lead, 2026-12-27)_
- **OOT-175** The step into the Water Temple is ticked once Link has been in it; what its water takes is the next step's to tell.
  _(the lead, 2026-12-27: it stayed unticked with Next past it)_
- **OOT-176** Only a Fire Keese's picture is on fire, in both games: a plain Keese and an Ice Keese have their own skin.
  _(the lead, 2026-12-27: the plain and the burning one had one picture)_
- **OOT-177** Every step of the walkthrough is ticked by something in the save, or a test names why it can't be: as its thing is done, not
  on what comes just before, and for good, however much is traded on or burnt since. Ganondorf and the escape go by where Link is
  until Ganon is beaten, for the game itself takes Link back to the tower; Ganon is ticked for good where the port notes it
  (Ship of Harkinian). Next goes through the steps in order, and stops there. _(the lead, 2026-12-27: twelve steps stayed open for ever)_
- **OOT-178** A step whose moment a setting of the port's passes by is ticked by what comes after it: Next never goes back to a step
  behind the player. With the fish for Jabu-Jabu skipped, being inside him does; with the waterfall open for good, the way into
  Zora's Domain. _(the lead, 2026-12-27, from a review: both stayed open)_
- **OOT-179** A step resting on a thing a player can do without, lose or use up (a tunic, a shield) holds no chapter open: the chapter's
  last step ticks all before it, and the Longshot the Zora Tunic and the Iron Boots, the Megaton Hammer the Goron Tunic.
  _(the maintainer, 2026-12-27: the Ice Cavern's was the one chapter with no picture, all six medallions won and no Zora Tunic)_
- **OOT-180** The Map has a "Whole map" beside each place's own: the picture of Hyrule the game's pause menu has, drawn from
  the player's own files as their maps are built and never committed. A texture pack's own picture is used in its place. Where the
  files lack the picture or one of its clouds there is no Whole map, never half of one. _(the maintainer, 2026-12-27, of the trial's pictures: "looks good")_
- **OOT-181** On it is a pin for each place it marks, named once the place is reached, whose card opens that place's own map
  where it may be opened (core MAP-499). The pin also speaks for the houses, caves and dungeons one goes into there: Link's mark and
  Next's are on it while either is in one. Castle Town's is named by its gatehouse and opens the market. Hyrule Castle's opens what
  stands there in Link's own time. It is one floor the
  places share, so nobody is drawn on it, it is never what opens by itself, and a place's own floors, with everyone on them, are as
  they were without it. _(with OOT-180; core #794, 2026-12-27)_
- **OOT-182** Every place with a map is at one spot of the picture, a dungeon or a house at the place one goes in from, or is on
  the list of those that aren't, with why (`OOT_NOT_ON_WORLD_MAP`): the grottos and the fountains, each one scene for many places, and
  the two shops that move to Kakariko Village. The game's own number for each scene agrees. _(with OOT-180)_
- **OOT-183** Which places are reached is the save's own record of its world map, in every supported version and on the
  cartridge. Castle Town's is set at its gatehouse, so it stands for the gatehouse, not the market behind it. A sample whose record
  can't be read is dropped. _(with OOT-180)_
- **OOT-184** In a randomizer the record means the same, for the game sets it as a place loads, however Link came there.
  The gatehouse and the market share one mark, so Castle Town's name says he was in either, which is true of both. _(with OOT-180)_
- **OOT-185** Below the spoiler level "Everything" the ground of a place not reached is grey, with no name on it, and nothing in
  the ids of the drawing says what it is; Next's own mark there reads "?" at "Only what I've found", and is named at "Where to go next", which names Next anyway. Where a launch wrapper from before
  this sends no record, there is no Whole map, for all of it would look reached. _(with OOT-180)_
- **OOT-186** Each side quest's row has a small picture before its name, one the pack already has: what it wins, or whoever it is
  about. Never one the row's own words don't name. _(the maintainer, 2026-12-27: "under side quests can we have lead pictures?")_
- **OOT-187** Tapping ways out leads from Hyrule Field to every place, but for a list with why each isn't, which only gets
  shorter: the grottos, the ranch's house and tower, and the last climb down from Ganon's Tower. Each of the four Kokiri houses and
  the ranch's stable is a place of its own with its own map, as each is a scene of its own in the game (all four houses showed
  the Know-It-All Brothers'), so its door opens it, and Mido's chests are marked. A door to one not yet visited is a "?" by the rule for
  every place (OOT-104), but the stable's door and the open holes to a fairy fountain keep their names. An open hole to a fairy fountain opens the fountain, which is one room wherever the hole is. _(the maintainer, 2026-12-27: "you
  should be able to navigate from your current screen to any other only tapping the links on screen?")_
- **OOT-188** The Market's potion shop and Kakariko's are two places, each with its own map and its own name, and each door opens its
  own (both showed Kakariko's, so the Market's led back to the wrong town). Notes kept under the old one stay with Kakariko's. An id
  stands for several of the game's scenes only when they are one place at another time, or of one shape: a test lists each with why.
  A visit to one shop never hides behind the name of another not yet seen. _(the lead, 2026-12-27, after OOT-187)_
- **OOT-189** A step's needs are as MM-200. Four errands told in a sentence, or not at all, are steps of their own: the diving
  game's Silver Scale before the letter in the lake; magic, from the first Great Fairy, and then Din's Fire before the Shadow Temple; and
  the Fire Arrows before Ganon's Castle. Each is passed by only once nothing ahead needs it: the Fire Arrows by the three
  trials that take them, not by the bridge; Din's Fire by the Shadow Temple's end, not by the Hover Boots.
  _(the maintainer, 2026-12-27, as MM-200)_
- **OOT-190** What is used up meets a step's need only with one or more left, as MM-201: in Ship of Harkinian. On the cartridge nothing
  has shown where the counts are, so such a need reads as not tracked. The bow, the slingshot
  and the Bomb Bag are needs of their own before it, as MM-201. The Items page has no row for having some. _(the lead, 2026-12-27, after OOT-189)_
- **OOT-196** In a dungeon the steps go room by room, in the order a player takes: which door, what to do there, where each Small Key is got
  and spent, and in the Water Temple how high the water is as each step starts and at every change. A dungeon too long for one card is split
  where the game itself keeps what was found: a step is over with its chests opened, a lock turned or the Boss Key held, or by what can only
  come later; one without keys, by a switch or a room the save keeps. The Fire and Water Temples first, then the others, the Ice Cavern last. _(the maintainer, 2026-12-27, mabelguide-shipofharkinian#17)_
- **OOT-197** As MM-203: the Kokiri Forest's houses and shop, the Market's and its back alley's, Kakariko's, and those of the graveyard,
  the ranch's stable, Goron City, Zora's Domain, Lake Hylia and Gerudo Valley, from their streets. The save keeps no record of the Market itself, so there it
  is the castle's grounds past it that say it. A house whose name holds a name not met yet (Impa's House) needs the core's MAP-572. The windmill,
  whose name tells of a race seven years on, and the well wait as before. _(with MM-203, 2026-12-28)_
- **OOT-198** A step of a dungeon names an enemy only where the step is to beat it. Eight that named whatever stood in the room beyond name what
  their text ends at: a door, an opening, a switch, the big painting, the green tentacle, each marked while Next is that step and at no other
  time; two that open the way to a boss name the way to him. Their place is read from the player's own files, so they come with maps built by this version.
  _(the lead, 2026-12-28, from a play test: "Get up to 2F" said "Next: Blade Trap")_
- **OOT-199** A boss's step is in his own room, at him, as MM's are: in the dungeon Next is on the way to him, and once inside on him, never on the
  door behind Link. _(with OOT-198: in Phantom Ganon's room Next was on the way out)_
- **OOT-200** The Map marks one thing for each thing the player fights: a boss's copies, hands, tentacles, blasts and shots are no
  marks of their own. Phantom Ganon is one among his copies, Volvagia one whichever of its two bodies is out, and of Twinrova only
  who is there to be fought: the two witches, or the one they become. _(the lead, 2026-12-28, from a play test of Majora's Mask, MM-205)_
- **OOT-201** As MM-206: cutting the web below the Great Deku Tree's hall and the eyes of Dodongo's Cavern's giant skull have a mark while Next is there. One step names no pin, with why
  in the test: a song that comes by itself. The last Goron of the city never stands still, so the mark is on the live one (OOT-208). _(the lead, 2026-12-28, from a play test)_
- **OOT-202** As MM-207: a door is called what the map it opens is called, by the title card where there is one (Hyrule Castle, Stable). Once Link has
  grown up the way to the castle says Outside Ganon's Castle, which is what it opens. Listed with why: the bosses' doors and the falling tower's; one to a part of a map (the Windmill); the three whose map is "Inside ..."; and a hole to a fairy fountain, which says what kind of hole it is.
  _(the lead, 2026-12-28, from a play test)_
- **OOT-203** As Ganon's Tower falls, the Map shows which door is the way on. The run is nine legs, room and outer stairs by turns, by the game's
  entrance table: each shows only its own doors, "Way down" with Next on it and "Way back up", and the last "Way out". A tap on
  the way down opens the next map, with that leg's doors on it. Without the way Link came in by (a launch wrapper from before this) all are shown, the ways on marked. "Escape
  with Zelda" has Show on map, on the first door. Zelda runs with Link, so no pin of her stands in every room: only the live one is drawn.
  _(the lead, 2026-12-28, from a play test: seventeen doors read "Exit to the next part" on a three-minute clock)_
- **OOT-204** "Exit (back the way you came)", in the shops two towns share, the fairy fountains and the grottos, leads back by a tap to the map the player
  tapped in from (the core's MAP-553); Link's own way in isn't known, so with no such tap it opens its card. _(the lead, 2026-12-28, from a play test)_
- **OOT-205** "Open the Door of Time" is done when the door is open, not when its song is learnt: the song comes with the ocarina, before it is played at the altar.
  _(with MM-209, 2026-12-28)_
- **OOT-206** "Open the Door of Time" is a step in the Temple of Time, at its altar: marked there while Link is inside, as the temple's door while he is
  outside it, and as the way to that door from the market. A step inside a building keeps its mark one map further out (`next-marks.ts`).
  _(#19, 2026-12-29: inside the temple nothing was marked)_
- **OOT-207** In one of Ship of Harkinian's online rooms the other people's Links are in the list of the game's people, as an actor the game itself
  never uses (`En_OE2`). They have no name, no pin and no health bar, whichever list they are in. _(#19, 2026-12-29)_
- **OOT-208** Wherever a step sends Link, the Map marks what Next asks for there too: the pedestal in the Temple of Time, the crest in a Great Fairy's
  fountain, the carpenters still in their cells and the fortress's doors to them, the hands of the Spirit Temple's statue, the way back out for
  the Requiem, Dampé's race and the windmill from the streets before them. The Deku Shield's step is in the shop and Zelda's letter's in her courtyard. The
  Goron with the tunic is called "Rolling Goron", so he alone has the mark. Every step whose pin is a way out says in one table what is
  marked past it, or why nothing is (`plugin/testing/step-marks.ts`), and a test over every step holds it on the built maps. The people meant though the step's own pin
  is another, here the carpenters, keep the mark while they are live: the app hands their pin's ring on to them (the core's MAP-597; an older app shows
  them by name alone). A second test takes each door the step's places have on to a map it marks, and asks that the mark there leads on and not back. _(#19, 2026-12-29)_
- **OOT-209** A step of the five temples that goes by a locked door names the Small Key in its needs, or how many where it takes two; one whose key the same
  step finds first names none. It is ticked with a key in hand for each of the step's doors still shut, and stays so once they are open; its words say
  either. A key counts for the first door still shut in the walkthrough's order, and a later step's need reads as not tracked until there is one for it
  too, so a key found ticks one need at most and the chat is told of one thing gained. In another
  place it is ticked only when they are, and else reads as not tracked, as in Master Quest and a randomizer: the keys of a dungeon are read inside it. The Items page
  has no row for it. _(mabelguide-shipofharkinian#17, 2026-12-30)_
- **OOT-210** As MM-216: the floor, rusty, eye and crystal switches of the room Link stands in, and the doors a switch or a fight bars, none of it in a dungeon Master
  Quest lays out anew while Master Quest is played. One whose flag the
  save doesn't keep (0x20 and up) says its state isn't read. _(core #1153, 2026-12-30)_
