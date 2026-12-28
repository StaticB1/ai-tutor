import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { getItem, getOriginal, ITEMS } from "@/content/items";
import { rebuildOriginal, splitId, VARIANT_IDS, variantsOf } from "@/content/variants";
import TutorPage from "@/app/tutor/[id]/page";
import { store, type SavedSession } from "@/lib/client/store";
import { codeLeaks } from "@/lib/tutor/guard";
import { containsAnswer, numbersIn, statesAnswer } from "@/lib/tutor/numeric";
import { newState, open, seal } from "@/lib/tutor/state";
import type { Item } from "@/lib/tutor/types";
import { nextVariant, resume } from "@/lib/variant-choice";

const all = VARIANT_IDS.flatMap((id) => variantsOf(getOriginal(id) as Item).map((v) => [v.id, v] as const));

/** The answer worked out from the numbers a learner reads in the question, by another route than the template's where there is one. */
const SOLVE: Record<string, (n: number[]) => number | string> = {
  "maths-linear-equation": ([a, b, c, d]) => {
    for (let x = -100; x <= 100; x++) if (a * (x - Math.abs(b)) === c * x + d) return x;
    throw new Error("no whole-number answer");
  },
  "maths-successive-discount": ([p, r1, r2]) => (p * (100 - r1) * (100 - r2)) / 10_000,
  "maths-pythagoras-ladder": ([l, f]) => Math.sqrt((l - f) * (l + f)),
  "maths-ratio-sharing": ([m, a, b]) => (m * b) / (a + b),
  "maths-circumference": ([r]) => (r / 7) * 44,
  "maths-probability-beads": ([r, b]) => `${r}/${r + b}`,
  "maths-simple-interest": ([p, r, t]) => (p * r * t) / 100,
  "physics-average-speed": ([d, t]) => d / t,
  "physics-work-done": ([f, d]) => f * d,
  "accounts-equation": ([a, l]) => a - l,
  "accounts-profit-percentage": ([c, s]) => (s / c - 1) * 100,
  "computing-denary-binary": ([n]) => {
    let out = "";
    for (let left = n; left > 0; left = Math.floor(left / 2)) out = (left % 2) + out;
    return out;
  },
  "computing-binary-denary": ([bits]) => String(bits).split("").reduce((v, bit) => v * 2 + Number(bit), 0),
};

/** The wrong value each mistake leads to, worked out the way a learner would get it. */
const WRONG: Record<string, Record<string, (n: number[]) => number | string>> = {
  "maths-linear-equation": { "sign-change": ([a, b, , d]) => d - a * Math.abs(b) },
  "maths-successive-discount": { "add-percentages": ([p, r1, r2]) => p * (1 - (r1 + r2) / 100) },
  "maths-pythagoras-ladder": { "no-square-root": ([l, f]) => l * l - f * f },
  "maths-ratio-sharing": { "other-share": ([m, a, b]) => (m * a) / (a + b) },
  "maths-circumference": { "uses-area": ([r]) => (22 / 7) * r * r, "forgets-two": ([r]) => (22 / 7) * r },
  "maths-probability-beads": { "red-to-blue": ([r, b]) => `${r}/${b}` },
  "maths-simple-interest": {
    "gives-total": ([p, r, t]) => p + (p * r * t) / 100,
    compound: ([p, r, t]) => {
      let total = p;
      for (let y = 0; y < t; y++) total += (total * r) / 100;
      return total - p;
    },
  },
  "physics-average-speed": { multiplies: ([d, t]) => d * t, inverts: ([d, t]) => t / d },
  "physics-work-done": { divides: ([f, d]) => f / d },
  "accounts-equation": { adds: ([a, l]) => a + l },
  "accounts-profit-percentage": { "uses-selling-price": ([c, s]) => ((s - c) / s) * 100, "gives-profit": ([c, s]) => s - c },
  "computing-denary-binary": { reversed: ([n]) => [...n.toString(2)].reverse().join("") },
  "computing-binary-denary": {
    reversed: ([bits]) => parseInt([...String(bits)].reverse().join(""), 2),
    "adds-digits": ([bits]) => [...String(bits)].filter((b) => b === "1").length,
  },
};

const given = (item: Item) => numbersIn(item.question);
const original = (item: Item) => splitId(item.id)!.original;

