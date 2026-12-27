/**
 * What the sdk installed here keeps of a built map: it has no `leadsTo` yet (OOT-162, `WayOutPin`) and
 * drops it. Once it has, the tests that use this fail and it goes, with `WayOutPin`.
 */
export const asSdkKeeps = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(asSdkKeeps);
    if (value === null || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return value;
    return Object.fromEntries(
        Object.entries(value).flatMap(([k, v]) => (k === 'leadsTo' ? [] : [[k, asSdkKeeps(v)] as const])),
    );
};
