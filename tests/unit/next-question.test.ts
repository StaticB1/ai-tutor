import { describe, expect, it } from "vitest";
import { nextQuestion, type AttemptResult, type FinishedResult, type NextQuestionItem } from "@/lib/next-question";

function item(id: string, subject: string, level: string, topic: string, skill?: string): NextQuestionItem {
  return { id, subject, level, topic, ...(skill ? { skill } : {}) };
}

const missed: AttemptResult = { points: 1, needed: 3, hintsUsed: 0, withHelp: false };
const notMissed: AttemptResult = { points: 3, needed: 3, hintsUsed: 0, withHelp: false };

function order(items: NextQuestionItem[], currentId: string, attempt: AttemptResult | null): string[] {
  const finished: Record<string, FinishedResult> = {};
  const ids: string[] = [];
  while (true) {
    const next = nextQuestion(items, finished, currentId, attempt);
    if (!next) break;
    ids.push(next.id);
    finished[next.id] = { points: 3, needed: 3, hintsUsed: 0, withHelp: false };
  }
  return ids;
}

describe("nextQuestion when the attempt was missed", () => {
  const items = [
    item("current", "Mathematics", "Form 3", "Algebra", "Percentages"),
    item("topic", "Principles of Accounting", "Form 1", "Profit and loss", "Percentages"),
    item("subject-form", "Mathematics", "Form 3", "Geometry"),
    item("lower-far", "Mathematics", "Form 1", "Ratio"),
    item("lower-near", "Mathematics", "Form 2", "Circles"),
    item("same-form", "Combined Science", "Form 3", "Heat transfer"),
    item("higher", "Mathematics", "Form 4", "Pythagoras' theorem"),
    item("rest", "History", "Form 2", "Great Zimbabwe"),
  ];

  it("follows the missed order and uses skill for the same topic", () => {
    expect(order(items, "current", missed)).toEqual(["topic", "subject-form", "lower-near", "lower-far", "same-form", "higher", "rest"]);
    expect(nextQuestion(items, {}, "current", missed)).toEqual({ id: "topic", reason: "More practice on percentages, where you needed help." });
  });

  it("treats two hints or a reveal as missed", () => {
    expect(nextQuestion(items, {}, "current", { ...notMissed, hintsUsed: 2 })?.id).toBe("topic");
    expect(nextQuestion(items, {}, "current", { ...notMissed, withHelp: true })?.id).toBe("topic");
  });

  it("uses the topic when neither item has a skill", () => {
    const plain = [
      item("current", "Mathematics", "Form 2", "Algebra"),
      item("same-topic", "History", "Form 1", "Algebra"),
      item("same-subject", "Mathematics", "Form 3", "Geometry"),
    ];
    expect(nextQuestion(plain, {}, "current", missed)?.id).toBe("same-topic");
  });
});

describe("nextQuestion when the attempt was not missed", () => {
  const items = [
    item("current", "Mathematics", "Form 2", "Algebra", "Percentages"),
    item("subject-form", "Mathematics", "Form 2", "Geometry"),
    item("higher-far", "Mathematics", "Form 4", "Pythagoras' theorem"),
    item("higher-near", "Mathematics", "Form 3", "Probability"),
    item("topic", "Principles of Accounting", "Form 1", "Profit and loss", "Percentages"),
    item("lower", "Mathematics", "Form 1", "Ratio"),
    item("same-form", "Combined Science", "Form 2", "Heat transfer"),
    item("rest", "History", "Form 3", "The First Chimurenga"),
  ];

  it("follows the not-missed order and chooses the nearest higher form", () => {
    expect(order(items, "current", notMissed)).toEqual(["subject-form", "higher-near", "higher-far", "topic", "lower", "same-form", "rest"]);
    expect(nextQuestion(items, {}, "current", notMissed)).toEqual({ id: "subject-form", reason: "Another Form 2 Mathematics question." });
  });

  it("gives a true reason for a step up", () => {
    const withoutSameForm = items.filter((entry) => entry.id !== "subject-form");
    expect(nextQuestion(withoutSameForm, {}, "current", notMissed)).toEqual({ id: "higher-near", reason: "A step up: Form 3 Mathematics." });
  });
});

describe("nextQuestion fallback", () => {
  const items = [
    item("current", "Mathematics", "Form 2", "Algebra"),
    item("with-help", "Mathematics", "Form 3", "Geometry"),
    item("most-missed", "Combined Science", "Form 2", "Photosynthesis"),
    item("hints-missed", "History", "Form 2", "Great Zimbabwe"),
    item("clean", "Geography", "Form 2", "Land degradation"),
  ];
  const finished: Record<string, FinishedResult> = {
    current: { points: 3, needed: 3, hintsUsed: 0 },
    "with-help": { points: 3, needed: 3, hintsUsed: 0, withHelp: true },
    "most-missed": { points: 0, needed: 4, hintsUsed: 1 },
    "hints-missed": { points: 4, needed: 4, hintsUsed: 3 },
    clean: { points: 4, needed: 4, hintsUsed: 0 },
  };

  it("offers a missed question to try again when nothing is unfinished", () => {
    expect(nextQuestion(items, finished, "current", null)).toEqual({ id: "with-help", reason: "You needed help with this one before. Try it again." });

    const withoutWithHelp = { ...finished, "with-help": { points: 3, needed: 3, hintsUsed: 0 } };
    expect(nextQuestion(items, withoutWithHelp, "current", null)?.id).toBe("most-missed");
  });

  it("returns null when every other question was done cleanly", () => {
    const clean = { ...finished, "with-help": finished.clean, "most-missed": finished.clean, "hints-missed": finished.clean };
    expect(nextQuestion(items, clean, "current", null)).toBeNull();
  });
});
