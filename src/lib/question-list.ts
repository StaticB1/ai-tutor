export interface PickQuestionFilter {
  form: string;
  subject: string;
}

export interface QuestionGroup<T extends { subject: string }> {
  subject: string;
  items: T[];
}

/** Groups questions in the given subject order, keeping each subject's own order. */
export function groupQuestions<T extends { subject: string }>(items: readonly T[], subjectOrder: readonly string[]): QuestionGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const subject of subjectOrder) {
    if (!groups.has(subject)) groups.set(subject, []);
  }
  for (const item of items) {
    const group = groups.get(item.subject);
    if (group) group.push(item);
    else groups.set(item.subject, [item]);
  }
  return Array.from(groups, ([subject, groupItems]) => ({ subject, items: groupItems })).filter((group) => group.items.length > 0);
}

/** Takes questions round-robin through the subjects, keeping each subject's own order. */
export function spreadQuestions<T extends { subject: string }>(items: readonly T[], subjectOrder: readonly string[], limit = 6): T[] {
  const groups = groupQuestions(items, subjectOrder);
  const picked: T[] = [];
  for (let index = 0; picked.length < limit; index++) {
    let added = false;
    for (const group of groups) {
      const item = group.items[index];
      if (!item) continue;
      picked.push(item);
      added = true;
      if (picked.length === limit) break;
    }
    if (!added) break;
  }
  return picked;
}

/** Picks the first fresh match, then the first unfinished match, then the first match. */
export function pickQuestion<T extends { id: string; subject: string; level: string }>(
  items: readonly T[],
  filter: PickQuestionFilter,
  finished: Readonly<Record<string, unknown>> = {},
  started: ReadonlySet<string> = new Set<string>(),
): T | null {
  const matches = items.filter((item) => (!filter.form || item.level === filter.form) && (!filter.subject || item.subject === filter.subject));
  return (
    matches.find((item) => !finished[item.id] && !started.has(item.id)) ??
    matches.find((item) => !finished[item.id]) ??
    matches[0] ??
    null
  );
}
