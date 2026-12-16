import { describe, expect, it } from "vitest";
import { MAX_SHARE, plainText, progressShareText, reportShareText, whatsAppUrl } from "@/lib/share-text";

const FACTS = [
  { label: "Finished", value: "Yes, with help" },
  { label: "Marking points shown", value: "2 of 3" },
  { label: "Hints used", value: "2" },
  { label: "Worked steps shown", value: "1" },
  { label: "Answer shown after all hints", value: "Yes" },
  { label: "Learner messages", value: "5" },
];

const report = {
  title: "Solving linear equations",
  subtitle: "Mathematics · Form 2",
  facts: FACTS,
  summary: "The learner expanded $3(x - 4)$ well and found $x = 17$ with **one** hint.",
  misconceptions: ["Wrote $3 \\times (-4)$ as $12$.", "<b>Forgot</b> to subtract $2x$ from both sides."],
  url: "https://tutor.statotec.com/tutor/linear-equations",
};

describe("plainText", () => {
  it("turns maths into words and drops HTML, markdown and LaTeX", () => {
    expect(plainText("Find $\\frac{1}{2}$ of $x^2$, then <em>check</em> **it**.")).toBe("Find 1 over 2 of x squared, then check it.");
    expect(plainText("$\\sqrt{23.04} = 4.8$")).toBe("the square root of 23.04 equals 4.8");
  });
  it("keeps money as written", () => {
    expect(plainText("So 10% of US$34 is US$3.40.")).toBe("So 10% of US$34 is US$3.40.");
    expect(plainText("It costs \\$5 and $2x + 1$.")).toBe("It costs $5 and 2x plus 1.");
  });
  it("decodes entities", () => {
    expect(plainText("a &lt; b &amp;&nbsp;c")).toBe("a < b & c");
  });
});

describe("reportShareText", () => {
  const text = reportShareText(report);
  it("has the title, the chosen facts, summary, mistakes and link", () => {
    expect(text).toContain("My AI Tutor report: Solving linear equations");
    expect(text).toContain("Marking points shown: 2 of 3");
    expect(text).toContain("Hints used: 2");
    expect(text).toContain("Answer shown after all hints: Yes");
    expect(text).not.toContain("Learner messages");
    expect(text).toContain("found x equals 17 with one hint.");
    expect(text).toContain("- Wrote 3 times negative 4 as 12.");
    expect(text).toContain("- Forgot to subtract 2x from both sides.");
    expect(text.endsWith("Question: https://tutor.statotec.com/tutor/linear-equations")).toBe(true);
  });
  it("has no HTML, LaTeX or dollar maths", () => {
    expect(text).not.toMatch(/[<>\\{}$*]/);
  });
  it("stays under the cap and keeps the link when the model writes a lot", () => {
    const long = reportShareText({ ...report, summary: "The learner tried hard. ".repeat(80), misconceptions: Array(20).fill("Mixed up $a^2$ and $2a$.") });
    expect(long.length).toBeLessThanOrEqual(MAX_SHARE);
    expect(long.endsWith(report.url)).toBe(true);
    expect(long).toContain("…");
  });
  it("leaves out an empty summary and mistakes list", () => {
    const t = reportShareText({ ...report, summary: "", misconceptions: [] });
    expect(t).not.toContain("Mistakes seen");
    expect(t.split("\n")).toHaveLength(7);
  });
});

describe("progressShareText", () => {
  const p = {
    done: [{ topic: "Percentages", subject: "Mathematics", points: 3, needed: 3, hintsUsed: 1, withHelp: false }],
    total: 21,
    points: 3,
    noHint: 0,
    streak: 1,
    url: "https://tutor.statotec.com",
  };
  it("lists totals and each finished question", () => {
    const t = progressShareText(p);
    expect(t).toContain("Questions done: 1 of 21");
    expect(t).toContain("Day in a row: 1");
    expect(t).toContain("- Percentages (Mathematics): 3/3 points, 1 hint");
    expect(t.endsWith("Try it: https://tutor.statotec.com")).toBe(true);
  });
  it("stays under the cap with every question done", () => {
    const many = Array.from({ length: 21 }, (_, i) => ({ ...p.done[0], topic: `A rather long question topic number ${i}`, withHelp: true }));
    const t = progressShareText({ ...p, done: many });
    expect(t.length).toBeLessThanOrEqual(MAX_SHARE);
    expect(t.endsWith(p.url)).toBe(true);
  });
});

describe("whatsAppUrl", () => {
  it("encodes the text", () => {
    expect(whatsAppUrl("a b\n&c")).toBe("https://wa.me/?text=a%20b%0A%26c");
  });
});
