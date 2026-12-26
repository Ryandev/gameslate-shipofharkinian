import type { Vec3 } from './map/collision.js';
import { floorTriangles, placeOf, type Triangle } from './map/floors.js';
import type { LocationMap } from './map/location.js';
import type { SceneData } from './map/scene-data.js';
import type { Batch, SceneTriangle, SceneVertex } from './scene.js';
import { facesUp } from './scene-ground.js';

/*
 * A boss's lair is a scene of its own, and Ocarina of Time's begin with the last room of the dungeon, behind
 * the boss's door: a floor to come in by, and round it only the look of a room nobody can walk. What
 * is drawn of that room off the floor is left out. Nowhere else: a hill, a moat or a far shore is off
 * the floor too, and is what the place looks like.
 */

/** how far from the floor's height its drawn ground may lie */
const NEAR_FLOOR = 60;
/** less than this, in square units, is a sliver at an edge */
const SLIVER = 1;

/**
 * The room before a boss's lair: through a door from the room Link enters the scene in, and one he could
 * enter it in himself. Undefined for any other place, and for a lair of one room.
 */
export function roomBeforeLair(map: LocationMap, { spawns, transitionActors }: SceneData): number | undefined {
    if (!map.location.map?.layers.some(l => l.landmarks?.some(p => p.id === 'boss'))) return undefined;
    const [entered, ...others] = spawns.map(s => s.room);
    return others.find(
        room => room !== entered && transitionActors.some(d => [d.front, d.back].includes(room) && [d.front, d.back].includes(entered ?? -1)),
    );
}

const placeKey = (t: SceneTriangle): string => t.v.map(placeOf).join();

/* which side of a floor's edge a place is, seen from above: more than 0 is within */
const inside = (a: Vec3, b: Vec3, p: Vec3): number => (b.z - a.z) * (p.x - a.x) - (b.x - a.x) * (p.z - a.z);

function between(p: SceneVertex, q: SceneVertex, at: number): SceneVertex {
    const mix = (k: keyof SceneVertex) => p[k] + (q[k] - p[k]) * at;
    return { x: mix('x'), y: mix('y'), z: mix('z'), s: mix('s'), t: mix('t'), r: mix('r'), g: mix('g'), b: mix('b'), a: mix('a') };
}

/* the part of a surface over one of the floor's triangles, seen from above */
function cutTo(surface: readonly SceneVertex[], [a, b, c]: Triangle): SceneVertex[] {
    const turn = Math.sign(inside(a, b, c));
    let left = [...surface];
    for (const [from, to] of [[a, b], [b, c], [c, a]] as const) {
        const side = (p: SceneVertex) => inside(from, to, p) * turn;
        left = left.flatMap((p, i) => {
            const q = left[(i + 1) % left.length] ?? p;
            const [here, next] = [side(p), side(q)];
            const crossing = here * next < 0 ? [between(p, q, here / (here - next))] : [];
            return here >= 0 ? [p, ...crossing] : crossing;
        });
    }
    return left;
}

const areaOf = ([a, b, c]: Triangle): number => Math.abs(inside(a, b, c)) / 2;

/* a triangle's height over a place */
function heightAt([a, b, c]: Triangle, p: Vec3): number {
    const whole = inside(a, b, c);
    return (inside(b, c, p) * a.y + inside(c, a, p) * b.y + inside(a, b, p) * c.y) / whole;
}

/* a surface cut to the floor at its height */
function overFloor(t: SceneTriangle, floor: readonly Triangle[]): SceneTriangle[] {
    return floor.flatMap(f => {
        const [first, ...rest] = cutTo(t.v, f);
        if (!first || Math.abs(first.y - heightAt(f, first)) > NEAR_FLOOR) return [];
        return rest.slice(1).flatMap((p, i): SceneTriangle[] => {
            const v: SceneTriangle['v'] = [first, rest[i] ?? p, p];
            return areaOf(v) > SLIVER ? [{ ...t, v }] : [];
        });
    });
}

/** A lair's batches with the room before it cut to the floor it has. `before` is that room's own. */
export function withoutRoomBefore(drawn: Batch[], before: readonly Batch[], data: SceneData): Batch[] {
    const floor = floorTriangles(data.collision);
    const known = new Set(before.flatMap(b => b.tris).map(placeKey));
    /* its walls and ceiling go too: they stand round the room as drawn, not round its floor */
    const cut = (t: SceneTriangle) => (facesUp(t.v) > 0 ? overFloor(t, floor) : []);
    return drawn
        .map(b => ({ ...b, tris: b.tris.flatMap(t => (known.has(placeKey(t)) ? cut(t) : [t])) }))
        .filter(b => b.tris.length > 0);
}
