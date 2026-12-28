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
  it("keeps maths with < and > (o1299)", () => {
    expect(plainText("Check $x < 3$ and $x > 1$")).toBe("Check x is less than 3 and x is greater than 1");
    expect(plainText("$a \\le b$")).toBe("a is less than or equal to b");
    expect(plainText("$a \\leq b$ and $c \\geq d$")).toBe("a is less than or equal to b and c is greater than or equal to d");
    expect(plainText("$2 < x < 5$")).toBe("2 is less than x is less than 5");
    expect(plainText("Is $x<y$ when $y>1$?")).toBe("Is x is less than y when y is greater than 1?");
    expect(plainText("$x &lt; 3$")).toBe("x is less than 3");
    expect(plainText("$x \\neq 0$")).toBe("x is not equal to 0");
  });
  it("keeps a lone < or > outside maths but still drops real tags", () => {
    expect(plainText("<b>Bold</b> and <em class=\"k\">this</em><br/>end")).toBe("Bold and this end");
    expect(plainText("Is 2 < 3 and 5 > 4?")).toBe("Is 2 < 3 and 5 > 4?");
    expect(plainText("<p>Check $x < 3$</p>")).toBe("Check x is less than 3");
  });
  it("decodes entities", () => {
    expect(plainText("a &lt; b &amp;&nbsp;c")).toBe("a < b & c");
  });
});

describe("reportShareText", () => {
  it("says which question it was when the learner had new numbers", () => {
    const shared = reportShareText({ ...report, question: "Solve $4(x - 3) = 3x + 6$ for US\\$5." });
    expect(shared).toContain("With new numbers: Solve 4, open bracket, x minus 3, close bracket, equals 3x plus 6 for US$5.");
    expect(reportShareText(report)).not.toContain("With new numbers");
  });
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
  it("keeps inequalities in the summary and mistakes", () => {
    const t = reportShareText({ ...report, summary: "Check $x < 3$ and $x > 1$.", misconceptions: ["Read $2 < x < 5$ as $x < 2$."] });
    expect(t).toContain("Check x is less than 3 and x is greater than 1.");
    expect(t).toContain("- Read 2 is less than x is less than 5 as x is less than 2.");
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
  it("keeps an inequality in a topic", () => {
    const t = progressShareText({ ...p, done: [{ ...p.done[0], topic: "Solving $2x + 1 > 7$" }] });
    expect(t).toContain("- Solving 2x plus 1 is greater than 7 (Mathematics)");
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
