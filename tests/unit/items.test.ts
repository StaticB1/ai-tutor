import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ITEMS } from "@/content/items";
import { itemArt } from "@/lib/art";
import { renderInline } from "@/lib/render-maths";
import { mathsToWords } from "@/lib/speech-text";
import { codeLeaks } from "@/lib/tutor/guard";
import { containsAnswer, numbersIn, statesAnswer } from "@/lib/tutor/numeric";
import { newState } from "@/lib/tutor/state";
import type { Item } from "@/lib/tutor/types";

const all = ITEMS.map((i) => [i.id, i] as const);
const early = (i: Item) => [i.question, ...i.hints, ...i.workedSolution.slice(0, -1), ...i.misconceptions.map((m) => m.nudge)];

/** Answers of the December questions, worked out here from the numbers a learner reads. */
const SOLVE: Record<string, (n: number[]) => number> = {
  "maths-compound-area": ([l, w, s]) => l * (w - s) + (l - s) * s,
  "maths-mean-goals": (n) => {
    const goals: number[] = [];
    for (let i = 0; i < n.length; i += 2) goals.push(...Array<number>(n[i + 1]).fill(n[i]));
    return goals.reduce((a, b) => a + b, 0) / goals.length;
  },
  "maths-indices": ([b, p, , q, , r]) => (b ** p * b ** q) / b ** r,
  "maths-simultaneous-equations": ([a, b, c, d, e, f]) => (c * e - b * f) / (a * e - b * d),
  "maths-gradient": ([x1, y1, x2, y2]) => (y2 - y1) / (x2 - x1),
  "physics-density-stone": ([m, v1, v2]) => m / (v2 - v1),
  "physics-series-circuit": ([v, a, b]) => v / (a + b),
  "accounts-gross-profit": ([sales, open, bought, left]) => sales - (open + bought - left),
  "accounts-depreciation": ([cost, years, end, after]) => cost - ((cost - end) / years) * after,
  "computing-trace-loop": ([start, ...n]) => n.reduce((total, k) => total + (k % 2 ? k * k : k), start),
};

describe("the question list", () => {
  it("has 40 questions: 12 in Mathematics and 4 in each other subject", () => {
    const count: Record<string, number> = {};
    for (const i of ITEMS) count[i.subject] = (count[i.subject] ?? 0) + 1;
    expect(count).toEqual({ Mathematics: 12, "Combined Science": 4, Physics: 4, Geography: 4, History: 4, "English Language": 4, "Principles of Accounting": 4, "Computer Science": 4 });
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(40);
  });

  it("has a question for every subject and form but two", () => {
    const have = new Set(ITEMS.map((i) => `${i.subject}, ${i.level}`));
    const none = [...new Set(ITEMS.map((i) => i.subject))].flatMap((s) => [1, 2, 3, 4].map((f) => `${s}, Form ${f}`)).filter((k) => !have.has(k));
    expect(none).toEqual(["Combined Science, Form 4", "Physics, Form 1"]);
  });

  it.each(all)("%s: is complete, and its picture is there", (_, i) => {
    expect(i.explore).toBeTruthy();
    expect(i.hints.length).toBeGreaterThanOrEqual(2);
    expect(i.hints.length).toBeLessThanOrEqual(3);
    expect(i.misconceptions.length).toBeGreaterThan(0);
    expect(i.workedSolution.length).toBeGreaterThan(1);
    expect(i.markingPoints.filter((p) => p.answer)).toHaveLength(i.finalAnswer ? 1 : 0);
    expect(existsSync(path.join(process.cwd(), "public", itemArt(i)))).toBe(true);
  });

  it.each(all)("%s: only the last worked step states the final answer", (_, i) => {
    if (!i.finalAnswer) return;
    for (const text of early(i)) expect(containsAnswer(text, i.finalAnswer), text).toBe(false);
    expect(containsAnswer(i.workedSolution.at(-1)!, i.finalAnswer) || i.workedSolution.at(-1)!.includes("\\frac")).toBe(true);
    const said = i.finalAnswer.kind === "number" ? String(i.finalAnswer.value) : i.finalAnswer.accept[0];
    for (const permitted of ["", ...early(i)]) expect(codeLeaks(i, newState(i.id), `So it is ${said}.`, "", permitted)).toContain("final answer");
  });

  it.each(all)("%s: no give-away word stands in its question, hints or nudges", (_, i) => {
    const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
    for (const p of i.markingPoints) for (const word of p.leak ?? []) for (const text of [i.question, ...i.hints, ...i.misconceptions.map((m) => m.nudge)]) expect(norm(text)).not.toContain(norm(word));
  });
});

describe("the December questions", () => {
  it.each(Object.keys(SOLVE))("%s: the answer is right", (id) => {
    const item = ITEMS.find((i) => i.id === id)!;
    const answer = item.finalAnswer as { kind: "number"; value: number };
    expect(answer.value).toBeCloseTo(SOLVE[id](numbersIn(item.question)), 9);
  });

  it("accepts the ways a learner writes the unit, and a reason with 'like or as' in it", () => {
    const of = (id: string) => ITEMS.find((i) => i.id === id)!.finalAnswer!;
    for (const t of ["50 m^2", "50 m2", "50 m²", "50m^2", "54 - 4 = 50 square metres"]) expect(statesAnswer(t, of("maths-compound-area")), t).toBe(true);
    for (const t of ["2.7 g/cm^3", "2.7 g/cm3", "2.7g/cm³"]) expect(statesAnswer(t, of("physics-density-stone")), t).toBe(true);
    for (const t of ["5/2", "10/4", "2.5"]) expect(statesAnswer(t, of("maths-gradient")), t).toBe(true);
    for (const t of ["metaphor, because there is no like or as", "It is a metaphor. It does not use 'like' or 'as'."]) expect(statesAnswer(t, of("english-metaphor")), t).toBe(true);
    for (const t of ["Is it a metaphor or a simile?", "simile or metaphor", "like a simile or a metaphor"]) expect(statesAnswer(t, of("english-metaphor")), t).toBe(false);
  });

  it("reads units out as words", () => {
    expect(mathsToWords("12 V, 5 Ω and 1.5 A.")).toBe("12 volts, 5 ohms and 1.5 amps.");
    expect(mathsToWords("135 g in g/cm³, from 40 cm³")).toBe("135 grams in grams per cubic centimetre, from 40 centimetres cubed");
  });
});

describe("question text", () => {
  it("keeps a number with its thousands and its unit on one line", () => {
    expect(renderInline("US\\$18 000 and 40 cm³, 12 V in 2 matches")).toBe("US$18\u00a0000 and 40\u00a0cm³, 12\u00a0V in 2 matches");
    expect(renderInline("In 2024 A learner's 5 mangoes")).not.toContain("5\u00a0mangoes");
  });
});

describe("numbers in text", () => {
  it("leaves powers and quantities that are not units alone", () => {
    expect(numbersIn("3^3 = 27")).toEqual([3, 3, 27]);
    expect(numbersIn("4 m 3 cm and x^2")).toEqual([4, 3, 2]);
    expect(numbersIn("5 km 200 m")).toEqual([5, 200]);
    expect(numbersIn("m2.5")).toEqual([2.5]);
  });
});