describe("questions with new numbers", () => {
  it("has five for each of the 13 calculation questions, and still 21 questions", () => {
    expect(VARIANT_IDS).toHaveLength(13);
    expect(all).toHaveLength(65);
    expect(ITEMS).toHaveLength(21);
    expect(Object.keys(SOLVE).sort()).toEqual([...VARIANT_IDS].sort());
  });

  it.each(VARIANT_IDS)("%s: the template rebuilds the original word for word", (id) => {
    const item = getOriginal(id) as Item;
    expect(rebuildOriginal(item)).toEqual(item);
  });

  it.each(VARIANT_IDS)("%s: every set of numbers differs from the others and the original", (id) => {
    const item = getOriginal(id) as Item;
    const set = [item, ...variantsOf(item)];
    expect(new Set(set.map((i) => i.question)).size).toBe(6);
    expect(new Set(set.map((i) => JSON.stringify(i.finalAnswer))).size).toBe(6);
  });

  it.each(all)("%s: the answer is right, and the last worked step gives it", (_, item) => {
    const answer = item.finalAnswer!;
    const solved = SOLVE[original(item)](given(item));
    if (answer.kind === "number") expect(answer.value).toBeCloseTo(solved as number, 6);
    else expect(answer.accept).toContain(solved);
    expect(statesAnswer(String(answer.kind === "number" ? answer.value : solved), answer)).toBe(true);
    expect(containsAnswer(item.workedSolution.at(-1)!, answer) || item.workedSolution.at(-1)!.includes(`\\frac{${String(solved).replace("/", "}{")}}`)).toBe(true);
    const point = item.markingPoints.find((p) => p.answer)!.text;
    expect(containsAnswer(point, answer)).toBe(true);
  });

  it.each(all)("%s: the wrong values it quotes are what those mistakes give, and none is accepted", (_, item) => {
    for (const [id, work] of Object.entries(WRONG[original(item)])) {
      const wrong = work(given(item));
      const text = item.misconceptions.find((m) => m.id === id)!.description;
      if (typeof wrong === "string") expect(text).toContain(wrong);
      else {
        const digits = id === "inverts" ? 3 : id === "uses-selling-price" ? 1 : 2;
        const quoted = numbersIn(text).some((n) => Math.abs(n - wrong) <= 0.5 * 10 ** -digits + 1e-9);
        expect(quoted, `${text} should quote ${wrong}`).toBe(true);
      }
      expect(statesAnswer(String(wrong), item.finalAnswer!)).toBe(false);
    }
  });

  it.each(all)("%s: nothing the learner sees before the end states the answer", (_, item) => {
    const early = [item.question, ...item.hints, ...item.workedSolution.slice(0, -1), ...item.misconceptions.map((m) => m.nudge)];
    for (const text of early) expect(containsAnswer(text, item.finalAnswer!), text).toBe(false);
  });

  it.each(all)("%s: the leak guard catches a reply that gives the answer, whatever hint it was allowed", (_, item) => {
    const answer = item.finalAnswer!;
    const said = answer.kind === "number" ? [String(answer.value)] : answer.accept;
    for (const permitted of ["", ...item.hints, ...item.workedSolution.slice(0, -1), ...item.misconceptions.map((m) => m.nudge)]) {
      for (const s of said) expect(codeLeaks(item, newState(item.id), `So the answer is ${s}.`, "", permitted)).toContain("final answer");
    }
  });

  it.each(all)("%s: keeps the original's marks, points, picture and amount of help, and leaves no gap in the text", (_, item) => {
    const from = getOriginal(original(item)) as Item;
    for (const k of ["subject", "level", "topic", "marks", "art", "explore", "skill"] as const) expect(item[k]).toBe(from[k]);
    for (const k of ["markingPoints", "misconceptions"] as const) expect(item[k].map((p) => p.id)).toEqual(from[k].map((p) => p.id));
    expect(item.hints).toHaveLength(from.hints.length);
    expect(item.workedSolution).toHaveLength(from.workedSolution.length);
    expect(JSON.stringify(item)).not.toMatch(/undefined|NaN|Infinity|\d\.\d{5,}/);
  });
});

describe("finding a variant by its id", () => {
  it("resolves ~1 to ~5 and carries it through a signed session", () => {
    const item = getItem("maths-linear-equation~3")!;
    expect(item.id).toBe("maths-linear-equation~3");
    expect(getItem(open(seal(newState(item.id)))!.itemId)).toEqual(item);
  });

  it.each(["~0", "~6", "~x", "~", "~01", "~1~1", "~1 ", "~-1", "~1.0"])("refuses maths-linear-equation%s", (suffix) => {
    expect(getItem(`maths-linear-equation${suffix}`)).toBeUndefined();
  });

  it("refuses a suffix on a question without new numbers, and on names that are not questions", () => {
    for (const id of ["english-past-tense~1", "constructor~1", "toString~1", "__proto__~1", "nothing~1"]) expect(getItem(id)).toBeUndefined();
  });

  it("answers 404 from the turn route and the voice for an unknown suffix", async () => {
    const { POST } = await import("@/app/api/turn/route");
    const { GET } = await import("@/app/api/speak/route");
    for (const suffix of ["~0", "~6", "~x"]) {
      const res = await POST(new Request("http://x/api/turn", { method: "POST", body: JSON.stringify({ itemId: `physics-work-done${suffix}`, message: "hello" }) }));
      expect(res.status).toBe(404);
      expect((await GET(new Request(`http://x/api/speak?line=open-physics-work-done${suffix}`))).status).toBe(404);
    }
    // a real one is found: with no voice set up it answers "use the phone's voice"
    expect((await GET(new Request("http://x/api/speak?line=open-physics-work-done~2"))).status).toBe(204);
  });
});

