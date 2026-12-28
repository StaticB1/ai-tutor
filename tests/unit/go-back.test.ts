import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { store, type Finished } from "@/lib/client/store";
import { goBackLine, goBackList, goBackReason, keepBest } from "@/lib/go-back";
import { progressShareText } from "@/lib/share-text";

const at = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();

function result(itemId: string, over: Partial<Finished> = {}): Finished {
  return { itemId, subject: "Mathematics", points: 3, needed: 3, hintsUsed: 0, messages: 4, withHelp: false, finishedAt: at(1), ...over };
}

const IDS = ["a", "b", "c", "d", "e", "f"];
const listed = (all: Finished[], now: number) => goBackList(Object.fromEntries(all.map((f) => [f.itemId, f])), IDS, now).map((f) => f.itemId);

describe("goBackList", () => {
  it("has questions finished with help, points missing or two or more hints, and no others", () => {
    const all = [result("a", { withHelp: true, points: 1 }), result("b", { points: 2 }), result("c", { hintsUsed: 2 }), result("d", { hintsUsed: 1 }), result("e")];
    expect(listed(all, at(5))).toEqual(["a", "b", "c"]);
    expect(listed([], at(5))).toEqual([]);
  });

  it("puts the oldest first, by the latest try", () => {
    const all = [
      result("a", { hintsUsed: 2, finishedAt: at(1), lastTryAt: at(4) }),
      result("b", { hintsUsed: 2, finishedAt: at(3) }),
      result("c", { hintsUsed: 2, finishedAt: at(2) }),
    ];
    expect(listed(all, at(9))).toEqual(["c", "b", "a"]);
  });

  it("leaves out a question the app no longer has", () => {
    expect(listed([result("gone", { withHelp: true })], at(5))).toEqual([]);
  });

  it("waits until the next day after the latest try", () => {
    const f = result("a", { hintsUsed: 3, finishedAt: at(1), lastTryAt: at(10, 23, 59) });
    expect(listed([f], at(10, 23, 59))).toEqual([]);
    expect(listed([f], at(11, 0, 0))).toEqual(["a"]);
    expect(listed([result("a", { hintsUsed: 3, finishedAt: at(10, 0, 1) })], at(10, 23, 59))).toEqual([]);
  });

  describe("on phones in different places", () => {
    const zone = process.env.TZ;
    afterEach(() => {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    });
    // 21:50 and 22:10 UTC: midnight in Harare falls between them, but not in London.
    const f = result("a", { withHelp: true, finishedAt: Date.UTC(2026, 11, 10, 21, 50) });
    const now = Date.UTC(2026, 11, 10, 22, 10);
    it.each([
      ["Africa/Harare", ["a"]],
      ["Europe/London", []],
    ])("uses the phone's own midnight: %s", (tz, expected) => {
      process.env.TZ = tz;
      expect(listed([f], now)).toEqual(expected);
    });
  });
});

describe("the words", () => {
  it("says plainly why a question is there", () => {
    expect(goBackReason(result("a", { withHelp: true, points: 1, hintsUsed: 3 }))).toBe("You needed the answer shown");
    expect(goBackReason(result("a", { hintsUsed: 2 }))).toBe("You used 2 hints");
    expect(goBackReason(result("a", { points: 2, hintsUsed: 2 }))).toBe("You earned 2 of 3 points");
  });
  it("reads correctly for one and for several", () => {
    expect(goBackLine(1)).toBe("1 question to go back over");
    expect(goBackLine(2)).toBe("2 questions to go back over");
  });
});

describe("keepBest", () => {
  const cases: [string, Partial<Finished>, Partial<Finished>][] = [
    ["not shown the answer beats shown, even with fewer points", { points: 2 }, { points: 3, withHelp: true }],
    ["more points beat fewer hints", { points: 3, hintsUsed: 3 }, { points: 2, hintsUsed: 0 }],
    ["fewer hints win when points are level", { hintsUsed: 1 }, { hintsUsed: 2 }],
  ];
  it.each(cases)("%s, whichever came first", (_, better, worse) => {
    const best = { points: 3, ...better };
    expect(keepBest(result("a", worse), result("a", { ...better, finishedAt: at(5) }))).toMatchObject({ ...best, finishedAt: at(5), lastTryAt: at(5) });
    expect(keepBest(result("a", better), result("a", { ...worse, finishedAt: at(5) }))).toMatchObject({ ...best, finishedAt: at(1), lastTryAt: at(5) });
  });
});

describe("results on the phone", () => {
  const saved = new Map<string, string>();
  beforeEach(() => {
    saved.clear();
    vi.stubGlobal("window", {
      localStorage: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) },
      dispatchEvent: () => true,
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  // Exactly what earlier versions wrote: no lastTryAt, and withHelp missing on the oldest.
  const OLD = { a: { itemId: "a", subject: "Mathematics", points: 3, needed: 3, hintsUsed: 2, messages: 5, finishedAt: at(1) } };

  it("reads results saved before the latest try was kept", () => {
    saved.set("tutor.finished.v1", JSON.stringify(OLD));
    expect(goBackList(store.finished(), IDS, at(1, 23))).toEqual([]);
    expect(goBackList(store.finished(), IDS, at(2))).toEqual([OLD.a]);
  });

  it("keeps the best result after a weaker retry, waits another day, and shares the best", () => {
    saved.set("tutor.finished.v1", JSON.stringify(OLD));
    store.markFinished(result("a", { points: 1, withHelp: true, hintsUsed: 3, finishedAt: at(5) }));
    expect(store.finished().a).toEqual({ ...OLD.a, lastTryAt: at(5) });
    expect(goBackList(store.finished(), IDS, at(5, 20))).toEqual([]);
    expect(goBackList(store.finished(), IDS, at(6))).toHaveLength(1);
    const text = progressShareText({ done: [{ ...store.finished().a, topic: "Algebra" }], total: 21, points: 3, noHint: 0, streak: 1, url: "https://example.com" });
    expect(text).toContain("- Algebra (Mathematics): 3/3 points, 2 hints");
  });

  it("takes a better retry, and the question leaves the list for good", () => {
    saved.set("tutor.finished.v1", JSON.stringify(OLD));
    store.markFinished(result("a", { hintsUsed: 1, finishedAt: at(5) }));
    expect(store.finished().a).toMatchObject({ hintsUsed: 1, finishedAt: at(5) });
    store.markFinished(result("a", { withHelp: true, points: 0, finishedAt: at(7) }));
    expect(goBackList(store.finished(), IDS, at(20))).toEqual([]);
  });

  it("leaves other questions as they were", () => {
    saved.set("tutor.finished.v1", JSON.stringify(OLD));
    store.markFinished(result("b"));
    expect(Object.keys(store.finished())).toEqual(["a", "b"]);
    expect(store.finished().a).toEqual(OLD.a);
  });
});
