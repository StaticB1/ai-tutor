// Which numbers a learner is working on. The page carries a question and its variants with new numbers;
// the saved session names the one in use.

import type { SavedSession } from "@/lib/client/store";

/** The variant the saved session is on, or the original. A saved session whose variant no longer exists cannot go on, so it is dropped. */
export function resume<T extends { item: { id: string } }>(original: T, variants: T[], saved: SavedSession | null): { current: T; saved: SavedSession | null } {
  if (!saved?.variantId) return { current: original, saved };
  const current = variants.find((v) => v.item.id === saved.variantId);
  return current ? { current, saved } : { current: original, saved: null };
}

/** The next set of new numbers: the first after the original, and round to the first again after the last. */
export function nextVariant<T extends { item: { id: string } }>(variants: T[], currentId: string): T | null {
  return variants[(variants.findIndex((v) => v.item.id === currentId) + 1) % variants.length] ?? null;
}