describe("the question page", () => {
  const props = async (id: string) => ((await TutorPage({ params: Promise.resolve({ id }) })) as ReactElement<Record<string, unknown>>).props;

  it.each(VARIANT_IDS)("%s: sends the browser nothing hidden", async (id) => {
    const p = (await props(id)) as { item: object; variants: { item: object; questionHtml: string }[] };
    expect(p.variants).toHaveLength(5);
    const allowed = ["art", "helpTotal", "id", "level", "marks", "pointsNeeded", "question", "subject", "topic"];
    for (const i of [p.item, ...p.variants.map((v) => v.item)]) expect(Object.keys(i).sort()).toEqual(allowed);
    for (const v of p.variants) expect(Object.keys(v).sort()).toEqual(["item", "questionHtml"]);
    const sent = JSON.stringify(p);
    const texts = (i: Item) => [...i.markingPoints.map((m) => m.text), ...i.workedSolution, ...i.misconceptions.flatMap((m) => [m.description, m.nudge]), ...i.hints];
    for (const i of [getOriginal(id) as Item, ...variantsOf(getOriginal(id) as Item)]) {
      for (const t of texts(i)) expect(sent).not.toContain(JSON.stringify(t).slice(1, -1));
    }
  });

  it("offers no new numbers where there are none, and has no page of its own for a variant", async () => {
    expect((await props("english-past-tense")).variants).toEqual([]);
    await expect(props("maths-linear-equation~1")).rejects.toThrow();
  });
});

describe("the saved session", () => {
  const shown = (id: string) => ({ item: { id } });
  const original = shown("q");
  const variants = [1, 2, 3, 4, 5].map((n) => shown(`q~${n}`));
  // as written before there were variants: no variantId
  const old: SavedSession = {
    itemId: "q",
    lines: [{ role: "learner", text: "3x - 12" }],
    token: "t",
    progress: { met: 1, needed: 3 },
    hints: { used: 0, total: 2 },
    solution: null,
    updatedAt: 1,
  };
  afterEach(() => vi.unstubAllGlobals());

  it("opens a session saved before there were variants, on the original numbers", () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => JSON.stringify(old) } });
    const saved = store.session("q");
    expect(saved).toEqual(old);
    expect(resume(original, variants, saved)).toEqual({ current: original, saved: old });
    expect(resume(original, variants, null)).toEqual({ current: original, saved: null });
  });

  it("goes on with the numbers it was on, and starts afresh if they are gone", () => {
    const on3 = { ...old, variantId: "q~3" };
    expect(resume(original, variants, on3)).toEqual({ current: variants[2], saved: on3 });
    expect(resume(original, variants, { ...old, variantId: "q~9" })).toEqual({ current: original, saved: null });
  });

  it("offers the five in turn, then the first again", () => {
    const seen: string[] = [];
    for (let id = "q", i = 0; i < 6; i++) seen.push((id = nextVariant(variants, id)!.item.id));
    expect(seen).toEqual(["q~1", "q~2", "q~3", "q~4", "q~5", "q~1"]);
    expect(nextVariant([], "q")).toBeNull();
  });
});

describe("real-life cards", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("searches once for a question and all its variants", async () => {
    vi.stubEnv("TAVILY_API_KEY", "test");
    vi.stubEnv("TUTOR_API_KEY", "test");
    let searches = 0;
    const url = "https://www.bbc.co.uk/bitesize/a";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (to: string | URL) => {
        if (String(to).includes("tavily")) {
          searches++;
          return Response.json({ results: [{ title: "Work", url, content: "Lifting loads." }] });
        }
        return Response.json({ choices: [{ message: { content: JSON.stringify({ cards: [{ title: "Lifting", text: "Cranes lift loads.", url }] }) } }], usage: {} });
      }),
    );
    const { POST } = await import("@/app/api/explore/route");
    const ask = (id: string) => POST(new Request("http://x/api/explore", { method: "POST", body: JSON.stringify({ token: seal({ ...newState(id), revealed: true, done: true }) }) }));
    const ids = ["physics-work-done~2", "physics-work-done", "physics-work-done~5"];
    const cached = [];
    for (const id of ids) cached.push((await (await ask(id)).json()).cached);
    expect(cached).toEqual([false, true, true]);
    expect(searches).toBe(1);
  });
});
