import type { StepPicture } from '../zelda/step-pictures.js';

/*
 * Who or what each walkthrough step is about, for Missions' picture cards (core #731): what the player
 * knows it by on getting there, and never more than the step's own title and text tell. The pack
 * gives each step its entry as `shows` (`withStepPictures`). A temple's boss is on its fight's step, which
 * is Next only in his lair (MM-184): his remains' icon, his face, for a finished temple's small picture made a
 * dark blur of his whole body.
 */
export const STEP_PICTURES: Readonly<Record<string, readonly StepPicture[]>> = {
    reach_town: [{ icon: 'person_skull_kid' }],
    /* the Woodfall fairy's, as on its pin: the archive has no icon of the town's */
    town_fairy: [{ icon: 'stray_fairy_woodfall' }],
    town_fountain: [{ actor: 'great_fairy' }],
    bombers_code: [{ actor: 'jim' }],
    telescope: [{ actor: 'prof_shikashi' }],
    moons_tear: [{ item: 'moons_tear' }],
    town_deed: [{ actor: 'business_scrub' }],
    take_ocarina: [{ item: 'ocarina_of_time' }],
    first_song_of_time: [{ item: 'song_time' }],
    song_of_healing: [{ actor: 'happy_mask_salesman' }],
    /* the way to her: her own picture is on her healing, and her twin's looks the same */
    find_koume: [{ actor: 'monkey' }],
    koume_potion: [{ icon: 'bottle' }],
    save_koume: [{ actor: 'koume' }],
    deku_palace: [{ actor: 'deku_king' }],
    monkeys_song: [{ actor: 'monkey' }],
    song_of_soaring: [{ actor: 'kaepora_gaebora' }],
    raise_temple: [{ item: 'song_sonata' }],
    woodfall_bow: [{ actor: 'dinolfos' }],
    woodfall_boss_key: [{ item: 'boss_key' }],
    woodfall_boss_fight: [{ item: 'remains_odolwa' }],
    bomb_bag: [{ icon: 'bomb_bag' }],
    enter_mountains: [{ item: 'bombs' }],
    lens_of_truth: [{ actor: 'kaepora_gaebora' }],
    goron_mask: [{ actor: 'darmanis_ghost' }],
    crying_child: [{ actor: 'goron_elders_son' }],
    hot_spring_water: [{ item: 'hot_spring_water' }],
    frozen_elder: [{ actor: 'goron_elder' }],
    goron_lullaby: [{ item: 'song_goron_lullaby' }],
    sleeping_giant: [{ actor: 'biggoron' }],
    snowhead_fire: [{ item: 'fire_arrows' }],
    snowhead_boss_key: [{ item: 'boss_key' }],
    snowhead_boss_fight: [{ item: 'remains_goht' }],
    powder_keg: [{ item: 'powder_keg' }],
    eponas_song: [{ actor: 'romani' }],
    zora_mask: [{ actor: 'mikau' }],
    hookshot: [{ actor: 'pirate_leader' }],
    fortress_eggs: [{ item: 'zora_egg' }],
    pinnacle_eggs: [{ actor: 'deep_python' }],
    eggs_to_lab: [{ item: 'zora_egg' }],
    bossa_nova: [{ actor: 'marine_researcher' }],
    wake_turtle: [{ actor: 'lulu' }],
    great_bay_ice: [{ item: 'ice_arrows' }],
    great_bay_boss_key: [{ item: 'boss_key' }],
    great_bay_boss_fight: [{ item: 'remains_gyorg' }],
    captains_hat: [{ actor: 'captain_keeta' }],
    /* what makes them obey: one of them looks like the captain on the step before */
    song_of_storms: [{ item: 'captains_hat' }],
    garos_mask: [{ actor: 'gorman_bros' }],
    climb_canyon: [{ item: 'hookshot' }],
    ikana_spring: [{ actor: 'composer_bro' }],
    gibdo_mask: [{ actor: 'pamelas_father' }],
    mirror_shield: [{ actor: 'gibdo' }],
    elegy: [{ actor: 'igos_du_ikana' }],
    climb_stone_tower: [{ item: 'song_elegy' }],
    light_arrows: [{ item: 'light_arrows' }],
    stone_tower_boss_key: [{ item: 'boss_key' }],
    giants_mask: [{ actor: 'eyegore' }],
    stone_tower_boss_fight: [{ item: 'remains_twinmold' }],
    call_giants: [{ actor: 'giant' }],
    last_fight: [{ actor: 'majora' }],
};

/** The steps with nobody and nothing to show, and why: the map with a ring stands for them. */
export const STEPS_WITHOUT_PICTURE: Readonly<Record<string, string>> = {
    first_midnight: 'a door',
    first_roof: 'a door',
    enter_swamp: 'a way out',
    woodfall_boss: 'a door',
    snowhead_boss: 'a door',
    enter_coast: 'a way out',
    great_bay_boss: 'a temple’s water',
    turn_tower: 'a red gem',
    stone_tower_boss: 'a door',
    last_midnight: 'a clock',
    moon_field: 'the picture of a moon child is of one of the other four, in another mask',
};
