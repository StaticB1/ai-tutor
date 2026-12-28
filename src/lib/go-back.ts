import { wasMissed, type FinishedResult } from "./next-question";

/** A finished question as the phone keeps it. `lastTryAt` is missing on results saved before it existed. */
export interface KeptResult extends FinishedResult {
  itemId: string;
  finishedAt: number;
  lastTryAt?: number;
}

const lastTry = (r: KeptResult): number => r.lastTryAt ?? r.finishedAt;

function isBetter(a: FinishedResult, b: FinishedResult): boolean {
  if (Boolean(a.withHelp) !== Boolean(b.withHelp)) return !a.withHelp;
  if (a.points !== b.points) return a.points > b.points;
  return a.hintsUsed < b.hintsUsed;
}

/** The better of two tries at a question, with the date of the latest one. */
export function keepBest<T extends KeptResult>(before: T | undefined, now: T): T {
  if (!before) return now;
  return { ...(isBetter(now, before) ? now : before), lastTryAt: lastTry(now) };
}

/** Midnight at the start of that day, by the phone's own clock. */
function startOfDay(at: number): number {
  return new Date(at).setHours(0, 0, 0, 0);
}

/** Questions to go back over, the longest-waiting first. One appears the day after its latest try, so it is a real second try. */
export function goBackList<T extends KeptResult>(finished: Readonly<Record<string, T>>, ids: readonly string[], now: number): T[] {
  const today = startOfDay(now);
  return ids
    .flatMap((id) => finished[id] ?? [])
    .filter((r) => wasMissed(r) && startOfDay(lastTry(r)) < today)
    .sort((a, b) => lastTry(a) - lastTry(b));
}

/** Why a question is on the list, in plain words. */
export function goBackReason(r: FinishedResult): string {
  if (r.withHelp) return "You needed the answer shown";
  if (r.points < r.needed) return `You earned ${r.points} of ${r.needed} points`;
  return `You used ${r.hintsUsed} hints`;
}

export function goBackLine(count: number): string {
  return `${count} ${count === 1 ? "question" : "questions"} to go back over`;
}
