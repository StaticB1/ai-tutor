import { ITEMS } from "@/content/items";
import { helpLeft, needed } from "./engine";
import type { Item, PublicItem } from "./types";
import { itemArt } from "@/lib/art";

/** The only view of an item that reaches the browser before the learner has finished it. */
export function publicItem(item: Item): PublicItem {
  return {
    id: item.id,
    art: itemArt(item),
    subject: item.subject,
    level: item.level,
    topic: item.topic,
    question: item.question,
    marks: item.marks,
    pointsNeeded: needed(item),
    helpTotal: helpLeft(item, { hintLevel: 0, stepsShown: 0 }),
  };
}

export function subjects(): string[] {
  return Array.from(new Set(ITEMS.map((i) => i.subject)));
}
