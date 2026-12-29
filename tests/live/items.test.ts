// Every question can be finished by a learner who works it out, and a common wrong answer is not
// accepted. Run after adding or changing questions. Replies go to eval-results/items-<date>.json.
//
// TUTOR_RUN_ITEMS=1 npm run eval -- tests/live/items.test.ts   (TUTOR_ITEMS=id,id to run only some;
// TUTOR_EVAL_PART=name names the file, so parts can go side by side)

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
  "maths-compound-area": { right: ["The whole garden is 9 × 6 = 54 square metres", "The tank takes 2 × 2 = 4 square metres", "54 - 4 = 50 m^2"], wrong: "54 + 4 = 58" },
  "maths-mean-goals": { right: ["0 + 3 + 8 + 3 = 14 goals", "They played 2 + 3 + 4 + 1 = 10 matches", "14 ÷ 10 = 1.4"], wrong: "0 + 1 + 2 + 3 = 6 and 6 ÷ 4 = 1.5" },
  "maths-indices": { right: ["3^5 × 3^2 = 3^7", "3^7 ÷ 3^4 = 3^3", "3 × 3 × 3 = 27"], wrong: "3^10 ÷ 3^4 = 3^6 = 729" },
  "maths-simultaneous-equations": { right: ["2p + 3d = 5.40 and 4p + d = 6.80", "Double the first: 4p + 6d = 10.80, subtract the second: 5d = 4.00 so d = 0.80", "2p = 5.40 - 2.40 = 3.00 so a pie costs 1.50"], wrong: "0.80 dollars" },
  "maths-gradient": { right: ["The change in y is 13 - 3 = 10", "The change in x is 3 - (-1) = 4", "10 ÷ 4 = 2.5"], wrong: "4 ÷ 10 = 0.4" },
  "science-separating-salt": { right: ["Put the mixture in water and stir so the salt dissolves but the sand does not", "Pour it through filter paper, the sand stays behind and the salty water goes through", "Heat the salty water until the water evaporates and the salt is left"], wrong: "Put the dry sand and salt through a sieve and the salt comes out clean" },
  "science-exercise-breathing": { right: ["Her muscles need more energy so the cells respire faster", "The cells need more oxygen so she breathes in more", "She also has to get rid of the extra carbon dioxide they make"], wrong: "Because she is tired and hot" },
  "physics-density-stone": { right: ["The volume of the stone is 90 - 40 = 50", "density = mass ÷ volume", "135 ÷ 50 = 2.7 g/cm^3"], wrong: "135 ÷ 90 = 1.5" },
  "physics-series-circuit": { right: ["The total resistance is 5 + 3 = 8 ohms", "I = V ÷ R", "12 ÷ 8 = 1.5 A"], wrong: "12 ÷ 5 = 2.4 A" },
  "geography-weather-instruments": { right: ["Rainfall is measured with a rain gauge", "Air pressure with a barometer", "Wind speed with an anemometer"], wrong: "Rain gauge, barometer and wind vane" },
  "geography-rural-urban-migration": { right: ["There are not enough strong people to plough, so less food is grown", "Only old people and children are left and nobody looks after them"], wrong: "The towns get overcrowded and there are not enough houses" },
  "history-mutapa-state": { right: ["They controlled the gold and ivory trade and taxed the traders", "The chiefs under them had to pay tribute"], wrong: "They built the stone walls of Great Zimbabwe" },
  "history-land-apportionment": { right: ["Africans were not allowed to buy land except in the Native Purchase Areas", "The reserves got overcrowded and the soil was finished"], wrong: "The Pioneer Column came in 1890 and took their cattle" },
  "english-metaphor": { right: ["It is a metaphor because it says the bus rank was a beehive without using like or as", "It tells us the rank was very crowded and noisy, with people moving everywhere like bees"], wrong: "It is a simile" },
  "english-reported-speech": { right: ["The boy said that he was visiting his grandmother the next day."], wrong: "The boy said that he is visiting his grandmother tomorrow." },
  "accounts-gross-profit": { right: ["Cost of goods sold is 150 + 600 - 200 = 550 dollars", "Gross profit = sales - cost of goods sold", "900 - 550 = 350 dollars"], wrong: "900 - 600 = 300 dollars" },
  "accounts-depreciation": { right: ["18 000 - 2 000 = 16 000 dollars to write off", "16 000 ÷ 5 = 3 200 dollars a year", "18 000 - 6 400 = 11 600 dollars"], wrong: "18 000 ÷ 5 = 3 600 a year so 18 000 - 7 200 = 10 800" },
  "computing-input-output": { right: ["The barcode scanner is input and the receipt printer is output", "The touch screen is both because it shows the prices and also takes in what you press"], wrong: "The scanner is input, the printer is output and the touch screen is output because it is a screen" },
  "computing-trace-loop": { right: ["n = 1 is odd so total is 1, n = 2 is even so total is 1 + 2 = 3", "n = 3: 3 + 9 = 12, n = 4: 12 + 4 = 16", "n = 5: 16 + 25 = 41"], wrong: "1 + 4 + 9 + 16 + 25 = 55" },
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
    writeFileSync(`eval-results/items-${new Date().toISOString().slice(0, 10)}${process.env.TUTOR_EVAL_PART ? `-${process.env.TUTOR_EVAL_PART}` : ""}.json`, JSON.stringify({ when: new Date().toISOString(), problems, report }, null, 2));
    expect(problems).toEqual([]);
  });
});
