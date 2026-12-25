import { describe, expect, it } from "vitest";
import { renderInline } from "@/lib/render-maths";

describe("prices in a reply", () => {
  it("keeps the words between two US$ prices as words", () => {
    expect(renderInline("What is 15% of US$40? Take it from US$40.")).toBe("What is 15% of US$40? Take it from US$40.");
  });
  it("still draws maths next to a price", () => {
    const html = renderInline("It costs US$34. Work out $0.1 \\times 34$ from US\\$34.");
    expect(html.startsWith('It costs US$34. Work out <span class="katex">')).toBe(true);
    expect(html.endsWith(" from US$34.")).toBe(true);
    expect(html).not.toContain("katex-error");
  });
  it("leaves ordinary maths alone", () => {
    expect(renderInline("Expand $3(x - 4)$.")).toContain('class="katex"');
  });
});
