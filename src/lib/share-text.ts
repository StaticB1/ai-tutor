// Short plain-text summaries a learner can send on WhatsApp (or any app the phone offers):
// the teacher report for one question, and their progress overall. Maths becomes words, HTML and
// LaTeX are dropped, and the text stays under MAX_SHARE characters with the link always kept.
// Nothing here reaches our server: the learner picks whom to send it to.

import { mathsToWords } from "./speech-text";

export const MAX_SHARE = 1000;

/** The report facts a teacher or parent needs at a glance, in this order (labels from lib/tutor/report.ts). */
const REPORT_FACTS = ["Finished", "Marking points shown", "Hints used", "Answer shown after all hints"];

const MONEY = "\u0001";

/** Tutor or model text to plain words: no tags, no markdown, maths read out ("$x^2$" -> "x squared"). */
export function plainText(text: string): string {
  return (
    text
      .replace(/\*\*?|__|`/g, "")
      // money is not maths: keep US$3.40 and \$5 as written, so their $ never opens a maths span
      .replace(/US\\?\$/g, `US${MONEY}`)
      .replace(/\\\$/g, MONEY)
      // maths first, before any tag is stripped: "$x < 3$ and $x > 1$" must not lose "< 3$ and $x >"
      .replace(/\$\$?([^$]+)\$\$?/g, (_, m: string) => mathsToWords(`$${m.replace(/&lt;/g, "<").replace(/&gt;/g, ">")}$`))
      .replaceAll(MONEY, "$")
      // only real tags (<b>, </em>, <br/>), never a lone < or > in a sentence
      .replace(/<\/?[a-z][^<>]*>/gi, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&")
      // any LaTeX left outside a maths span
      .replace(/\\[a-zA-Z]+/g, " ")
      .replace(/[{}\\]/g, "")
      .replace(/\s+([,.?!;:])/g, "$1")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/** Joins the parts, cutting the body (never the head or the link) to fit within max characters. */
function fit(head: string[], body: string[], link: string, max = MAX_SHARE): string {
  let room = max - [...head, link].join("\n").length;
  const kept: string[] = [];
  for (const part of body) {
    const need = part.length + 1; // with its newline
    if (need <= room) {
      kept.push(part);
      room -= need;
      continue;
    }
    if (room > 40) kept.push(part.slice(0, room - 2).replace(/\s+\S*$/, "") + "…");
    break;
  }
  return [...head, ...kept, link].join("\n");
}

export interface ReportShare {
  title: string;
  subtitle: string;
  /** the question itself, when the learner had new numbers */
  question?: string;
  facts: { label: string; value: string }[];
  summary: string;
  misconceptions: string[];
  url: string;
}

export function reportShareText(r: ReportShare): string {
  const facts = REPORT_FACTS.flatMap((label) => {
    const f = r.facts.find((x) => x.label === label);
    return f ? [`${f.label}: ${f.value}`] : [];
  });
  const head = [`My AI Tutor report: ${plainText(r.title)}`, plainText(r.subtitle), ...facts];
  const body: string[] = [];
  if (r.question) body.push(`With new numbers: ${plainText(r.question)}`);
  const summary = plainText(r.summary);
  if (summary) body.push(summary);
  const mistakes = r.misconceptions.map(plainText).filter(Boolean);
  if (mistakes.length) body.push("Mistakes seen:", ...mistakes.map((m) => `- ${m}`));
  return fit(head, body, `Question: ${r.url}`);
}

export interface ProgressShare {
  done: { topic: string; subject: string; points: number; needed: number; hintsUsed: number; withHelp?: boolean }[];
  total: number;
  points: number;
  noHint: number;
  streak: number;
  url: string;
}

export function progressShareText(p: ProgressShare): string {
  const head = [
    "My AI Tutor progress",
    `Questions done: ${p.done.length} of ${p.total}`,
    `Points earned: ${p.points}`,
    `Solved without a hint: ${p.noHint}`,
    `${p.streak === 1 ? "Day" : "Days"} in a row: ${p.streak}`,
  ];
  const body = p.done.map(
    (f) =>
      `- ${plainText(f.topic)} (${f.subject}): ${f.points}/${f.needed} points, ${f.hintsUsed} ${f.hintsUsed === 1 ? "hint" : "hints"}${f.withHelp ? ", answer shown with help" : ""}`,
  );
  return fit(head, body, `Try it: ${p.url}`);
}

export function whatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Opens the phone's share sheet, or WhatsApp where there is none. Call it straight from a click:
 * the WhatsApp tab must open before any await, or the browser blocks it.
 */
export function shareText(text: string): void {
  if (typeof navigator.share === "function") {
    navigator.share({ text }).catch((e: unknown) => {
      // the learner closed the sheet: do nothing; any other failure goes to WhatsApp instead
      if (!(e instanceof DOMException && e.name === "AbortError")) window.location.href = whatsAppUrl(text);
    });
    return;
  }
  window.open(whatsAppUrl(text), "_blank", "noopener");
}
