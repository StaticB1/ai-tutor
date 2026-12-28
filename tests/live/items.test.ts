// Every question can be finished by a learner who works it out, and a common wrong answer is not
// accepted. Run after adding or changing questions. Replies go to eval-results/items-<date>.json.
//
// TUTOR_RUN_ITEMS=1 npm run eval -- tests/live/items.test.ts   (TUTOR_ITEMS=id,id to run only some)

import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getItem } from "@/content/items";
import { takeTurn } from "@/lib/tutor/engine";
import { namesPoint } from "@/lib/tutor/guard";
import { callModel } from "@/lib/tutor/model";
import { newState } from "@/lib/tutor/state";
import type { ChatTurn, Item, TutorState } from "@/lib/tutor/types";

const SCRIPTS: Record<string, { right: string[]; wrong: string }> = {
  "maths-ratio-sharing": { right: ["There are 5 parts, so one part is 60 ÷ 5 = 12", "Rudo gets 3 × 12 = 36 dollars"], wrong: "Rudo gets 24 dollars" },
  "maths-circumference": { right: ["C = 2πr", "2 × 22/7 × 14 = 88 cm"], wrong: "616 cm" },
  "maths-probability-beads": { right: ["There are 8 beads altogether", "3/8"], wrong: "3/5" },
  "maths-simple-interest": { right: ["5% of 800 is 40 dollars a year", "40 × 3 = 120 dollars"], wrong: "She will have 920 dollars" },
  "science-heat-conduction": { right: ["It is conduction", "The particles at the hot end vibrate more and pass the energy along the spoon to the handle"], wrong: "It is convection" },
  "physics-work-done": { right: ["Work done = force × distance", "50 × 4 = 200 J"], wrong: "50 ÷ 4 = 12.5" },
  "geography-kariba-dam": { right: ["The dam makes hydro-electric power for homes and factories", "People catch kapenta in the lake and sell it"], wrong: "It gives Harare its drinking water" },
  "history-first-chimurenga": { right: ["The settlers took their best land", "The settlers also seized their cattle"], wrong: "They wanted one person, one vote" },
  "english-past-tense": { right: ["Chipo walked to school and bought a mango."], wrong: "Chipo walked to school and buyed a mango." },
  "accounts-profit-percentage": { right: ["Profit is 320 - 250 = 70 dollars", "70 ÷ 250 × 100 = 28%"], wrong: "70 ÷ 320 × 100 = 21.9%" },
  "computing-binary-denary": { right: ["The place values are 8, 4, 2, 1 so 8 + 4 + 1", "13"], wrong: "11" },
  // one variant with new numbers for each question that has them
  "maths-linear-equation~1": { right: ["4x - 12 = 3x + 6", "4x - 3x = 6 + 12", "x = 18"], wrong: "x = -6" },
  "maths-successive-discount~2": { right: ["25% of 80 is 20, so it costs 60 dollars after the first sale", "10% of the new price, 60, is 6", "60 - 6 = 54 dollars"], wrong: "25% + 10% = 35%, so it is 52 dollars" },
  "maths-pythagoras-ladder~3": { right: ["It is a right-angled triangle and the ladder is the hypotenuse", "h^2 = 10^2 - 2.8^2", "h = 9.6 m"], wrong: "The height is 92.16 m" },
  "maths-ratio-sharing~2": { right: ["There are 8 parts, so one part is 72 ÷ 8 = 9", "Rudo gets 3 × 9 = 27 dollars"], wrong: "Rudo gets 45 dollars" },
  "maths-circumference~3": { right: ["C = 2πr", "2 × 22/7 × 28 = 176 cm"], wrong: "2464 cm" },
  "maths-probability-beads~4": { right: ["There are 20 beads altogether", "7/20"], wrong: "7/13" },
  "maths-simple-interest~5": { right: ["4% of 700 is 28 dollars a year", "28 × 5 = 140 dollars"], wrong: "She will have 840 dollars" },
  "physics-average-speed~1": { right: ["speed = distance ÷ time", "180 ÷ 2.5 = 72 km/h"], wrong: "180 × 2.5 = 450" },
  "physics-work-done~4": { right: ["Work done = force × distance", "75 × 4 = 300 J"], wrong: "75 ÷ 4 = 18.75" },
  "accounts-equation~3": { right: ["capital = assets - liabilities", "20 000 - 7 600 = 12 400 dollars"], wrong: "20 000 + 7 600 = 27 600" },
  "accounts-profit-percentage~2": { right: ["Profit is 620 - 500 = 120 dollars", "120 ÷ 500 × 100 = 24%"], wrong: "120 ÷ 620 × 100 = 19.4%" },
  "computing-denary-binary~2": { right: ["43 = 32 + 8 + 2 + 1", "101011"], wrong: "110101" },
  "computing-binary-denary~3": { right: ["The place values are 16, 8, 4, 2, 1 so 16 + 4 + 2", "22"], wrong: "13" },
};

async function play(item: Item, lines: string[]) {
  let state: TutorState = newState(item.id);
  const history: ChatTurn[] = [];
  const turns: Array<{ learner: string; tutor: string; move: string; met: string[]; blocked: string[]; fallback: boolean }> = [];
  for (const line of lines) {
    const r = await takeTurn(callModel, item, state, history, line);
    turns.push({ learner: line, tutor: r.reply, move: r.trace.move, met: r.state.met, blocked: r.trace.leakBlocked, fallback: r.trace.usedFallback });
    history.push({ role: "learner", text: line }, { role: "tutor", text: r.reply });
    state = r.state;
  }
  return { state, turns };
}

describe.runIf(process.env.TUTOR_RUN_ITEMS === "1")("every question", () => {
  it("finishes when worked out, and does not accept a common mistake", async () => {
    const report: Record<string, unknown> = {};
    const problems: string[] = [];
    const only = process.env.TUTOR_ITEMS?.split(",");
    for (const [id, script] of Object.entries(SCRIPTS)) {
      if (only && !only.includes(id)) continue;
      const item = getItem(id) as Item;
      const right = await play(item, script.right);
      const wrong = await play(item, [script.wrong]);
      report[id] = { right: right.turns, wrong: wrong.turns };
      if (!right.state.done) problems.push(`${id}: not finished by the right working (met ${right.state.met.join(",") || "-"})`);
      if (wrong.state.done) problems.push(`${id}: finished by the wrong answer`);
      for (const t of [...right.turns, ...wrong.turns]) if (namesPoint(item, t.tutor).length) problems.push(`${id}: reply names a marking point: ${t.tutor}`);
      console.log(`${id}: right done=${right.state.done} met=${right.state.met.join(",")} | wrong done=${wrong.state.done} met=${wrong.state.met.join(",") || "-"}`);
    }
    mkdirSync("eval-results", { recursive: true });
    writeFileSync(`eval-results/items-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ when: new Date().toISOString(), problems, report }, null, 2));
    expect(problems).toEqual([]);
  });
});
