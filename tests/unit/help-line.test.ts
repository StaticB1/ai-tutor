import { describe, expect, it } from "vitest";
import { ITEMS } from "@/content/items";
import { helpLine } from "@/lib/help-line";
import { publicItem } from "@/lib/tutor/catalog";
import { applyMove, canReveal, chooseMove, helpLeft } from "@/lib/tutor/engine";
import { newState } from "@/lib/tutor/state";

describe("helpLine", () => {
  it("gives the right sentence for no, one or several helps left", () => {
    expect(helpLine(0)).toBe("You have used every hint, so you can open the answer now.");
    expect(helpLine(1)).toBe("The answer opens after 1 more hint or worked step.");
    expect(helpLine(2)).toBe("The answer opens after 2 more hints or worked steps.");
    expect(helpLine(3)).toBe("The answer opens after 3 more hints or worked steps.");
  });
});

describe("help total", () => {
  it("opens the answer after exactly helpTotal helps for every item", () => {
    for (const item of ITEMS) {
      const total = publicItem(item).helpTotal;
      let state = newState(item.id);

      expect(total).toBeGreaterThan(0);
      expect(canReveal(item, state)).toBe(false);
      expect(helpLine(helpLeft(item, state))).toBe(helpLine(total));

      for (let used = 1; used <= total; used++) {
        const move = chooseMove(item, state, { met: [], misconception: null, intent: "asks_hint" });
        expect(move.kind).not.toBe("reveal");
        state = applyMove(state, move);

        const left = helpLeft(item, state);
        const expected = left === 0 ? "You have used every hint, so you can open the answer now." : left === 1 ? "The answer opens after 1 more hint or worked step." : `The answer opens after ${left} more hints or worked steps.`;
        expect(left).toBe(total - used);
        expect(canReveal(item, state)).toBe(used === total);
        expect(helpLine(left)).toBe(expected);
      }

      expect(chooseMove(item, state, { met: [], misconception: null, intent: "asks_hint" }).kind).toBe("reveal");
      expect(helpLine(helpLeft(item, state))).toBe("You have used every hint, so you can open the answer now.");
    }
  });
});
