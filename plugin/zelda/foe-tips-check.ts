/* Test support: which names an enemy can be drawn under, and what a tip on one may not do. */

const LAST_ACTOR = 0x2b1;
/* every value an actor's label is picked by lies in the low byte or the top bits of its params */
const PARAMS = [...Array(0x100).keys(), 0x7fff, 0x8000, 0xfffe, 0xffff];

/** Every name a live enemy or an enemy's pin can carry. */
export function labelsOf(
    liveLabel: (actorId: number, params: number) => string | null,
    pinLabels: ReadonlyMap<number, string>,
): Set<string> {
    const labels = new Set(pinLabels.values());
    for (let id = 0; id <= LAST_ACTOR; id++)
        for (const params of PARAMS) {
            const label = liveLabel(id, params);
            if (label !== null) labels.add(label);
        }
    return labels;
}

/** Three lines on a phone's card, or thereabouts. */
const MAX_TIP_LENGTH = 170;
const MAX_SENTENCES = 3;
/* what would tell a player where the story goes, or where they are going */
const TELLS =
    /\b(adult|child(hood)?|seven years|future|Sheik|Nabooru|Zelda|Skull Kid|Temple|Castle|Dungeon|Tower|Moon|remains|heart container)\b/i;

/** What is wrong with a set of tips, by enemy; empty when nothing is. */
export function tipFaults(tips: Readonly<Record<string, string>>): string[] {
    return Object.entries(tips).flatMap(([label, tip]) => {
        const sentences = tip.split(/(?<=[.!?])\s+/);
        return [
            ...(tip.length > MAX_TIP_LENGTH ? [`${label}: ${tip.length} characters`] : []),
            ...(sentences.length > MAX_SENTENCES ? [`${label}: ${sentences.length} sentences`] : []),
            ...(tip.endsWith('.') ? [] : [`${label}: ends with no full stop`]),
            ...(TELLS.test(tip) ? [`${label}: tells of ${TELLS.exec(tip)?.[0]}`] : []),
        ];
    });
}
