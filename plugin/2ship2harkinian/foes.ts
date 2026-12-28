/*
 * How to beat each enemy and boss of Majora's Mask, by the name its map pin carries: one or two
 * sentences to read mid-fight. Ours, in our own words. What each rests on (the actor, its damage
 * table and the code that opens it) is in foe-evidence.ts, checked against the source by
 * foes.test.ts. A card shows its tip whatever the spoiler setting, so a tip names no place and no
 * turn of the story, and offers a mask the player may not have only "if you have it".
 */
const REDEAD =
    'Its stare freezes you, then it grabs on. Use your sword, a Deku Stick or a bomb; plain arrows do no harm. The Gibdo Mask, if you have it, keeps it off you.';
const PIRATE_LEADER =
    'Not a fight: if she sees you on her level you are thrown out, Stone Mask or not. From high above, shoot the beehive with an arrow and the bees chase her off.';

const LIVING_REMAINS =
    'It flies about and shoots at you. Your sword, Zora fins or arrows hurt it, and fire, ice or light arrows twice as much. The hookshot pulls it to you.';

export const MM_FOE_TIPS: Readonly<Record<string, string>> = {
    Gekko: 'Arrows, your sword or a Goron punch hurt it. If it rides a Snapper, flip that with a bomb or a ground pound, then shoot Gekko while it clings to the wall.',
    Octorok:
        'It ducks under if you come near, so shoot it from a distance with arrows or the hookshot. Only a Hero’s Shield sends its rock back at it.',
    Wallmaster:
        'When a shadow grows round you, move: it drops, and a grab takes you back to the way in. Your sword or arrows hurt it, the hookshot doesn’t; a Deku Nut stuns it.',
    Dodongo:
        'Hit the tail or the rump: its head and feet are too hard. Or drop a bomb at its mouth as it walks at you, not while it breathes in or out.',
    Keese: 'One hit from any weapon finishes it. Shoot it from a distance, or strike as it swoops.',
    'Fire Keese':
        'It sets you alight if it touches you, so shoot it before it reaches you. One hit from any weapon finishes it.',
    'Ice Keese':
        'It freezes you if it touches you, so shoot it before it reaches you. One hit from any weapon finishes it.',
    Tektite:
        'Hold up your shield as it leaps, then strike when it lands. Any weapon but the hookshot hurts it, and a Deku Nut stuns it.',
    Peahat: 'Its spinning blades turn weapons away: hit the root underneath once it flies. Then get clear, as it blows up. The small ones it sends out break on your shield.',
    Dinolfos:
        'Step aside when it breathes fire, and strike straight after it slashes. A Deku Nut stuns it, but it sidesteps arrows and the hookshot.',
    Shabom: 'Pop it with your sword or a Goron punch before it drifts into you. Arrows only push it away.',
    Skulltula:
        'Your sword or the hookshot only works once it turns its back. Arrows or a bomb hurt it from the front too; a Deku Nut stuns it.',
    'Death Armos':
        'Only a light arrow works: hit its mark to turn it over for about five seconds. Draw it over you while that lasts, then step clear: its slam breaks it.',
    Armos: 'Use a bomb, your sword or a Goron punch; arrows and Deku Nuts bounce off. Beaten, it spins about and blows up: get clear.',
    'Deku Baba':
        'Stand just out of reach, let it lunge, then cut it with your sword. Arrows hurt it too, and a Deku Nut stuns it; the hookshot only pulls you to it.',
    'Mad Scrub':
        'Hit it with anything while it is up out of its flower. The first hit may set it running, so shoot it or chase it down.',
    'Red Bubble':
        'Any weapon but the hookshot hurts it, flame or not. Your shield or a Deku Nut knocks it down first.',
    'Blue Bubble':
        'Don’t let its flame touch you: it jinxes your sword for a while. Shoot it, or knock it down with your shield, a Deku Nut or the hookshot.',
    Gomess: 'A light arrow drives off the bats that cover its core. Then hit the core with your sword before they come back; it can bat arrows away.',
    Beamos: 'Only a bomb or a powder keg destroys it, and then it blows up: get clear. A hit on the eye while it looks at you shuts the beam off for a moment.',
    Floormaster:
        'Use your sword, arrows or a Goron punch on the ground: nothing hurts it as it flies at you. Beaten, it splits into three small hands: finish them before they join up.',
    Gibdo: REDEAD,
    ReDead: REDEAD,
    'ReDead / Gibdo': REDEAD,
    Skullwalltula:
        'It knocks you off the wall. Clear it from below first with arrows, the hookshot or Zora fins.',
    Shellblade:
        'As a Zora, hit the soft inside with your fins or a Zora punch while the shell is open. Shut, nothing gets in; back off when it lunges.',
    'Mad Jelly & Gekko':
        'Freeze the jelly with an ice arrow, then break it with a bomb or a Goron punch. When Gekko drops out, use your sword or arrows.',
    'Mini Baba': 'One hit from any weapon finishes it once it is up, but a Deku Nut does nothing.',
    'Like Like':
        'It swallows you and eats a Hero’s Shield, so keep your distance. Arrows or your sword hurt it, and Zora fins stun it; the hookshot only pulls you to it.',
    'Iron Knuckle':
        'One swing of the axe hurts badly: stay just out of reach, let it swing, then use your sword or, stronger, a Goron punch. Arrows only work once its armour is off.',
    'Flying Pot': 'Hold up your shield and it breaks on it. Any hit breaks it too.',
    Freezard:
        'Don’t stand in front: it breathes ice. A fire arrow melts it at once; a bomb, a Goron punch or your sword works too, and plain arrows bounce off.',
    'Gerudo Pirate':
        'If she sees you, you are thrown out. An arrow from out of her sight knocks out a patrolling one for a while; the Stone Mask, if you have it, hides you from her.',
    'Aviel (Pirate Leader)': PIRATE_LEADER,
    'Pirate Leader': PIRATE_LEADER,
    Wolfos: 'Its claws guard its front and turn arrows and the hookshot aside. Strike just after it swipes: a hit on the tail does far more. A Deku Nut stuns it.',
    Stalchild:
        'Let it swing, then strike: any weapon hurts it. The Captain’s Hat, if you have it, makes it talk instead of fight.',
    Guay: 'One hit from any weapon finishes it. Shoot it down, or strike as it swoops.',
    'Blade Trap':
        'It can’t be beaten. One kind shoots out when you come near and slides back slowly; the others run on a timer. An ice arrow stops either for a while.',
    Dragonfly:
        'It shocks you with its tail. Shoot it with arrows, or strike as it comes down; the hookshot only pulls it to you.',
    Garo: 'It guards while it circles you. Wait for it to dash in and slash, then strike as it ends. A fire, ice or light arrow does more than a plain one.',
    'Garo Master':
        'He guards while he circles you. Wait for him to dash in and slash, then strike as it ends. Once beaten he blows himself up: get well away.',
    'Igos du Ikana':
        'Knock him down with arrows or your sword, then turn the light on him with the Mirror Shield before he gets up. Fire arrows burn the curtains and let light in.',
    Odolwa: 'He guards while he stands waiting. Daze him with an arrow, Zora fins or a Deku Nut as he moves or attacks, then use your sword.',
    Twinmold:
        'Aim for the tail: fire arrows hurt the blue one most, ice arrows the red one. Wearing the Giant’s Mask, use your sword on the head or the tail.',
    Gyorg: 'From the platform, shoot it in the head with arrows to stun it. Then dive in as a Zora and hit it with your fins or a Zora punch before it wakes.',
    Wart: 'Knock the bubbles off it with arrows or the hookshot. Then hit the eye with your sword or arrows while it is open.',
    'Bio Deku Baba':
        'Cut it down by hitting the lily pad it hangs from with arrows, the hookshot or Zora fins. A Deku Nut stuns the walking head; then use your sword.',
    Majora: 'Its face is hard: hit the back to stun it, then the back again. In its last form arrows and fins only stun it, so finish with your sword or a bomb.',
    "Odolwa's Remains": LIVING_REMAINS,
    "Gyorg's Remains": LIVING_REMAINS,
    "Goht's Remains": LIVING_REMAINS,
    "Twinmold's Remains": LIVING_REMAINS,
    Snapper:
        'Its shell stops everything. Flip it with a bomb or a Goron ground pound, then hit the soft side. A launch from the Deku Flower under it finishes it at once.',
    Chuchu: 'Your sword, arrows or a bomb beat it. A Goron punch or a Deku bubble only bounces off, and the hookshot only pulls it to you.',
    Desbreko:
        'As a Zora, use your fins or a Zora punch, and put up your barrier when it comes close: that hurts it too.',
    Skullfish:
        'They come in numbers. As a Zora, your barrier beats any that touch it; your fins or a Zora punch finish the rest.',
    Nejiron:
        'It rolls at you and blows up when hit. Set it off from a distance with the hookshot, Zora fins or a bomb; arrows only push it back.',
    'Bad Bat':
        'One hit from any weapon finishes it. Shoot it where it hangs, or strike as it swoops.',
    Wizzrobe:
        'Shoot it with arrows or the hookshot when it stops to cast; it can’t be hurt while it fades about. A Deku Nut clears away its copies.',
    Boe: 'One hit from any weapon finishes it, but they come in numbers. The Stone Mask, if you have it, hides you from them.',
    'Real Bombchu':
        'It runs at you and blows up. Shoot it with arrows before it gets close, or stop it with a Deku Nut. The hookshot pulls it to you, and then it goes off.',
    'Deku Guard':
        'Not a fight: if one sees you, you are thrown out. Keep behind it and out of its light; the Stone Mask, if you have it, hides you.',
    Eyegore:
        'Dodge its slam, then hit the eye while it is bent down, with arrows, the hookshot or a bomb. A sword does nothing; your shield turns its beam.',
    'Big Octo':
        'One arrow or hookshot to the soft body finishes it once it is up out of the water. Keep clear of its mouth: it sucks you in.',
    Dexihand:
        'It grabs you and throws you. Only a bomb, Zora fins or a Zora’s barrier hurts it, so throw from out of its reach.',
    Goht: 'Roll into him as a spiked Goron or catch him with a bomb to bring him down; arrows hurt him but don’t stop him. While he is down, hit him with anything you have.',
    Eeno: 'A fire arrow melts it at once. Any other blow splits a big one into three. A Goron punch does most, your sword or arrows work too, and a Deku Nut stuns it.',
    'Poe Sister':
        'Use arrows, the hookshot or your sword, but not while she spins or is faded out. If copies ring you, only one is real, and the others vanish when hit.',
    Hiploop:
        'Its mask guards it from every side. Face it and pull that off with the hookshot, or break it with a bomb or a Goron punch, then use your sword.',
    Poe: 'It fades out, and nothing touches it then. Turn away to draw it close, then strike as it attacks; the hookshot only pulls it to you.',
    'Big Poe':
        'Nothing hurts it while it spins, so wait until it stops, then use arrows or your sword. The hookshot only pulls it to you.',
    Leever: 'It comes up out of the ground and spins at you. Your sword or arrows hurt it; a Deku Nut does nothing, and the hookshot only pulls it to you.',
    'Deep Python':
        'As a Zora, wait for it to lunge out, then use your fins or a Zora punch. Your barrier hurts it too, and stops it grabbing you.',
    'Fighter Pirate':
        'She blocks swings and jumps clear of arrows, so strike as her own slash ends. A Deku Nut or Zora fins stun her. Lose, and you are thrown out.',
    'Captain Keeta':
        'Arrows stop him in his tracks but do no harm: get close and use your sword or a Goron punch.',
    Takkuri:
        'It swoops in to steal: a raised shield stops it. Any weapon hurts it, but once it holds a bottle or a sword nothing will, so beat it before then.',
};
