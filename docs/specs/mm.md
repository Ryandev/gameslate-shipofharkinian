# Majora's Mask

- **MM-01** Every song has its own coloured note on Ref's Songs page, no two alike.
  _(the maintainer, 2026-12-09, "would be good on other songs too", carried to MM)_
- **MM-02** Majora's Mask has the gold-page skin, as Ocarina of Time has. _(the maintainer,
  2026-12-09, overnight plan)_
- **MM-03** A player with the N64 cartridge (US, `NZSE.0`) and no `mm.o2r` still gets the game's
  icons and tab icons, read from the cartridge's yar archives; where each sits comes from 2 Ship
  2 Harkinian's layouts (CC0, downloaded on the player's PC), and nothing from the cartridge is
  committed. Maps still need the archive. The ROM folders are a `partial` source, as OOT-06. _(OOT-06 carried to Majora's Mask, 2026-12-10)_
- **MM-04** The bar shows Majora's Mask's own logo (the title screen's ZELDA logo), as Ocarina
  of Time shows its. _(the maintainer, 2026-12-09: "I'd like the game logo on the header bar")_
- **MM-05** A route on a Majora's Mask map goes room to room through the doors, on each floor the
  map draws, built from the player's own `mm.o2r` by the map build. _(the maintainer, 2026-12-12,
  issue #13: "room-to-room routing over doors … Majora's Mask first")_
- **MM-06** A locked door on a route names what opens it (a small key, the boss key, a switch,
  everything in the room beaten), as the game decides it, and stops asking once the door is open.
  _(the maintainer, 2026-12-12, issue #13)_
- **MM-07** A route on a Majora's Mask map goes up and down floors where the game joins two rooms
  on different floors: a door (locked ones naming what opens them, as MM-06), a staircase, a
  sloped hall, or a hole (up it too where the scene marks a wall there as climbed, MM-70). Only joins
  the scene data holds count; none is guessed from the geometry. _(the maintainer, 2026-12-12, issue #13: Woodfall Temple's
  small-key door between rooms 1 and 3, the door between 5 and 6 and its staircases first)_
- **MM-08** A reward given by count is listed by count, one line a tier with the count first: the
  bank's rewards under the rupees deposited (200, 5000), never in a sentence. _(the maintainer,
  2026-12-16, the core's design rule 10, carried from OOT-12)_
- **MM-09** A mask's slot opens labelled Where and Needs lines (the place and the days, then the
  mask, song or form it takes), then how to get it, not one line of prose. _(the maintainer,
  2026-12-16, the core's design rule 10: "I think this split applies to alot")_
- **MM-10** A Bombers' Notebook entry gives what it earns on its own labelled Reward line, then
  how to get it, never the reward run into the sentence ("Epona's Song. Clear the Milk Road…").
  _(the maintainer, 2026-12-16, the core's design rule 10 asked for everywhere that fits; the
  core's MISSIONS-22, sdk 0.5.17)_
- **MM-11** "Masks" is one number wherever it shows: the Bombers' Notebook and the AI count the
  masks as Items' Masks grid does, all 24 with the four forms, never 20 of them beside the
  grid's 24. _(the core's design rule 7, from the 2026-12-16 design audit)_
- **MM-12** Every item, card and checklist in Majora's Mask names a picture the extractor builds
  from Majora's Mask's own files: the Wallet, the Bomb Bag and the Hearts (a heart container,
  not the Piece of Heart beside it), and each temple's fairy count in that temple's stray fairy.
  _(the core's design rules 1, 5 and 7, from the 2026-12-16 design audit)_
- **MM-13** A Bombers' Notebook entry gives where it happens and what it takes on their own
  labelled Where and Needs lines (the time alone above them), and its title names the event,
  never the reward ("Madame Aroma's Request", not "Madame Aroma — Kafei's Mask"). _(the core's
  design rule 10 and MISSIONS-22, from the 2026-12-16 design audit)_
- **MM-14** An Owl Statues row is named by its place ("Woodfall"): the checklist's title already
  says what it is, so the row's name doesn't hold the place inside a longer label. _(the core's
  design rule 10, from the 2026-12-16 design audit)_
- **MM-15** Ref's Controls draws each form with its mask's picture, as Items does,
  and the Gilded Sword gives where it's forged and what it takes on labelled lines, not one
  sentence of arrows. _(the core's design rules 1, 7 and 10, from the 2026-12-16 design audit)_
- **MM-16** With no quiver or bomb bag yet, its card says "None", never a dash a player could
  read as not reported. _(the core's design rule 4, from the 2026-12-16 design audit)_
- **MM-17** A Great Fairy or Spider House quest is titled by its place ("Woodfall’s fountain", "Clear the
  Swamp Spider House"), with where its fairies are, what it takes and what it gives on its own Where,
  Needs and Reward lines, never the reward as its title or the place and needs in one detail
  line. _(the core's design rule 10 and MISSIONS-23, from the 2026-12-16 design audit's M5)_
- **MM-18** Majora's Mask's always-drawn text names places, not bosses or the Giants: a temple's
  quest says where and "beat its boss", the Clock Tower's last quest waits for a freed Giant (a
  Boss Remains held), and what a reset keeps waits for the Song of Time, at the core's spoiler
  levels 1 and 2. _(the core's design rule 11 and SPOILERS-06, 17; sdk 0.6.0)_
- **MM-19** A hacked save's counters and meters show as the game holds them: Rupees, stray fairies, small
  keys and heart containers past or below what play allows, health and magic past 100% or below
  0%. A meter whose capacity reads 0 or less is left out, never shown full. A dungeon's small
  keys below 0 are the game's own "no keys yet" and show as 0. _(the maintainer, 2026-12-17: "If someone has hacked the game, we should be as authentic to
  the game memory data as we can, if they have stats above 999 show it")_
- **MM-20** Ref reads like the game's manual (its pages: MM-140). Backstory and How to Play show from the start. The story has one entry
  per Main Quest, in its order, each told once the quest before it is done: a "?" at spoiler
  level 2 and left out at level 1 until then. The Bombers' Notebook's twenty people are named
  once the game writes them in the notebook; the story's people once their quest is reached; the
  Four Giants as the last Main Quest is. The bow, Hookshot, Lens, Mirror Shield, Kokiri Sword,
  the three magic arrows and the Ocarina open what they do and where they are from their item.
  _(the maintainer, 2026-12-21, as OOT-22)_
- **MM-21** A Characters entry shows the person's picture beside their name, drawn on the
  player's PC from the person's own model in their archive (the object the decomp's actor for them
  loads, posed, with its own face, eyes open), as a map token is; an entry whose archive gives no right
  picture shows none. A summary never repeats its title (three words in a row). _(the maintainer, 2026-12-21: "your
  ref looks fine, the only thing I'd add is images if you can, like how enemies have pictures")_
- **MM-22** A Map token draws its actor: the model the actor's own code loads, from the skeleton
  it poses where the object holds several (never a prop's, such as the Happy Mask Salesman's Deku
  Mask) or the display lists it draws, in the colours its code gives them, each part where the code
  draws it and none it hides, with something drawn, filling the token (a Boe's puff is most of a clear triangle); a
  face has the textures its actor's code gives it, eyes open unless that has them shut; a person with a Characters picture is
  drawn as the picture. Every person, enemy and boss named on the Map has a token, except where the picture would tell who
  someone is or the core makes no slug of the name ('??? (Hand)'); the shopkeepers
  and gallery owners one actor plays have a name and a token each, and kinds sharing a name share a token. A tall one is
  drawn from its head, or whole where that looks cut off.
  _(found 2026-12-21 building the pictures: Gorman's token drew nothing, the Salesman's the Deku
  Mask; mabelguide-shipofharkinian#2; the Boe a triangle, the Nejiron a boulder, Romani asleep, #4;
  26 names with none, and the Swordsman drawn as Anju's mother, #5)_
- **MM-149** A picture nearly all black has a pale edge round it, as OOT-146: the Bad Bat's, the Boe's and Gomess's.
  _(with OOT-146, 2026-12-26)_
- **MM-23** A chest's pin shows as opened from any scene, not only while Link is in its own, until the
  Song of Time shuts it; a chest in a season's or state's own scene (spring's Mountain Village, the
  clean swamp, Stone Tower inverted) reads the flags the game shares between them. While the live
  flags can't be read there is no state. _(found 2026-12-23: a chest elsewhere read "not tracked")_
- **MM-24** Every Stray Fairy a temple counts is a pin, all 15 in each of the four temples, those in
  pots, crates, beehives, barrels, bubbles and chests or held by an enemy too, and each goes once it is caught.
  _(found 2026-12-23: only the ones in the open were pinned, and they went all at once at 15)_
- **MM-25** Every Gold Skulltula of the two Spider Houses is a pin, 30 in each, those in pots, crates,
  beehives and soft soil too, and each goes once its token is taken; a plain Skulltula there is an
  enemy. _(found 2026-12-23, as MM-24)_
- **MM-26** A Piece of Heart lying in the open or in a beehive is a pin that goes once taken, and stays
  gone after the Song of Time. A chest that held a Piece of Heart or a bottle stays ticked after it too: the
  chest shuts, but holds only a Recovery Heart. _(found 2026-12-23)_
- **MM-27** Items' Pieces of Heart opens a checklist of the game's 52, each with where it is and how to
  get it, ticked by the flag the game keeps for it through the Song of Time, and those with a pin open the Map on
  it. The moon's four are named once Link holds all four Boss Remains. The card counts the four toward the next
  heart; the list is headed "Pieces of Heart found" and counts its own 52. _(design rule 12, 2026-12-23)_
- **MM-28** A grotto's own map takes in its water as well as its floor, and draws it, so Link and what hangs
  over the water are on the map (the Bio Deku Baba grotto's Piece of Heart; Ocarina's grottos too).
  _(found 2026-12-23 by MM-27's check: that pin fell off the drawn frame)_
- **MM-29** An enemy's pin goes once the game no longer puts the enemy there: its room cleared of
  enemies (the first and second Gekko's too, and a Wolfos), wherever Link is, until the Song of Time
  brings them back; or once the enemy's own saved flag says it is beaten (an Eyegore, a Fighter
  Pirate, a Skulltula, a Big Poe, a Big Octo, Captain Keeta), and a Big Octo's once Woodfall Temple is
  cleared. An enemy a cleared
  room keeps (a Skullwalltula, a Blade Trap, a Flying Pot, the Gerudo Pirates and their Leader, Igos du Ikana) keeps its pin. _(found
  2026-12-23: only Ocarina's went, OOT-05)_
- **MM-30** A temple's map hides the rooms Link hasn't been in this cycle, by the spoiler level (the
  core's MAP-19), as OOT-28: from the rooms the game's own save keeps for its dungeon map. The Song of
  Time hides them again, as it does in the game, and the inverted Stone Tower Temple shares the upright
  one's rooms. _(the maintainer, 2026-12-23: "if the game supports it, we support it too (fog of
  war)"; mabelguide-shipofharkinian#8)_
- **MM-31** A build of the maps starts with the place Link is in: its plain map, then its detailed one.
  Then come every other place's plain map, all the pictures (items, characters, enemies), the other
  places' detailed maps, and last the enemies' tips. The Map shows a detailed map as soon as it is
  built, not when the build ends. _(mabelguide-shipofharkinian#7, the core's MAP-51, 2026-12-24;
  the pictures moved ahead of the other detailed maps the same day: last, they took nine minutes)_
- **MM-32** The maps build from `~/Games/2Ship2Harkinian`, or `~/Games/2Ship2Harkinan`, as the
  plugin first spelt it: the cog offers each that holds the port's files, and the command line takes
  the first, the right spelling when both do. _(mabelguide-shipofharkinian#7, 2026-12-24; the order, 2026-12-29)_
- **MM-131** Of the settings files in the port's folder the plugin asks for `2ship2harkinian.json` alone, by its name, as
  OOT-131. _(with OOT-131, 2026-12-26)_
- **MM-33** Every place's plain map shades its floor by its height next to Link, and a temple's leaves out the
  rooms he hasn't been in this cycle, as OOT-35. _(the maintainer, 2026-12-24, with OOT-35)_
- **MM-34** On a temple's map a pin goes with the room it is in, as OOT-36: at "Only what I've found" one in a
  room Link hasn't been in this cycle is neither drawn nor counted. _(2026-12-25, with OOT-36)_
- **MM-35** A live enemy on 2 Ship 2 Harkinian's Map has a bar of what it has left, of the full health
  2Ship itself noted when the enemy appeared, as OOT-37, or, for one whose health the game sets only later
  (the Skulltula), of the number it sets. One never touched has a full bar (2 of 2 for the Skulltula), as
  the core's MAP-301, and one hurt before the app connected has the right one. There is none for a dead
  one, for one whose hits the game counts nowhere, for a Big Poe's fires and an Eeno's snowballs, or for
  Meg among her copies; and a failed read drops the sample.
  _(the maintainer, 2026-12-24: "no enemy health bars", the core's #458; the Skulltula 2026-12-25, seen in
  play at 2 of 8 untouched)_
- **MM-36** Odolwa, Goht, Gyorg, each Twinmold and Majora's Mask, Incarnation and Wrath have a bar as
  any enemy has, full until the first hit (the core's MAP-300: none along the top of the Map), and are
  marked as the boss from the start of the fight until they are beaten, as OOT-38. Their insects, tails, trails and shots have
  no bar and no mark at all (MM-205), and the remains beside Majora's Mask have one but are not marked as the boss. _(#458, #553)_
- **MM-37** A failed read drops the sample, and a program without its symbols is named in the log, as OOT-39 and
  OOT-40. _(mabelguide-shipofharkinian#9)_
- **MM-38** In the four temples, Stone Tower's inverted too, every live enemy and person names the cell of the room
  it is in, as OOT-41. _(the core's #484)_
- **MM-39** In every place of several floors a way out is drawn on a floor that draws its room, as OOT-42; one whose room
  the files don't tell goes by its height.
- **MM-40** Missions in Majora's Mask opens on a walkthrough, as Ocarina of Time's does: the first
  three days in full, the mask salesman, then the four regions and their temples and the last
  midnight, one short step at a time, each saying where, with what and at what hour where that
  matters. It is drawn in place of the Main Story list, so nothing is said twice.
  _(the maintainer, 2026-12-25)_
- **MM-41** A step ticks from the save, as the pack's own decoder reads it. One that rests on
  something the Song of Time keeps stays ticked after it; one that rests on something the song wipes
  comes back only while the player really has to do it again. _(the maintainer, 2026-12-25)_
- **MM-42** Next names the right step at every stage of the story: a new game on the first day, the
  roof on the last night, just back as a human, between temples in the usual order and out of it,
  with all four remains, on the moon, and right after the Song of Time at each.
  _(the maintainer, 2026-12-25)_
- **MM-43** A step points at its place on the Map and lists what it needs, each an item the game's
  Items page draws. _(the maintainer, 2026-12-25)_
- **MM-44** A first-time player isn't told of a region, a temple's boss or the four Giants before
  reaching them: at the default spoiler level a chapter ahead is held back until the step before it
  is done, and no temple step's title names its boss. _(the maintainer, 2026-12-25)_
- **MM-45** Masks the story doesn't need, a temple's Stray Fairies and the Notebook are no steps of
  the walkthrough's chapters. _(the maintainer, 2026-12-25)_
- **MM-50** In a randomizer a chest's pin ticks by its own flag alone, as OOT-53. _(the launch review of 2026-12-25)_
- **MM-51** Every event of the Bombers' Notebook says at each half-hour of the three days what is true of it:
  now while it is on, soon if it comes before the next dawn, later on a day after, and missed once its last
  time is past, the event it follows from was missed or its own last chance is gone (a letter posted too late, a thief
  stopped, a sword not brought on the first day), never later. Its hours are the game's own notebook's, or the person's
  or the door's where those differ. A sword left with the smith is there to collect on Day 3, not missed.
  One done this cycle is done, though the Song of Time keeps nothing of it, or the item it gave has gone on. _(the launch review of 2026-12-25)_
- **MM-52** A Great Fairy's fountain is done for good once what she gives is held, though the Song of Time
  empties the count of her fairies. Until then its card says where the fountain is, which is outside the temple,
  and which of two things is left: finding the 15, or taking them to her. _(the launch review of 2026-12-25; a
  look at the pictures the same day: 15 of 15 said nothing was ready)_
- **MM-53** The last quest ticks while Link is on the moon, and for good once in its Deku, Goron or Zora trial, which
  the game keeps; it waits on no flag the game never sets. The save holds nothing of the last fight, so the Moon and Majora's Lair each say what to do there instead. _(the launch review of 2026-12-25)_
- **MM-54** The Bombers' Notebook gives an event once the save's own notebook has the person in it (the
  smithy's once Link has been to the mountains), and says how many more there are; what is already won stays.
  A mask, a song or a prize Link hasn't got is not named in any of its lines. _(the launch review of 2026-12-25)_
- **MM-55** An event is on now or soon only when Link holds what it takes and has done the step before it. _(the launch review of 2026-12-25)_
- **MM-56** On a randomizer file Missions leaves the walkthrough out and says why, as OOT-54. _(the launch review of 2026-12-25)_
- **MM-57** The Stray Fairies count shows in the four temples only. _(the launch review of 2026-12-25)_
- **MM-58** Songs, masks and items are told as this game has them, not as the 3DS remake does: the Song of
  Double Time skips to the next dawn or dusk. _(the launch review of 2026-12-25)_
- **MM-59** Every song has its whole name on Ref's Songs page, "Inverted Song of Time" too, on a
  phone. _(the launch review of 2026-12-25)_
- **MM-60** A floor nobody can be on is on neither map, as OOT-45. _(2026-12-25: the floor of a shaft only a
  cutscene shows lay over the intro's Lost Woods, a plain grey octagon)_
- **MM-61** Scenery that stands off by itself beyond the ground is left off a place's detailed map, as OOT-44.
  _(2026-12-25)_
- **MM-62** On a detailed map a floor the game draws nothing on, or only a level sheet of black, is in the colour of
  the ground beside it, as OOT-46. _(2026-12-25: the black square in the Twisted Hallway, and
  Snowhead's grey)_
- **MM-63** Twinmold's lair is drawn with its sand, which the game keeps with the boss and not with the room.
  The ground high above it, where the fight with the Giant's Mask is, is on the map but not painted over
  the sand. _(2026-12-25: it was a plain grey disc)_
- **MM-65** The Stray Fairies card on Items says how many of the temple's 15, in that temple's colour of
  fairy, and opens a list of them: the room each is in, what holds it and what it takes, ticked by its own flag,
  with Show on map to its pin. Every fairy pin has a row and every row a pin, and the list follows the
  spoiler setting as Pieces of Heart does. Upside down, Stone Tower Temple lists the same 15, eleven on that map
  and four on the other, which alone has their rooms (MM-122). _(the
  maintainer, 2026-12-25: "why is that not a popup like pieces of heart that can navigate me back to the map")_
- **MM-66** The Small Keys card on Items opens a list of this temple's small keys: the room, how each is got, a
  tick once its chest is open, and Show on map to its pin. The card keeps the game's own number, the keys held,
  which a door takes; the list is headed "Small Keys found" and counts its rows, so a key spent still counts.
  Outside the temples it lists all four temples'. Every small-key pin has a row and every row a pin.
  _(the maintainer, 2026-12-25: "small key too?")_
- **MM-67** The Boss Key card opens where this temple's Boss Key is and what guards it, ticked by its chest, with
  Show on map.
- **MM-68** The Bottles card opens the six bottles: who gives each or which chest holds it, where, what it takes,
  and Show on map. Each is ticked by its giver's own flag or its chest, which the Song of Time keeps; the list is
  headed by the count of bottles held. _(the maintainer, 2026-12-25: "and bottles")_
- **MM-69** Each floor of a temple's map is named by the floors the game's own map says its rooms are on, as
  OOT-58: Woodfall Temple's are "2F", "1F" and "1F". A place whose floors the game doesn't number (the
  Ancient Castle of Ikana, Pirates' Fortress, the Deku Shrine, the moon) keeps `B1/1F` and `2F+`, by height.
  _(the maintainer, 2026-12-25)_
- **MM-70** Every door, staircase, hall, hole, ladder, vine and lift between two of our floors is a link in the
  walk data, as OOT-59, and so is a way out that leads back into the same place: the Ancient Castle of Ikana's
  front hall, both ways, and the two holes in its roof, down only. _(the maintainer, 2026-12-25)_
- **MM-71** A temple's Boss Key, Dungeon Map or Compass chest is never ticked on the Map by what is held in the
  temple Link is in, when he looks at another's, as OOT-60. On an ordinary file (MM-50) the Map and Compass
  chests are ticked by their own temple's being held, which the Song of Time leaves, as their lists are. _(the review of 2026-12-25)_
- **MM-72** Each way between a temple's rooms names the room it leaves, as OOT-61. _(the core's #604, 2026-12-25)_
- **MM-80** Outside the temples Items has no Small Keys or Boss Key card, as no key is held there to count. In
  their place "Small Keys found" and "Boss Keys found" say how many over all four temples, by the chests' own
  flags, and open the same lists; with those flags not read they are left out. _(the coordinator, 2026-12-25:
  the cards read "0" and "No" where the save isn't asked)_
- **MM-81** The Hearts card on Items opens what its 20 are made of: the three at the start, each temple boss's
  Heart Container, ticked by its own flag, with Show on map to the way in to the boss, and the 13 that the 52
  Pieces of Heart make, a row that says where their list is. Each row says how many of the 20 it is, and the
  Pieces of Heart's shows at every spoiler level. _(the coordinator, 2026-12-25, inventory review)_
- **MM-82** The Wallet, Quiver and Bomb Bag cards on Items each open their sizes: ticked up to the one owned, and
  each with where it comes from, what it takes and Show on map. The bank and the Oceanside Spider House each
  give the next wallet, and the two shooting galleries the next quiver, in either order: the size still to get
  names the one still to visit. The Wallet's card shows at every spoiler level, as the first is held from
  the start. _(the coordinator, 2026-12-25, inventory review)_
- **MM-83** What Link carries is on Items as slots, each opening what it does, where it came from, what that took,
  and Show on map where there's a pin: Items in the order of the game's own screen, Equipment with one slot for
  the sword and one for the shield, whichever is held, and Carrying now for what is traded on, delivered or
  poured out, drawn only while held and with no total beside its name. A slot not yet found follows the spoiler
  setting, as the masks do. _(the coordinator, 2026-12-25, inventory review: the plain Gear rows open nothing; no
  total, 2026-12-26)_
- **MM-84** Nothing stands on Items twice. In a temple the Boss Key, the Dungeon Map and the Compass are cards, each
  opening its own chest with Show on map, and are not rows of Gear as well; Ref says what each is for. The Map and
  Compass tick by being held, which the Song of Time leaves, the Boss Key by its chest, which it shuts. A bottle is
  counted on the Bottles card, and has a slot of its own only while the save names what is in it. _(the coordinator,
  2026-12-25, inventory review: "shown twice")_
- **MM-85** In a Spider House the Gold Skulltulas card opens that house's 30, ticked by the game's own flags, each
  with the room it's in, where, what it takes to reach and Show on map. Every token's pin has a row and every row a
  pin. The Song of Time clears the ticks with the count, as the game does. _(the coordinator, 2026-12-25,
  inventory review)_
- **MM-86** With none held, the Small Keys, Boss Key, Dungeon Map and Compass cards, and the counts of keys
  found, say so ("No", "0") at the middle spoiler level: none is a "?". The names Boss Key, Dungeon Map and Compass
  are kept back nowhere else at that level either, the title screen and file select included: their entries on Ref say so themselves, as the core names nothing unread on a title (its SPOILERS-84). _(the maintainer's session,
  2026-12-25)_
- **MM-64** On Hybrid, a place's lines are those of the floors near Link's height, with furniture's, as OOT-47.
  _(2026-12-25)_
- **MM-90** A randomizer file is known for one, as OOT-90: Missions says its items are shuffled, and the chat is told
  so. _(the coordinator, 2026-12-25, randomizer audit)_
- **MM-91** In a randomizer a pin on the Map ticks by its own flag alone, whatever is held and however full a count
  is. The Stray Fairies and Gold Skulltulas cards say how many there are and open no list. A pin with
  no flag of its own (the owl statues, Clock Town's fairy) waits for the player to mark it. A Spider House's quest
  ticks by its count alone, not by its prize. _(the coordinator,
  2026-12-25, randomizer audit: 15 fairies from anywhere ticked all 15 of the temple's, over a list that said 0/15)_
- **MM-92** As OOT-92, in Majora's Mask: in a randomizer the Pieces of Heart, key, map and compass cards open nothing,
  the Hearts, Bottles and sizes lists say how much is held and not from whom, and an item's sheet is its name and
  its tick alone. _(the coordinator, 2026-12-25, randomizer audit)_
- **MM-93** In a randomizer the Bombers' Notebook is left out, and the chat's "Events on …" chip with it: each entry names
  what somebody gives, and is ticked by holding it. _(the coordinator, 2026-12-25, randomizer audit)_
- **MM-94** As OOT-97: the hearts made from Pieces of Heart so far have a row in the Hearts list, and those still to come
  another, so the ticked rows add up to the hearts there are. _(the coordinator, 2026-12-26)_
- **MM-95** Below "Everything", a side quest is named once Link could first hear of it: a temple's Great Fairy with that
  temple's chapter of the walkthrough, a Spider House once he has been to its region, the town's fairy from the start.
  A chapter waits for its place or the one before it, and the last for all four Boss Remains. A temple whose remains
  are held is behind him, so its chapter and its fountain are named. The heading over the Spider Houses waits as they do.
  _(the coordinator, 2026-12-26)_
- **MM-96** Every entry of the Bombers' Notebook gives its day with its hours ("Night 1, 12:00 AM – 12:20 AM"), taken from
  the hours the entry goes by, and one missed says it comes round again next cycle. With a name kept back its lines still
  read as sentences. What it needs is what is still needed: no rupees for a Razor Sword already held. _(the coordinator,
  2026-12-26, from a player's-eye review: "1:50 PM – 4:10 PM", "Missed")_
- **MM-97** The card of every slot on Items says what the thing does, a mask and a boss's remains included, and has Show
  on map wherever it is got in one place the maps mark. _(the coordinator, 2026-12-26, from a player's-eye review)_
- **MM-98** No step of the walkthrough counts a temple's small keys ("the last key"): they can be taken in any order, so
  it says where one is. _(the coordinator, 2026-12-26: a step said "the last" of a key already ticked)_
- **MM-99** A step that says where to find a spare small key, Stray Fairy or Skulltula sends the player to the list in
  Items that ticks each place, not to one place that may be empty by now. _(the coordinator, 2026-12-26, from a
  player's-eye review: Snowhead's hall named a key already taken)_
- **MM-103** Once a step of the walkthrough is open, the Map names every way out to a place its title or text names, at every
  spoiler level, on a device that has never seen the place too, and goes on naming it; until then the way out is a "?",
  or left out at "Only what I've found". _(the coordinator, 2026-12-26, from a player's-eye review: "Leave by the south
  gate", with every way out of South Clock Town a "?")_
- **MM-104** The way in to each temple's boss is "Exit to the boss", as in Ocarina of Time, at every spoiler level, once
  the maps have been built with this version: it never gives the name that the boss's own pin keeps back (MM-120).
  _(the coordinator, 2026-12-26, from a player's-eye review: "Exit to Goht's Lair")_
- **MM-120** Each temple's boss, and Majora, has one pin, in its lair, where the game stands it. It is ticked "Beaten"
  by the temple's cleared week event, which the Song of Time takes back as it brings the boss back; Majora leaves no
  record, so is never ticked. Its name waits, below the spoiler level "Everything", until Link is in the lair, has
  won, or holds its remains (but in a randomizer, which may hand them out anywhere). Wart, in a temple's and a shrine's own room, is an enemy's pin as any other is.
  _(the lead's sweep, 2026-12-25: no boss had a pin)_
- **MM-121** No way out is called "Exit to" the place Link is already in: one that leads to another floor than its
  pin's says "Way to" that floor, a tunnel's two mouths say "Way through", and a current, a pit or a wrong turn that puts him
  where he came in says "Turns you back". The portals out of the Moon's four trials are pinned, and an exit none of his
  steps take (the end of a boat ride, a scene or a race) isn't. _(the lead's sweep, 2026-12-25)_
- **MM-122** Nothing is pinned, and no floor drawn, for a room that only stands in for Stone Tower Temple the other
  way up: its chests are pinned on the map of the way up they are got in. _(the lead's sweep, 2026-12-25: four fairy
  chests hung over empty ground)_ Items' lists show each on that map from either way up.
- **MM-123** Each Gibdo Beneath the Well that bars a door until it is given something has a pin that says what it wants,
  held back as any find's name is, and is ticked once it has been given. _(the lead's sweep, 2026-12-25)_
- **MM-124** See-through surfaces are drawn as in OOT-122. _(the same fault, found by going through both games'
  display lists, 2026-12-25)_
- **MM-125** A sloping edge is drawn only where it is near Link's height, as OOT-123. _(with OOT-123, 2026-12-25)_
- **MM-126** Tilt gives every surface its own texture, as OOT-124. _(with OOT-124, 2026-12-26)_
- **MM-127** The white light on the floor under a hole Link fell through isn't on a detailed map, as OOT-125. _(with
  OOT-125, 2026-12-26)_
- **MM-128** Two ways out to the same place that meet have one pin, as OOT-127. Ways that lead back into the place
  itself (MM-121) each keep theirs, as they come out apart. _(with OOT-127, 2026-12-26)_
- **MM-129** The straw roof edges of South, North and East Clock Town, which Link can't stand on, aren't on the detailed
  map: nothing lies past the town or over its gates and streets. A straw roof he can stand on stays, and so do West Clock
  Town's awnings, which are what its street looks like. _(the lead's look, 2026-12-26: strips of straw round the first
  map a player sees)_
- **MM-132** A pipe or a shaft down from a floor's room is painted to its bottom, and a pit stays a hole, as OOT-132.
  _(the lead's look, 2026-12-26: Great Bay Temple's pipes were scraps in Render and whole in Outline)_
- **MM-100** Tapping an enemy or a boss on the Map says how to beat it: every name one is drawn under has a tip
  of its own on its card, once the maps have been built with this version. _(a player's-eye review, 2026-12-25: a card with a
  name and a bar and "nothing on how to beat it" was "the worst thing in the app")_
- **MM-133** A boss's card shows its picture over the tip, as OOT-130: Odolwa's, Goht's, Gyorg's, Twinmold's and Majora's,
  the mask at every stage of that fight. _(the lead's look at the Map's pictures, 2026-12-26: Goht's and Odolwa's cards had none)_
- **MM-101** A tip can be read mid-fight on a phone: at most three short sentences and 170 characters. As a card shows
  it whatever the spoiler setting, it names no place and no turn of the story. _(the lead's brief, 2026-12-25)_
- **MM-102** A tip says only what this game does. Each weapon it names is borne out by the enemy's own damage table,
  its colliders or a named piece of the game's code. One said to do nothing has no damage and no effect there, a hookshot
  said to pull has the flag for it, and an "only" leaves no other weapon that hurts. An enemy that
  dodges shots, or turns hard and soft as it moves, has a note of when its claims hold. _(the lead's brief, 2026-12-25)_
- **MM-130** As OOT-128: nothing is drawn twice, and a save not read, or one that doesn't say, draws the plain game's rows.
  _(with OOT-128, 2026-12-26)_
- **MM-134** Every step of the walkthrough names a pin on the Map, as OOT-133. The way to a new region is the gate or path
  the player leaves by, on the map they stand on, not a pin on the far side. Whoever a step names is there on all three
  days, or the step's text gives their hours; someone who moves from place to place with the day is marked in each on its day (MM-206).
  _(with OOT-133, 2026-12-26: "Leave by the south gate" named a pin in the Southern Swamp)_
- **MM-135** The wounded Zora of Great Bay Coast is on the Map only where he drifts that day, and the town's Stray Fairy
  only where it is by the hour: over the Laundry Pool by day, in East Clock Town by night. _(with MM-134, 2026-12-26)_
- **MM-136** Whoever a step names is called the same live as on the Map's pin, as OOT-135. _(with OOT-135, 2026-12-26)_
- **MM-137** Ref lists every enemy and boss as OOT-137. An enemy the Map has two names for is there once, and one the game
  places nowhere (Shabom) is not. _(with OOT-137, 2026-12-26)_
- **MM-138** The game keeps no record of an enemy met, so one is named once the player has been to a part of Termina it
  lives in, which the Song of Time doesn't undo. A boss is named as its pin on the Map is. Nothing is named on the
  title screen, nor by a record the build doesn't read. _(the lead, 2026-12-26)_
- **MM-139** Its card says where it is met, as OOT-139: a boss's lair as its temple, and a dungeon by name only where Link
  has been to it by then, the Moon and the pirates' fortress among them. The swamp and the mountains are read as they are
  once their temple is done too, as the places they are. _(with OOT-139, 2026-12-26)_
- **MM-140** Ref is the game's manual, page by page: Story, Characters, Controls, On screen, The three days, Songs, Masks, Items,
  Enemies, The way on, In temples, and Bank and smithy. All that Ref said before is on one of them.
  Songs is there from the first song and Enemies from the first part of Termina reached; the tab's name and each page's first line are as OOT-140. _(with OOT-140, 2026-12-26)_
- **MM-141** Ref's Masks and Items pages have only what Link holds, in the words of the thing's own slot, as OOT-141.
  _(with OOT-141, 2026-12-26)_
- **MM-142** Controls has a pad for Link and one for each form he can take, with what the buttons do in it. A form's pad
  isn't there until its mask is held; the Deku Scrub's is there too while Link is one, before he has the mask. _(the lead,
  2026-12-26)_
- **MM-143** Ref's On screen page, as OOT-143, on a picture of South Clock Town on the first day from the player's own
  `mm.o2r`: the sword on B, and the three-day clock with what each of its parts tells. _(with OOT-143, 2026-12-26)_
- **MM-144** Ref has a page "The way on", after Enemies, as OOT-144. Here the forms count as things owned, for Link can put
  any mask of his on. Locked doors never say "Open to you", and a block with a sun on it only for Light Arrows, for not every one
  has a beam to turn on it. What is met first in the mountains, at sea or in Ikana waits for that chapter. _(with OOT-144,
  2026-12-26)_
- **MM-145** A player on a version of 2 Ship 2 Harkinian that Mabel can't read is told which it can: the
  manifest names the version of every build of the port (4.0.2 and 5.0.1). _(the first-run trial, 2026-12-26)_
- **MM-146** 2 Ship 2 Harkinian 4.0.2 and 5.0.1 for Windows each have an entry of their own, as OOT-34: its build id, its two
  addresses from where the program is loaded, and offsets checked against what its own compiler wrote. Any other Windows
  build is never read. Enemies have their health there and a boss is marked, as on Linux (MM-35, MM-36, MM-205).
  _(the maintainer, 2026-12-26: "yes read soh on windows etc", core #719; seen in the running games that day)_
- **MM-147** 2 Ship 2 Harkinian 5.0.1 for Linux is read as 4.0.2 is, by the offsets checked against its own headers, and
  4.0.2 as before; any other build is never read. _(it is what players have: #13, 2026-12-26)_
- **MM-148** The scheduled check of OOT-31 asks about 2 Ship 2 Harkinian too, and about any port the plugin comes to read:
  5.0.0 and 5.0.1 came out with nobody told. _(#13, 2026-12-26)_
- **MM-150** The chat's questions name no boss outside the boss's own lair, as Missions doesn't (MM-18): at Great Bay Coast a
  new save was offered "Calm Great Bay & defeat Gyorg". A temple's question says the task, not the remains, which the app
  holds back until they are won, so it is there to ask while the temple is still to do. _(the lead, 2026-12-26)_
- **MM-151** Maps and icons use texture packs as 2 Ship 2 Harkinian does, as OOT-148, but that its "Use Alternate Assets" is off
  until the player turns it on, and that with no list saved (4.0.2 has none) packs go by name, in any letter case, the last
  winning. _(with OOT-148, 2026-12-26)_
- **MM-152** A damaged or lying picture in a texture pack is the game's own, as OOT-149. _(with OOT-149, 2026-12-26)_
- **MM-160** A Piece of Heart somebody gives, or a game is won for, has a mark beside whoever gives it, named by where that is
  ("Piece of Heart: Inn restroom"), never by what to do there, which its row on Items' list says. It ticks as that row does and
  opens from it. It follows the marks of the hearts that lie about, their spoiler rules and switch included. Never one mark on another: two stories at one
  grandmother are two marks. What could be had at several places (a postbox, Keaton's grass) has one, in the place its row
  names. Whoever is there only once a temple is won is marked where they are then: the frogs' choir, and the
  fisherman on his island. The Gossip Stones' has none, for it comes from whichever of
  four grottos is sung to last; the list of those without only gets shorter. _(the lead, 2026-12-26)_
- **MM-161** What no chest or person of the map stands for is marked where the game puts it: the ocarina the Skull Kid drops
  on the tower, the spot Mikau is laid to rest, where the Zora Mask is given, each Zora Egg still to take, and the three
  Magical Mushrooms. An item's Show on map opens there, or on the way in to where it is given (the inn's door for the
  letter, the Milk Bar's for the Postman's Hat). Only the sword Link starts with and the seven eggs have none.
  _(the lead, 2026-12-26)_
- **MM-162** The holes in the ground are on the Map, as OOT-161. One that is among the place's own exits is named by where it
  leads. One in ground only spring has, which the map doesn't draw, has no mark. _(with OOT-161, 2026-12-26)_
- **MM-163** A tap on a way out opens the map of the place it leads to, as OOT-162. The Pirates' Fortress inside, Beneath
  the Graveyard, Dampé's House and the Great Fairy's Fountains open too, for each map is plainly that place, and a fountain's
  own way out names where it stands; their parts don't join, so those doors say only where they go, as OOT-162's do. These
  say none: one back wherever Link came from; a way through to the same place; and a door to a grotto, Lone Peak Shrine, a ranch building or one of the Zoras' rooms, for nothing on
  the map would say which. _(core #689 and #794, on the pictures, 2026-12-27)_
- **MM-153** Each walkthrough step shows who or what it is about, as OOT-150, and a boss only as MM-184 says. _(core #731, the maintainer, 2026-12-26:
  "the rest has lots of pictures, this is just a bit of a slab of text")_
- **MM-180** Each Bombers' Notebook event still to come has Show on map, on whoever it is where they are by its hours; the
  entry says the hours, so before then the pin is where they will be. With Anju's letter in hand Kafei's goes to a postbox, then
  to his hideout. The last day's goes to Anju at the inn while Link holds what Kafei gave her, then from the Curiosity Shop's
  back room to Kafei in Ikana, into the hideout with him, and to Anju again. An event whose chain has gone wrong this cycle is
  missed, and points at nobody: the letter not posted by 11:25 AM on Day 2, Kafei's keepsake not with Anju by noon on Day 3
  once the Express Mail is in hand (till then the back room still has it to give, and the entry says so), the milk lost on the road, the Gorman race once the brothers are beaten off the wagon. The smith's waits until Link has met him. A Great
  Fairy's row goes to the way in to its temple until Link has been in it, then to the first of its fairies he hasn't caught, and
  to her fountain with all of them; the town's to the way in to the pool by day and to East Clock Town by night; a spider house's
  to its door. _(core #744, the lead, 2026-12-26; the fairies, 2026-12-27: the row opened on an Owl Statue already ticked)_
- **MM-181** Some events are where no person is listed, so the Map has a mark for each: the inn's kitchen, at the end of the walk
  Anju takes there at midnight; the room upstairs she sweeps on the last morning, only while there is
  something to give her; Cremia's wagon in the ranch's yard, only once
  the barn is defended; and the postbox emptied last, only while there is a letter to put in it. So have the ways in to
  Woodfall's temple, which rises from the lake with its doors, and to Great Bay's, where the turtle swims. _(with MM-180, 2026-12-27)_
- **MM-182** No pin a row or an event sends the player to is hidden, a "?" or named for what a level keeps back, as OOT-172.
  Nor is it one the Map ticks as done. A Stray Fairy's own row says it is one, so its mark may be a "?" still; Show on map
  goes there and never names it. _(with MM-180; core #745)_
- **MM-183** A row that is itself a "?" has no button, and a test lists which those are. _(with MM-180, 2026-12-26)_
- **MM-184** A finished temple shows its boss on Missions, and so does the fight's own step. Its title names no boss
  (MM-44), so the fight is a step of its own after the way to the big door, and is Next only while Link is in the
  lair, once the steps before it are done; there the boss's pin has its name too (MM-120). Out of it again, Next is the
  way, whose words are true for a second visit too: what the temple keeps switched is under an "if". A temple's step also says, under
  an "if", how to set again a switch the Song of Time took back whose own step stays done (Great Bay's jet, Stone Tower's
  first hanging chest), or the way round it (Woodfall's ladders: the east room's own flower lifts you). A Reveal kept from
  before the step was split opens the way, never the fight. Until then its card is a "?" below
  the spoiler level "Everything". _(the lead, 2026-12-27: all four finished temples showed the same boss key)_
- **MM-185** The Notebook's own header says the day with the time ("Day 2, 6:33 AM", "Final Night, 11:05 PM"), for every entry
  turns on it. The day stays off Missions itself (core MISSIONS-49). _(the lead, 2026-12-27, from a player's-eye review)_
- **MM-186** What Show on map opens on is in the row's own words, by its name or by what the row calls it: a temple's fountain
  has "The way in to Great Bay Temple: out at sea, off the cape behind Zora Hall" as its first step, done once Link has been in,
  and the town's says where its one fairy is by day and by night, on a file whose things are where the game put them. _(the lead, 2026-12-27: "Exit to Laundry Pool", no reason given)_
- **MM-187** The smith's row says what he waits for from the sword Link has: 100 Rupees, Gold Dust, only a night, or only a visit;
  with a sword left there, from which one it is: the first is to be collected on Day 2 and handed back with Gold Dust by the end
  of Night 2, or it is too late, and only the second is what the row gives; a build that doesn't read which says both;
  or that it is too late this cycle, and what to bring in the next. _(the lead, 2026-12-27: LATER beside words about Day 1)_
- **MM-188** Every step of the walkthrough is ticked by something in the save, or a test names why it can't be. The last fight is ticked once it
  is won, with the four Giants, the roof and the moon, and stays so after the credits and the Song of Time, where the port notes it
  (2 Ship 2 Harkinian); the cartridge keeps no note of it. Next goes through the steps in order, and stops there. _(the lead, 2026-12-27: steps stayed open for ever)_
- **MM-189** A step whose moment is passed by is ticked by what comes after it, as OOT-178: fewer Zora eggs asked for, the intro and
  first three days skipped, a statue left unstruck. What the Song of Time wipes still comes back after it. _(the lead, 2026-12-27)_
- **MM-190** The Map has a "Whole map" beside each place's own, as OOT-180: the picture of Termina the game's pause menu has.
  _(the maintainer, 2026-12-27, of the trial's pictures: "looks good")_
- **MM-191** On it is a pin for each place it marks, and it is a floor the places share, as OOT-181. _(with MM-190; core #794)_
- **MM-192** Every place with a map is at one spot of the picture, or on the list of those that aren't, with why
  (`MM_NOT_ON_WORLD_MAP`): the grottos, the Great Fairies' fountain, the two places before Termina, the Giants' and the Moon's. _(with MM-190)_
- **MM-193** The ground shown is what the save's own record of its world map says: the clouds a map of Tingle's lifts, and the
  region of a place been to, its own ground and not its neighbours' under the same clouds. The Song of Time takes neither back. A
  region is several places, so one is named only where the region can't be marked without it, or by a statue struck there
  or something had only there. Clock Town's is marked inside the Clock Tower, so it waits for a sign of him outside. A sample whose record can't be read is dropped. _(with MM-190)_
- **MM-194** In a randomizer no place is named by the save, for a statue found elsewhere warps Link past the way in: each is
  named once the app has seen him there. The ground is still the save's. _(with MM-190)_
- **MM-195** What isn't reached is as OOT-185. _(with MM-190)_
- **MM-196** A chapter's last step ticks all before it, as OOT-179: with a temple's remains held, nothing on the way to it stays open.
  _(the lead, 2026-12-27)_
- **MM-197** Each side quest's row and each Bombers' Notebook entry has a small picture before its name, as OOT-186. Kafei's own
  shows his letter, never him: what the curse made of him is for him to show. _(the maintainer, 2026-12-27)_
- **MM-198** Tapping ways out leads from South Clock Town to every place, but for a list with why each isn't, as OOT-187: the
  grottos, the ranch's buildings, the Zoras' rooms, and what only the story leads to. The turtle in Great Bay Temple, which carries
  Link back to Zora Cape, is a way out there; and the emblem that turns the Stone Tower over is one to the tower the other
  way up, from either, and says what turns it. _(the maintainer, 2026-12-27, as OOT-187)_
- **MM-199** An id stands for several of the game's scenes only when they are one place at another time, as OOT-188: the swamp, and three
  of the mountain's places, before and after their temple is won. A test lists each with why. _(the lead, 2026-12-27)_
- **MM-200** What a step can't be done without is in its needs, or a step before it always gives it; one that is used up (bombs, a
  Deku Stick, a powder keg) is in its needs whoever gave it first. A thing its words name and its needs don't is on a list with
  why. An errand a player could reach the step without is a step of its own: a Bomb Bag, from the shop in West Clock Town, comes
  before the ice in the north. It is done by the bag, which the Song of Time keeps, or by having been in the north, which a Blast Mask opens too, so nobody past it is
  sent back; the later steps that take bombs list them. _(the maintainer, 2026-12-27: "it says you need only the heros bow, NOT the bombs & nowhere does it say to go to clock
  town to get bombs")_
- **MM-201** What is used up (arrows, bombs, Bombchu, Deku Sticks and Nuts, Magic Beans, a Powder Keg) meets a step's need only with
  one or more left. The Song of Time empties them and leaves each its place on the item screen, so the Items page and the Bomb Bag's own
  step go by the place, as before. What fires or carries it (the bow, a Bomb Bag of any size) is a need of its own before it, still
  ticked with none left, so an empty quiver never reads as no bow. The Items page has no row for having some. _(the lead, 2026-12-27, after MM-200; the bow and bag, from a
  player's-eye review)_
- **MM-202** The boy in the fox mask is called that on the Map, with no picture of him, until the save says Link has met him as
  Kafei: the Bombers' Notebook has him, or Link has had the Pendant from him. _(the lead, 2026-12-27, from a player's-eye review: the
  Map named him to a player who had never spoken to him)_
- **MM-203** Once Link has been on a town's streets, the shops and houses with a door there are named on the Map and a tap opens
  each one's map, on a device that has never seen him inside, at every spoiler level: Clock Town's fourteen from any of its squares, and those of the
  swamp, the ranch, the mountains, the Gorons' shrine and the coast from theirs. The save says it from then on, and in a randomizer
  being there does. The Clock Tower's rooftop, the Bombers' Hideout and the Great Fairy's Fountain wait as before, and a test lists
  each with why. _(the maintainer, 2026-12-28: "the town map on MM, doesnt contain links that take you to the buildings room in the central
  town": every shop was a "?" until he had been in it)_
- **MM-204** "Go south to the swamp" names Termina Field's way south to the swamp, as the steps to the mountains and the coast do: in
  Clock Town Next is on the way out to the field, and in the field never on the way back into town. No step names an enemy it isn't about, as OOT-198.
  _(the lead, 2026-12-28, from a play test: in the field, South Clock Town's gate was marked)_
- **MM-205** The Map marks one thing for each thing the player fights, as OOT-200: Gyorg is one mark and his seaweed none; Twinmold's
  two worms are two, and neither their tails nor the actor that runs the fight; Odolwa's insects, Majora's shots and Igos du Ikana's head
  are none, while his two knights and Majora's four remains, each beaten by itself, have a mark each (the remains once they fight, MM-211).
  _(the lead, 2026-12-28, from a play test: Gyorg's fight showed five more of him and Twinmold's showed five worms)_
- **MM-206** Every step of the main story has a place, with nothing left out: the pirates' four eggs, each marked until it is
  bottled; the Clock Tower's rooftop for the first Song of Time; Kotake, the Goron Elder and the wounded Zora, wherever each is that day. A step
  names one pin and Show on map opens that one, so on a day its person is elsewhere the Map marks the right place, but Missions has no button.
  _(the lead, 2026-12-28, from a play test: "Bottle the pirates' four eggs" marked nothing)_
- **MM-207** A door is called what the map it opens is called, and both as the game's own title card has it where it has one (Ghost Hut,
  Milk Bar, Marine Research Lab, Tourist Information). A door that says less or more is listed with why, by a test over every way out: a boss's, which
  never names him; one to a part of a map (Kafei's Hideout); one of several ways in (Stock Pot Inn (Upstairs)). Two places that share
  one card keep names of their own (Dampé's House, Throne Room of Ikana). _(the lead, 2026-12-28, from a play test: "Ghost Hut" opened "Spirit House")_
- **MM-208** As OOT-204: the grottos' way out leads back by a tap to the map the player tapped in from. _(with OOT-204, 2026-12-28)_
- **MM-209** A thing to fetch for a later step is a step of its own, open until it is held, and the step that uses it lists it as missing until then: the hot
  spring water has "Bottle hot water at the Goron's grave", between the child and his frozen father, saying which grave, how to get up to it, that it takes a
  Goron and an empty bottle, and that the water is cold after a minute. It stands after the child, not straight after the mask, because of that minute. It
  comes back if the water cools, and never once the song is begun. A step ticked by walking in asks for nothing more there: the next one does.
  _(the maintainer, 2026-12-28, from a play: "I got stuck figuring out where the hot spring water was under the grave, no hint in game or mabel")_
- **MM-210** Next is never the door Link just came in by. In the Moon's four trials the Moon Child at the far end is marked for "Speak to the lone child",
  and the way back to the Moon is not; in the Fisherman's hut, which a step on Great Bay Coast sends Link into, the way back is not marked either. A tap on
  each still opens the map outside. In Link's trial, of two
  floors, the door up to the child's is marked on the floor Link starts on (#19). In the room a child is in, the live one stands in for its pin and
  the app marks no live person for it, so there, and in all of the Zora trial, which is one room, nothing may be marked.
  _(the lead, 2026-12-28, from a play test: each trial began with "Next: Exit to The Moon" beside Link)_
- **MM-211** The four remains in the last fight are called by their own names, each with its own picture and tip, and are on the Map only from when they fly
  off the walls to join Majora until each is beaten. _(the lead, 2026-12-28, from a play test: four more "Majora" sat on Link as the fight began)_
- **MM-212** The Deku Scrub Playground has a way out on its map, to North Clock Town, at the light that lifts Link out: an actor has it, not the ground.
  _(the lead, 2026-12-28, from a play test: the door in opened the map, and nothing led back)_
- **MM-213** The pin two steps name in the Goron Graveyard, the ghost's and then the hot water's, is on the gravestone and called "Gravestone and Hot
  Spring": the ghost is gone once he is laid to rest. A map built before this has the same pin as "Darmani's Ghost", and both steps still mark it.
  _(the lead, 2026-12-28: the water's step read "Next: Darmani's Ghost")_
- **MM-214** A mask is held, on Items, in Ref and wherever a need is ticked, once the save has it and never for the form Link is in: from the
  curse to the Song of Healing he is a Deku Scrub with no Deku Mask. What he can do already is still told: his pad (MM-142), "Open to you" on the big
  flowers (MM-144), and Clock Town's two Pieces of Heart a Deku Scrub can win ask for Deku Link, not the mask (`decode.test.ts`, `way-on.test.ts`).
  _(the lead, 2026-12-29: Items showed the Deku Mask from the curse on)_
- **MM-215** As OOT-208, over every step: Koume in the woods, the monkey's cell, the Moon's Tear, the telescope's man, the cave with the Lens of Truth, the
  tank for the eggs, the pirates' chest from the coast in and their guarded rooms, the three eggs off Pinnacle Rock, the king's throne, the grave that
  leads to the composer, the roof for the Oath to Order, and the way on through each map between two places. The fairy's step is in the
  fountain, at the Great Fairy, and turning the Stone Tower over is marked on its emblem. Out of the pirates' sewer the moat marks the ledge's door to the yard,
  not only the way back in under water. Koume, Kotake and Mikau on their other days, the telescope's man and the trials' Moon Children keep
  the mark while they are live, as OOT-208's carpenters. _(#19, 2026-12-29)_
- **MM-216** The chat is told what there is to use in the room Link stands in (core CHAT-20 to CHAT-22): the floor, big, eye and crystal switches, the
  doors a switch or a fight bars, and Snowhead's yellow and green Goron switches with the pillar and blocks they raise, each with its state now and
  what it changes in that room. A door one of those blocks stands in says so, and which pillar sinks it; one with a lock of its own (a
  key, hearts, the clock) isn't among them, as "nothing stands in it" would read as open. A pillar and a block rise and sink, so no height is said. Stone Tower's floor switches that hang from
  the ceiling say nobody can stand on them this way up. The built map holds ids and places only; the words are the pack's. A switch only the Lens of Truth shows waits until it
  has been worked. Nothing of it is drawn on the Map. _(core #1153, 2026-12-30: asked about a green switch in Snowhead, the AI made up a button)_
- **MM-217** The game's achievements are listed with RetroAchievements' own titles and descriptions, credited and dated, each with what the app
  needs to draw it: its kind, the pin or the enemy it is about, whether it is easy to miss, and for one that can't be followed, why. A title that names nothing ahead is marked
  safe to show early. The two smaller sets of the same game are left out. Not in the pack yet: it waits for the app's own list (core
  `docs/specs/achievements.md`, #1172). _(the maintainer, 2026-12-31, agreeing the feature; the lead's brief, the same day)_
- **MM-218** An achievement is followed only where the save shows all of what it asks and keeps it through the Song of Time: 69 of the 96, by the marks
  the checklists tick by. The Fierce Deity's Mask isn't one: the song takes it back until the last fight is won. The one count that the song empties is the 60 Stray Fairies of one cycle, and it says "this cycle". The Notebook's is of its 55 marks, each
  named once its person is in it. Beating the game with the Song of Time played once at most reads the save's own count of returns to the First Day, which the
  win adds one to, and so does a moon crash with 2 Ship's option to save on one, which its note says. Where the save can't tell which came first (a Heart Container or another song after the win), the row goes back and its note says so; a cartridge keeps no
  note of the win, and there nothing is said once the four remains are held. _(the lead's calls, 2026-12-31)_
- **MM-219** Three chances can be lost for good, and the save says when each is near: no Heart Container (in a boss's room, until one is taken), the Song of Time
  played once (from the first to the second), and the Bombers' Notebook won in another round (the guard has the code and Link, no longer cursed, has yet to walk out).
  The powder keg in spring has no warning: its words don't say whether one bought before counts. _(the lead's calls, 2026-12-31)_
