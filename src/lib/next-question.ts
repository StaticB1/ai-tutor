export interface NextQuestionItem {
  id: string;
  subject: string;
  level: string;
  topic: string;
  skill?: string;
}

export interface FinishedResult {
  points: number;
  needed: number;
  hintsUsed: number;
  withHelp?: boolean;
}

export interface AttemptResult {
  points: number;
  needed: number;
  hintsUsed: number;
  withHelp: boolean;
}

export interface NextQuestion {
  id: string;
  reason: string;
}

type Bucket = "same-topic" | "same-subject-form" | "same-subject-higher" | "same-subject-lower" | "same-form" | "rest";

function topicKey(item: NextQuestionItem): string {
  return item.skill ?? item.topic;
}

function formNumber(level: string): number | null {
  const match = level.match(/\d+/);
  return match ? Number(match[0]) : null;
}

/** Finished, but with the answer shown, points missing or two or more hints: worth another go. */
export function wasMissed(result: FinishedResult | AttemptResult): boolean {
  return Boolean(result.withHelp) || result.points < result.needed || result.hintsUsed >= 2;
}

function rank(item: NextQuestionItem, current: NextQuestionItem, missed: boolean): { bucket: Bucket; rank: number; distance: number } {
  const sameSubject = item.subject === current.subject;
  const sameForm = item.level === current.level;
  const sameTopic = topicKey(item) === topicKey(current);
  const itemForm = formNumber(item.level);
  const currentForm = formNumber(current.level);
  const lower = itemForm !== null && currentForm !== null && itemForm < currentForm;
  const higher = itemForm !== null && currentForm !== null && itemForm > currentForm;

  if (missed) {
    if (sameTopic) return { bucket: "same-topic", rank: 0, distance: 0 };
    if (sameSubject && sameForm) return { bucket: "same-subject-form", rank: 1, distance: 0 };
    if (sameSubject && lower) return { bucket: "same-subject-lower", rank: 2, distance: (currentForm as number) - (itemForm as number) };
    if (sameForm) return { bucket: "same-form", rank: 3, distance: 0 };
    if (sameSubject && higher) return { bucket: "same-subject-higher", rank: 4, distance: (itemForm as number) - (currentForm as number) };
    return { bucket: "rest", rank: 5, distance: 0 };
  }

  if (sameSubject && sameForm) return { bucket: "same-subject-form", rank: 0, distance: 0 };
  if (sameSubject && higher) return { bucket: "same-subject-higher", rank: 1, distance: (itemForm as number) - (currentForm as number) };
  if (sameTopic) return { bucket: "same-topic", rank: 2, distance: 0 };
  if (sameSubject && lower) return { bucket: "same-subject-lower", rank: 3, distance: (currentForm as number) - (itemForm as number) };
  if (sameForm) return { bucket: "same-form", rank: 4, distance: 0 };
  return { bucket: "rest", rank: 5, distance: 0 };
}

function reasonFor(item: NextQuestionItem, bucket: Bucket, missed: boolean): string {
  if (bucket === "same-topic") {
    const topic = topicKey(item).toLowerCase();
    return missed ? `More practice on ${topic}, where you needed help.` : `More practice on ${topic}.`;
  }
  if (bucket === "same-subject-higher") return `A step up: ${item.level} ${item.subject}.`;
  if (bucket === "same-subject-lower") return `A step down: ${item.level} ${item.subject}.`;
  if (bucket === "same-subject-form" || bucket === "same-form") return `Another ${item.level} ${item.subject} question.`;
  return `Another ${item.subject} question.`;
}

/** Chooses the next question and gives a short, true reason for the finished panel. */
export function nextQuestion(
  items: readonly NextQuestionItem[],
  finished: Readonly<Record<string, FinishedResult>>,
  currentId: string,
  attempt: AttemptResult | null,
): NextQuestion | null {
  const current = items.find((item) => item.id === currentId);
  if (!current) return null;

  const missed = attempt ? wasMissed(attempt) : false;
  const candidates = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.id !== currentId && !finished[item.id]);

  if (candidates.length > 0) {
    const ranked = candidates
      .map(({ item, index }) => ({ item, index, ...rank(item, current, missed) }))
      .sort((a, b) => a.rank - b.rank || a.distance - b.distance || a.index - b.index);
    const best = ranked[0];
    return { id: best.item.id, reason: reasonFor(best.item, best.bucket, missed) };
  }

  const retry = items
    .map((item, index) => ({ item, index, result: finished[item.id] }))
    .filter((entry): entry is { item: NextQuestionItem; index: number; result: FinishedResult } => entry.item.id !== currentId && Boolean(entry.result) && wasMissed(entry.result as FinishedResult))
    .sort(
      (a, b) =>
        Number(Boolean(b.result.withHelp)) - Number(Boolean(a.result.withHelp)) ||
        (b.result.needed - b.result.points) - (a.result.needed - a.result.points) ||
        b.result.hintsUsed - a.result.hintsUsed ||
        a.index - b.index,
    )[0];

  return retry ? { id: retry.item.id, reason: "You needed help with this one before. Try it again." } : null;
}
