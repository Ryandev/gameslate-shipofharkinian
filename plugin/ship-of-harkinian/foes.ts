/*
 * How to beat each enemy and boss of Ocarina of Time, by the name its map pin carries: one or two
 * sentences to read mid-fight. Ours, in our own words. What each rests on (the actor, its damage
 * table and the code that opens it) is in foe-evidence.ts, checked against the source by
 * foes.test.ts. A card shows its tip whatever the spoiler setting, so a tip names no place, no
 * person and no turn of the story, and where the game allows it more than one way.
 */
const REDEAD =
    'Its stare freezes you, then it climbs on and bites. Strike from behind with a sword or a Deku Stick; arrows and bombs do nothing, and the Sun’s Song freezes it.';
const WOLFOS =
    'Its claws guard its front and turn a Deku Nut or hookshot aside. Strike, or stun it, just after it swipes: a hit on the tail does far more.';

export const OOT_FOE_TIPS: Readonly<Record<string, string>> = {
    Stalfos:
        'Its raised shield stops everything from the front, Deku Nuts too, and it leaps the hookshot. Strike as it swings or from behind; a boomerang past the shield stuns it.',
    Poe: 'It fades out, and nothing touches it then. Turn away to draw it close: it attacks when you aren’t facing it, so spin round and strike with any weapon.',
    Octorok:
        'One hit finishes it. Its rock flies back at it off a Deku or Hylian Shield held out in front of you, but not off the Mirror Shield.',
    Wallmaster:
        'When a shadow grows round you, move: it drops, and a grab takes you back to the way in. Any weapon hurts it; a Deku Nut, boomerang or hookshot stuns it.',
    Dodongo:
        'A bomb it swallows finishes it: drop one at its mouth as it walks at you, not while it breathes in or out. Or hit the tail; its head and back are too hard.',
    Keese: 'One hit from any weapon finishes it. Shoot it from a distance, or strike as it swoops.',
    'Fire Keese':
        'It sets you alight if it touches you, so shoot it before it reaches you. One hit from any weapon finishes it.',
    'Ice Keese':
        'It freezes you if it touches you, so shoot it before it reaches you. One hit from any weapon finishes it.',
    Tektite:
        'Hold up your shield as it leaps, then strike when it lands: any weapon hurts it. A Deku Nut, boomerang or hookshot stuns it.',
    Leever: 'It comes up out of the sand and spins at you. Any weapon hurts it; a boomerang or hookshot stuns it first.',
    Peahat: 'Its spinning blades turn weapons away: hit the root underneath once it flies. Then get clear, as it blows up. The small ones it sends out break on your shield.',
    Dinolfos:
        'It leaps back from your swings, so strike straight after its own. A boomerang stuns it, but it leaps the hookshot and lands slashing.',
    Lizalfos:
        'Strike straight after it slashes, then guard; a pair of them take turns. A boomerang stuns it, but it leaps the hookshot and lands slashing.',
    'King Dodongo':
        'When he curls up and rolls, get out of his way. Your sword only counts while he is down, and a bomb thrown in as he draws breath puts him there.',
    'Queen Gohma':
        'Shoot her eye while it is red to bring her down from the ceiling. On the floor, stun her by hitting the red eye with a slingshot or Deku Nut, then use your sword.',
    'Gohma Larva':
        'Your shield knocks it back when it leaps. A Deku Nut stuns it, and any weapon hurts it.',
    Shabom: 'Pop it with a sword, a Deku Stick or the boomerang before it drifts into you. Slingshot seeds and arrows only push it away.',
    'Baby Dodongo':
        'One hit from any weapon finishes it, but then it blows up: strike and step back.',
    'Dark Link':
        'He rolls clear of arrows, bombs, Deku Nuts and the hookshot, and answers your sword with his own, so don’t trade blows. Din’s Fire gets past his guard.',
    Biri: 'A sword carries its shock back to you unless a Deku Nut has stunned it. A boomerang, Deku Stick or bomb is safe.',
    Tailpasaran:
        'Its head can’t be hurt: hit the tail. A sword or hammer gives you a shock, but the boomerang or a Deku Stick is safe. Bombs and arrows do nothing.',
    Skulltula:
        'A sword or Deku Stick only works once it turns its back. Arrows, a bomb or the hookshot hurt it from the front too; a Deku Nut or boomerang stuns it.',
    'Torch Slug':
        'Keep off its burning back. Your first sword’s plain swing does nothing, so use a jump attack, a bomb or arrows; a Deku Nut or hookshot stuns it.',
    Stinger:
        'It waits out of sight, then glides at you. Stun it as it glides with the boomerang or a Deku Nut, then strike.',
    Moblin: 'With a spear, nothing hurts it as it charges: step aside and strike from the side or behind once it stops. With a club, its blow runs straight along the ground.',
    'Phantom Ganon':
        'Shoot him with arrows as he rides out of a painting. Off his horse, knock his ball of light back with your sword, then strike while he is stunned.',
    Armos: 'A bomb breaks it at once. A small sword bounces off unless a Deku Nut or boomerang stuns it first. Beaten, it spins about and blows up: get clear.',
    'Deku Baba':
        'Stand just out of reach, let it lunge, then cut it with a sword. Stunned upright by a Deku Nut or boomerang, its cut stem leaves a Deku Stick.',
    'Mad Scrub':
        'Send its nuts back with a shield held out in front of you, or hit it while it is up. The first hit sets it running, so chase it.',
    Bari: 'A sword carries its shock back to you unless a Deku Nut or boomerang has stunned it. Beaten, it splits into smaller ones, so be ready.',
    Bubble: 'Hit its flame with your shield to put it out, then strike. On a blue one a Deku Nut, the boomerang or the hookshot does that too. Arrows and bombs work through the flame.',
    'Blade Trap':
        'It can’t be beaten. One kind shoots out when you cross its line and slides back slowly: go past then. The others never stop, so time it.',
    Beamos: 'Only bombs destroy it. A hit on the eye shuts the beam off for a moment. Get clear when it goes: it blows up.',
    Floormaster:
        'Strike it on the ground: nothing hurts it as it flies at you. Beaten, it splits into three small hands: finish them before they join up. A Deku Nut or boomerang stuns it.',
    Gibdo: REDEAD,
    ReDead: REDEAD,
    'Poe Sister':
        'Use arrows, the hookshot or a sword, but not while she spins or is faded out. If copies ring you, shoot: only one is real, and she dodges a sword.',
    Skullwalltula:
        'It knocks you off the wall. Clear it from below first with a slingshot, boomerang, arrows or the hookshot.',
    Volvagia:
        'Hit the head with your hammer as it comes up out of a hole, then use your sword while it is dazed. In the air, watch for fire and falling rocks.',
    'Flare Dancer':
        'A bomb, the hookshot or the hammer puts its fire out. Then chase the small core and strike it before it lights up again.',
    'Dead Hand':
        'Let one of the pale hands catch you and it comes. Shake free, and when it leans in to bite, hit the head with your sword; arrows do nothing.',
    'Muscle Block':
        'It can’t be beaten. The boomerang stuns it long enough to get past; touch it before then and it shocks you.',
    Barinade:
        'Cut it loose with the boomerang and clear the jellyfish round it. Then stun the body with the boomerang and strike with your sword.',
    Morpha: 'Pull the core out of the water with the hookshot and use your sword on it before it gets back in. Keep away from the edge when an arm rises.',
    Shellblade:
        'Hit the soft inside while the shell is open; shut, only fire gets through. Back off when it lunges, then strike.',
    'Big Octo':
        'Only its back is soft. Stun it with the boomerang, run round behind and use your sword; bombs and arrows do no harm.',
    Twinrova:
        'Turn one sister’s magic on the other with the Mirror Shield. Once they join, soak up three shots of the same kind, then strike while she is down.',
    'Like Like':
        'Any weapon hurts it, and the boomerang or hookshot stuns it. If it swallows you, it keeps your shield or tunic until you finish it off.',
    'Parasitic Tentacle': 'Only the boomerang hurts it. Stand back out of its reach and throw.',
    Anubis: 'As you move it moves the opposite way, so steer it into the flames in its room. Din’s Fire or a fire arrow burns it too; other hits only knock it back.',
    Ganondorf:
        'Knock his ball of light back with your sword. When it stuns him, shoot him with a light arrow, then strike with your sword while he is down.',
    'Bongo Bongo':
        'Stun both hands with arrows or the hookshot, then shoot the eye as he charges and use your sword. The Lens of Truth shows him.',
    Spike: 'Its spikes hurt you and guard it. Wait until they draw in, then hit the bare rock with your sword, arrows, a bomb or the hookshot.',
    'Iron Knuckle':
        'One swing of the axe hurts badly. Stay just out of reach, let it swing, then strike with your sword; arrows only work once its armour is off.',
    'Flying Pot': 'Hold up your shield and it breaks on it. Any hit breaks it too.',
    Freezard:
        'Don’t stand in front: it breathes ice. A fire arrow or Din’s Fire hits it hard; the Master Sword, a bomb or the hookshot works too, and plain arrows bounce off.',
    'Big Poe':
        'It races off and is gone if you are slow, so shoot it with arrows, from horseback if you can. Any weapon hurts it.',
    Ganon: 'His tail is the soft spot: get behind him and hit it. A light arrow in the face stops him for a moment. When he falls, strike the head with the Master Sword.',
    'Gerudo Thief':
        'She blocks what comes from the front, so strike as she finishes a swing. Raise your shield to her spinning slash: if it lands, you are thrown out.',
    'White Wolfos': WOLFOS,
    Wolfos: WOLFOS,
    Stalchild:
        'It is slow: let it swing, then strike. Any weapon hurts it, and it digs itself back in at sunrise.',
    Guay: 'One hit from any weapon finishes it. Shoot it down, or strike as it swoops.',
};
