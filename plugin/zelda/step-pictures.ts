/** A picture the pack already has: an actor's (`actors/<id>`), an item's icon, or any icon by its id. */
export type StepPicture = { readonly actor: string } | { readonly item: string } | { readonly icon: string };
