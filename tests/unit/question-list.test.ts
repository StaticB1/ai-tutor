import { describe, expect, it } from "vitest";
import { groupQuestions, pickQuestion, spreadQuestions } from "@/lib/question-list";

const items = [
  { id: "m1", subject: "Mathematics", level: "Form 1" },
  { id: "m2", subject: "Mathematics", level: "Form 2" },
  { id: "m3", subject: "Mathematics", level: "Form 3" },
  { id: "s1", subject: "Combined Science", level: "Form 2" },
  { id: "p1", subject: "Physics", level: "Form 3" },
  { id: "g1", subject: "Geography", level: "Form 1" },
  { id: "h1", subject: "History", level: "Form 2" },
  { id: "e1", subject: "English Language", level: "Form 1" },
];

const order = ["Mathematics", "Combined Science", "Physics", "Geography", "History", "English Language"];

describe("groupQuestions", () => {
  it("groups in subject order and keeps each subject's question order", () => {
    const groups = groupQuestions([items[3], items[0], items[5], items[1], items[4], items[6], items[2], items[7]], order);
    expect(groups.map((group) => group.subject)).toEqual(order);
    expect(groups[0].items.map((item) => item.id)).toEqual(["m1", "m2", "m3"]);
  });
});

describe("spreadQuestions", () => {
  it("round-robins the first six through subjects in order", () => {
    const first = spreadQuestions(items, order, 6);
    expect(first.map((item) => item.id)).toEqual(["m1", "s1", "p1", "g1", "h1", "e1"]);
    expect(new Set(first.map((item) => item.subject)).size).toBe(6);
  });

  it("keeps each subject's own order and returns fewer when needed", () => {
    expect(spreadQuestions(items, order, 3).map((item) => item.id)).toEqual(["m1", "s1", "p1"]);
    expect(spreadQuestions(items.slice(0, 2), order, 6).map((item) => item.id)).toEqual(["m1", "m2"]);
  });
});

describe("pickQuestion", () => {
  it("prefers a fresh match, then an unfinished one, then the first match", () => {
    const form2 = { form: "Form 2", subject: "" };
    expect(pickQuestion(items, form2, { m2: {} }, new Set(["s1"]))?.id).toBe("h1");
    expect(pickQuestion(items, form2, { m2: {} }, new Set(["s1", "h1"]))?.id).toBe("s1");
    expect(pickQuestion(items, form2, { m2: {}, s1: {}, h1: {} }, new Set())?.id).toBe("m2");
    expect(pickQuestion(items, { form: "", subject: "Mathematics" }, { m1: {} }, new Set(["m2", "m3"]))?.id).toBe("m2");
  });

  it("matches both the form and the subject", () => {
    expect(pickQuestion(items, { form: "Form 3", subject: "Physics" })?.id).toBe("p1");
    expect(pickQuestion(items, { form: "Form 3", subject: "History" })).toBeNull();
  });
});
