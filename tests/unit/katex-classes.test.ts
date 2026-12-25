import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { currentKatexClasses } from "@/lib/katex-classes";
import { renderInline } from "@/lib/render-maths";

describe("maths in chats saved before KaTeX 0.18", () => {
  // KaTeX 0.16.47's own output for $x^2$ (HTML part).
  const saved =
    '<p>Try <span class="katex"><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.8141em;"></span><span class="mord"><span class="mord mathnormal">x</span><span class="msupsub"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.8141em;"><span style="top:-3.063em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">2</span></span></span></span></span></span></span></span></span></span></span></p>';

  it("gets the class names today's KaTeX writes", () => {
    const html = currentKatexClasses(saved);
    const today = renderInline("$x^2$");
    expect(today.endsWith(html.slice(html.indexOf('<span class="katex-html"'), -"</p>".length))).toBe(true);
  });

  it("only uses names the installed stylesheet knows", () => {
    const css = readFileSync("node_modules/katex/dist/katex.css", "utf8");
    for (const name of ["katex-base", "katex-strut", "katex-sizing"]) expect(css).toContain(`.${name}`);
  });

  it("leaves today's maths and plain text alone", () => {
    const today = renderInline("Work out $\\frac{1}{2}x^2 = \\sqrt{3}$");
    expect(currentKatexClasses(today)).toBe(today);
    expect(currentKatexClasses("<p>the base of a triangle</p>")).toBe("<p>the base of a triangle</p>");
  });
});
