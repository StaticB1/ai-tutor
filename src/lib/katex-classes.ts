/**
 * KaTeX 0.18 put "katex-" in front of these class names. Chats saved in a learner's browser before
 * that hold maths with the old names, which today's stylesheet no longer styles, so they are renamed
 * when a saved chat is opened. HTML with today's names passes through unchanged.
 */
const RENAMED = new Set(
  "base newline strut vbox thinbox overline underline hline hdashline rule smash inner fix root sizing accent overlay stretchy sout tag".split(" "),
);

export function currentKatexClasses(html: string): string {
  if (!html.includes('class="katex"')) return html;
  return html.replace(/class="([^"]*)"/g, (_, names: string) => {
    const now = names.split(" ").map((n) => (RENAMED.has(n) ? `katex-${n}` : n));
    return `class="${now.join(" ")}"`;
  });
}
