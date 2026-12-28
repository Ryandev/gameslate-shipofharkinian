/*
 * One name for one place (OOT-202, MM-207): a door is called what the map it opens is called, for a player who taps it has
 * to know he came where the door said. A door not named so is here, with why.
 */

/** What a door says without its opening words: "Exit to the Deku Tree" is "Deku Tree". */
export const doorSays = (label: string): string => label.replace(/^(?:Exit|Hole) to (?:an? |the )?/, '');

const KEPT_BACK = 'the way in never names who or what waits there';
const PART_OF_IT = 'names the part of that map it leads to';
const WHICH_WAY = 'with three minutes to get out, the way on matters and the name doesn’t';
const WAY_IN = 'names which of the ways in it is';
const INSIDE = 'the map is "Inside …", as the game’s title card has it, which no door can say';

/* it keeps its words before the player has been in one (OOT-187) */
export const FOUNTAIN_HOLE = "fairy fountain > Fairy's Fountain";

/** Each door named otherwise, as "what it says > the map it opens". */
export const NAMED_OTHERWISE: Readonly<Record<'oot' | 'mm', Readonly<Record<string, string>>>> = {
    oot: {
        'Deku Tree > Inside the Deku Tree': INSIDE,
        "Jabu-Jabu's Belly > Inside Jabu-Jabu's Belly": INSIDE,
        "Ganon's Castle > Inside Ganon's Castle": INSIDE,
        "boss > Gohma's Lair": KEPT_BACK,
        "boss > King Dodongo's Lair": KEPT_BACK,
        "boss > Barinade's Lair": KEPT_BACK,
        "boss > Phantom Ganon's Lair": KEPT_BACK,
        "boss > Volvagia's Lair": KEPT_BACK,
        "boss > Morpha's Lair": KEPT_BACK,
        "boss > Twinrova's Lair": KEPT_BACK,
        "boss > Bongo Bongo's Lair": KEPT_BACK,
        "boss > Ganondorf's Chamber": KEPT_BACK,
        "Way down > Ganon's Tower Exterior": WHICH_WAY,
        "Way down > Ganon's Tower (Collapsing)": WHICH_WAY,
        "Way down > Ganon's Castle (Collapsing)": WHICH_WAY,
        "Way back up > Ganon's Tower Exterior": WHICH_WAY,
        "Way back up > Ganon's Tower (Collapsing)": WHICH_WAY,
        "Way out > Ganon's Ruins": KEPT_BACK,
        "Windmill > Windmill & Dampe's Race": PART_OF_IT,
        "grave under the Graveyard > Windmill & Dampe's Race": PART_OF_IT,
        "Talon's House > Lon Lon Ranch House & Tower": PART_OF_IT,
        'ranch tower > Lon Lon Ranch House & Tower': PART_OF_IT,
    },
    mm: {
        "boss > Odolwa's Lair": KEPT_BACK,
        "boss > Goht's Lair": KEPT_BACK,
        "boss > Gyorg's Lair": KEPT_BACK,
        "boss > Twinmold's Lair": KEPT_BACK,
        'Lone Peak Shrine > Hidden Grotto': PART_OF_IT,
        "Bombers' Hideout > Astral Observatory": PART_OF_IT,
        "Kafei's Hideout > Curiosity Shop": PART_OF_IT,
        "Monkey's Cell (Upper) > Deku King's Chamber": PART_OF_IT,
        "Romani Ranch Barn > Mama's House & Barn": PART_OF_IT,
        "Mama's House > Mama's House & Barn": PART_OF_IT,
        'Stock Pot Inn (Upstairs) > Stock Pot Inn': WAY_IN,
        'Deku Palace (Upper Ledge) > Deku Palace': WAY_IN,
        'Southern Swamp (Outer Ledge) > Southern Swamp': WAY_IN,
    },
};
