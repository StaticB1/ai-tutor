// The same question with new numbers, for "Try again with new numbers". Each template takes a row of
// numbers and writes everything that depends on them: the question, the hidden marking points, worked
// solution, answer and misconceptions, and the hints. Every figure, including the wrong ones quoted in the
// misconceptions, is worked out here from the row; no model writes a question and nothing is random.
// tests/unit/variants.test.ts checks that each template rebuilds the original question word for word,
// and works out every answer a second way.

import type { Item } from "@/lib/tutor/types";

type Written = Pick<Item, "question" | "markingPoints" | "workedSolution" | "finalAnswer" | "misconceptions" | "hints">;

interface Template {
  /** the numbers of the question in items.ts */
  original: number[];
  rows: number[][];
  write: (...row: number[]) => Written;
}

/** Drops floating-point dust: 0.1 + 0.2 is 0.3. */
const tidy = (n: number) => Number(n.toFixed(6));
/** 12500 -> "12 500", 1.4 -> "1.4" */
const num = (n: number) => {
  const [whole, part] = String(tidy(n)).split(".");
  return whole.replace(/\B(?=(\d{3})+$)/g, " ") + (part ? `.${part}` : "");
};
/** 34 -> "34", 3.4 -> "3.40" */
const cash = (n: number) => (Number.isInteger(tidy(n)) ? num(n) : tidy(n).toFixed(2));
/** Dollars where maths may follow: the \$ keeps it out of a $...$ span. */
const usd = (n: number) => `US\\$${cash(n)}`;
/** Dollars as the marking points write them. */
const us = (n: number) => `US$${cash(n)}`;
/** 21.875 -> "about 21.9", 20 -> "20" */
const about = (n: number, digits: number) => (tidy(n) === Number(n.toFixed(digits)) ? num(n) : `about ${Number(n.toFixed(digits))}`);
/** [8, 4, 1] -> "8, 4 and 1" */
const list = (ns: number[]) => `${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]}`;
const reverse = (s: string) => [...s].reverse().join("");
/** The place values of a binary number, largest first. */
const places = (bits: string) => [...bits].map((_, i) => 2 ** (bits.length - 1 - i));
const underOnes = (bits: string) => places(bits).filter((_, i) => bits[i] === "1");

const COUNT: Record<number, string> = { 3: "three", 4: "four", 5: "five", 7: "seven", 9: "nine" };
const PARTS: Record<number, string> = { 8: "eighths", 16: "sixteenths", 20: "twentieths", 40: "fortieths" };

const TEMPLATES: Record<string, Template> = {
  // a(x - b) = cx + d with c = a - 1, so x is left on its own
  "maths-linear-equation": {
    original: [3, 4, 5],
    rows: [
      [4, 3, 6],
      [3, 6, 4],
      [5, 2, 9],
      [4, 5, 3],
      [6, 3, 8],
    ],
    write: (a, b, d) => {
      const c = a - 1;
      const ab = a * b;
      const x = d + ab;
      return {
        question: `Solve $${a}(x - ${b}) = ${c}x + ${d}$.`,
        markingPoints: [
          { id: "M1", text: `Expands the bracket correctly: $${a}x - ${ab}$` },
          { id: "M2", text: `Collects the x terms and the numbers on opposite sides, e.g. $${a}x - ${c}x = ${d} + ${ab}$` },
          { id: "A1", text: `$x = ${x}$`, answer: true },
        ],
        workedSolution: [
          `Expand the bracket: $${a}x - ${ab} = ${c}x + ${d}$.`,
          `Subtract $${c}x$ from both sides and add ${ab} to both sides: $${a}x - ${c}x = ${d} + ${ab}$.`,
          `So $x = ${x}$.`,
        ],
        finalAnswer: { kind: "number", value: x },
        misconceptions: [
          { id: "bracket-first-term", description: `Multiplies only the first term in the bracket, writing $${a}x - ${b}$.`, nudge: `When the ${a} multiplies the bracket, which terms inside does it multiply?` },
          {
            id: "sign-change",
            description: `Moves $-${ab}$ across without changing its sign, getting $x = ${d} - ${ab} = ${d - ab}$.`,
            nudge: `If you take $-${ab}$ away from one side, what must you do to the other side to keep it balanced?`,
          },
        ],
        hints: [
          `Start with the left side. What do you get when you multiply out $${a}(x - ${b})$?`,
          "Try to get all the $x$ terms on one side and all the plain numbers on the other. What could you subtract from both sides?",
        ],
      };
    },
  },

  // price, first reduction %, second reduction %
  "maths-successive-discount": {
    original: [40, 15, 10],
    rows: [
      [60, 20, 10],
      [80, 25, 10],
      [50, 10, 20],
      [30, 20, 5],
      [20, 10, 15],
    ],
    write: (price, first, second) => {
      const off1 = (price * first) / 100;
      const sale = price - off1;
      const off2 = (sale * second) / 100;
      const final = tidy(sale - off2);
      const added = first + second;
      return {
        question: `A school bag costs ${usd(price)}. The shop reduces the price by ${first}%. In a later sale, the new price is reduced by a further ${second}%. Find the final price.`,
        markingPoints: [
          { id: "M1", text: `Finds the price after the first reduction: ${us(sale)}` },
          { id: "M2", text: `Applies the ${second}% to the new price (${us(sale)}), not to ${us(price)}` },
          { id: "A1", text: us(final), answer: true },
        ],
        workedSolution: [
          `${first}% of ${usd(price)} is ${usd(off1)}, so the first sale price is ${usd(sale)}.`,
          `${second}% of ${usd(sale)} is ${usd(off2)}.`,
          `The final price is ${usd(sale)} − ${usd(off2)} = ${usd(final)}.`,
        ],
        finalAnswer: { kind: "number", value: final, tolerance: 0.005 },
        misconceptions: [
          {
            id: "add-percentages",
            description: `Adds the two reductions to make ${added}% off ${us(price)}, getting ${us(price - (price * added) / 100)}.`,
            nudge: `The second ${second}% is taken off which price: the original one, or the price after the first sale?`,
          },
          { id: "answer-is-discount", description: "Gives the amount taken off instead of the price paid.", nudge: "Is the number you found the money taken off, or what the customer pays?" },
        ],
        hints: [
          `What is ${first}% of ${usd(price)}? What does the bag cost after that first reduction?`,
          `The second reduction is ${second}% of the new price. What is ${second}% of that price?`,
        ],
      };
    },
  },

  // ladder, foot from the wall: scaled 7-24-25, 16-63-65 and 12-35-37 triangles, so the root is exact
  "maths-pythagoras-ladder": {
    original: [5, 1.4],
    rows: [
      [7.5, 2.1],
      [6.5, 1.6],
      [10, 2.8],
      [3.7, 1.2],
      [2.5, 0.7],
    ],
    write: (ladder, foot) => {
      const l2 = tidy(ladder * ladder);
      const f2 = tidy(foot * foot);
      const h2 = tidy(l2 - f2);
      const h = tidy(Math.sqrt(h2));
      return {
        question: `A ladder ${ladder} m long leans against a vertical wall. The foot of the ladder is ${foot} m from the wall on level ground. How high up the wall does the ladder reach?`,
        markingPoints: [
          { id: "M1", text: "Recognises a right-angled triangle with the ladder as the hypotenuse" },
          { id: "M2", text: `Writes $h^2 = ${ladder}^2 - ${foot}^2$ (or $h^2 = ${h2}$)` },
          { id: "A1", text: `$h = ${h}$ m`, answer: true },
        ],
        workedSolution: [
          "The wall, the ground and the ladder make a right-angled triangle; the ladder is the hypotenuse.",
          `$h^2 + ${foot}^2 = ${ladder}^2$, so $h^2 = ${l2} - ${f2} = ${h2}$.`,
          `$h = \\sqrt{${h2}} = ${h}$ m.`,
        ],
        finalAnswer: { kind: "number", value: h, tolerance: 0.01, unit: "m" },
        misconceptions: [
          { id: "adds-squares", description: `Adds the squares ($${l2} + ${f2}$) as if the ladder were a shorter side.`, nudge: "Which side of the triangle is the longest, and where does it go in Pythagoras' theorem?" },
          {
            id: "no-square-root",
            description: `Stops at $h^2 = ${h2}$ and gives ${h2} m as the height.`,
            nudge: `Is ${h2} the height, or the height squared? Could a ${ladder} m ladder reach that high?`,
          },
        ],
        hints: [
          "Draw it. The wall, the ground and the ladder make what kind of triangle? Which side is the ladder?",
          "Pythagoras: (short side)² + (short side)² = (longest side)². Which sides do you know?",
        ],
      };
    },
  },

  // money, Tendai's parts, Rudo's parts
  "maths-ratio-sharing": {
    original: [60, 2, 3],
    rows: [
      [56, 3, 4],
      [72, 5, 3],
      [90, 4, 5],
      [84, 2, 5],
      [65, 6, 7],
    ],
    write: (money, tendai, rudo) => {
      const parts = tendai + rudo;
      const one = money / parts;
      const share = one * rudo;
      return {
        question: `Tendai and Rudo share ${usd(money)} in the ratio $${tendai} : ${rudo}$. How much does Rudo get?`,
        markingPoints: [
          { id: "M1", text: `Finds the total number of parts (${parts}) and the value of one part: ${us(one)}` },
          { id: "A1", text: `Rudo gets ${us(share)}`, answer: true },
        ],
        workedSolution: [
          `The ratio $${tendai} : ${rudo}$ has $${tendai} + ${rudo} = ${parts}$ parts.`,
          `One part is ${usd(money)} ÷ ${parts} = ${usd(one)}.`,
          `Rudo has ${rudo} parts: $${rudo} \\times ${one}$ = ${usd(share)}.`,
        ],
        finalAnswer: { kind: "number", value: share },
        misconceptions: [
          { id: "other-share", description: `Gives Tendai's share (${us(one * tendai)}) instead of Rudo's.`, nudge: "Which number in the ratio belongs to Rudo?" },
          {
            id: "divides-by-ratio",
            description: `Divides ${money} by ${rudo} (or by ${tendai}) instead of by the total number of parts.`,
            nudge: `How many equal parts is the ${usd(money)} split into altogether?`,
          },
        ],
        hints: [
          `How many parts are there altogether in the ratio $${tendai} : ${rudo}$?`,
          `If ${usd(money)} is split into that many equal parts, how much is one part? How many parts does Rudo get?`,
        ],
      };
    },
  },

  // radius in cm: a multiple of 7, so 22/7 cancels
  "maths-circumference": {
    original: [14],
    rows: [[21], [35], [28], [49], [42]],
    write: (r) => {
      const half = (22 * r) / 7;
      return {
        question: `A round table top has a radius of ${r} cm. Calculate its circumference. Use $\\pi = \\frac{22}{7}$.`,
        markingPoints: [
          { id: "M1", text: `Uses circumference = $2\\pi r$ (or $\\pi d$ with $d = ${2 * r}$ cm)` },
          { id: "A1", text: `${num(2 * half)} cm`, answer: true },
        ],
        workedSolution: ["Circumference $= 2\\pi r$.", `$2 \\times \\frac{22}{7} \\times ${r} = ${2 * half}$ cm.`],
        finalAnswer: { kind: "number", value: 2 * half, unit: "cm" },
        misconceptions: [
          { id: "uses-area", description: `Uses the area formula $\\pi r^2$ (${num(half * r)}).`, nudge: "Circumference is the distance around the edge. Is that a length or an area?" },
          {
            id: "forgets-two",
            description: `Works out $\\pi r$ (${num(half)}), forgetting the 2 or using the radius as the diameter.`,
            nudge: "Does the formula use the radius or the diameter, and how are they related?",
          },
        ],
        hints: [
          "Circumference is the distance all the way round. Which formula gives it from the radius?",
          `Put $r = ${r}$ and $\\pi = \\frac{22}{7}$ into that formula. What do you get?`,
        ],
      };
    },
  },

  // red, blue: no common factor, and totals whose fractions end as decimals
  "maths-probability-beads": {
    original: [3, 5],
    rows: [
      [7, 9],
      [9, 11],
      [5, 11],
      [7, 13],
      [9, 31],
    ],
    write: (red, blue) => {
      const total = red + blue;
      const p = tidy(red / total);
      return {
        question: `A bag contains ${red} red beads and ${blue} blue beads. Tariro takes one bead without looking. What is the probability that it is red?`,
        markingPoints: [
          { id: "M1", text: `Finds the total number of beads: ${total}` },
          { id: "A1", text: `$\\frac{${red}}{${total}}$ (or ${p})`, answer: true },
        ],
        workedSolution: [`There are $${red} + ${blue} = ${total}$ beads altogether.`, `${red} of them are red.`, `The probability of red is $\\frac{${red}}{${total}}$.`],
        finalAnswer: {
          kind: "text",
          accept: [`${red}/${total}`, `${red} over ${total}`, `${red} out of ${total}`, `${COUNT[red]} ${PARTS[total]}`, `${red} ${PARTS[total]}`, String(p), `${tidy(p * 100)}%`],
        },
        misconceptions: [
          {
            id: "red-to-blue",
            description: `Compares red with blue, giving ${red}/${blue}.`,
            nudge: "Probability compares the red beads with which beads: only the blue ones, or all of them?",
          },
        ],
        hints: ["How many beads are in the bag altogether?", "Probability = (number of red beads) ÷ (total number of beads). What do you get?"],
      };
    },
  },

  // savings, rate %, years
  "maths-simple-interest": {
    original: [800, 5, 3],
    rows: [
      [600, 4, 3],
      [500, 6, 3],
      [400, 8, 2],
      [1200, 5, 4],
      [700, 4, 5],
    ],
    write: (savings, rate, years) => {
      const year = (savings * rate) / 100;
      const interest = year * years;
      const compound = savings * (1 + rate / 100) ** years - savings;
      return {
        question: `Mrs Moyo puts ${usd(savings)} in a savings account that pays ${rate}% simple interest per year. How much interest will she earn in ${years} years?`,
        markingPoints: [
          { id: "M1", text: `Finds one year's interest (${us(year)}) or uses $I = \\frac{PRT}{100}$` },
          { id: "A1", text: us(interest), answer: true },
        ],
        workedSolution: [`One year's interest is ${rate}% of ${usd(savings)}, which is ${usd(year)}.`, `For ${years} years: $${years} \\times ${year}$ = ${usd(interest)}.`],
        finalAnswer: { kind: "number", value: interest },
        misconceptions: [
          { id: "gives-total", description: `Gives the total in the account (${us(savings + interest)}) instead of the interest.`, nudge: "Is the number you found the interest she earns, or all the money in the account?" },
          {
            id: "compound",
            description: `Adds interest on interest each year (compound interest), getting about ${us(compound)}.`,
            nudge: `With simple interest, is each year's interest worked out on the first ${usd(savings)} or on the growing amount?`,
          },
        ],
        hints: [`What is ${rate}% of ${usd(savings)}? That is the interest for one year.`, `Simple interest is the same every year. How much is that over ${years} years?`],
      };
    },
  },

  // km, hours
  "physics-average-speed": {
    original: [150, 2.5],
    rows: [
      [180, 2.5],
      [105, 1.5],
      [260, 4],
      [225, 2.5],
      [300, 4],
    ],
    write: (km, hours) => {
      const speed = km / hours;
      return {
        question: `A minibus travels ${km} km from Harare in ${hours} hours. Calculate its average speed in km/h.`,
        markingPoints: [
          { id: "M1", text: "Uses speed = distance ÷ time" },
          { id: "A1", text: `${speed} km/h`, answer: true },
        ],
        workedSolution: ["Average speed = distance ÷ time.", `${km} ÷ ${hours} = ${speed} km/h.`],
        finalAnswer: { kind: "number", value: speed, unit: "km/h" },
        misconceptions: [
          { id: "multiplies", description: `Multiplies distance by time (${num(km * hours)}).`, nudge: "If you drive for longer to cover the same distance, should your speed go up or down?" },
          { id: "inverts", description: `Divides time by distance (${about(hours / km, 3)}).`, nudge: "km/h means kilometres per hour. Which number should be on top of the division?" },
        ],
        hints: ["What does 'km/h' tell you about how to work out speed?", "Speed is distance divided by time. What are the distance and the time here?"],
      };
    },
  },

  // newtons, metres
  "physics-work-done": {
    original: [50, 4],
    rows: [
      [80, 5],
      [30, 6],
      [120, 3],
      [75, 4],
      [45, 6],
    ],
    write: (force, distance) => {
      const work = force * distance;
      return {
        question: `A learner pushes a box across the floor with a force of ${force} N. The box moves ${distance} m. Calculate the work done.`,
        markingPoints: [
          { id: "M1", text: "Uses work done = force × distance" },
          { id: "A1", text: `${work} J`, answer: true },
        ],
        workedSolution: ["Work done = force × distance moved.", `$${force} \\times ${distance} = ${work}$ J.`],
        finalAnswer: { kind: "number", value: work, unit: "J" },
        misconceptions: [
          { id: "divides", description: `Divides force by distance (${num(force / distance)}).`, nudge: "If you pushed the box twice as far, would you do more work or less?" },
          { id: "wrong-unit", description: "Gives the answer in newtons instead of joules.", nudge: "Work is a kind of energy. What unit do we measure energy in?" },
        ],
        hints: ["Work is done when a force moves something. Which two numbers in the question matter?", "Work done = force × distance. What do you get, and what is the unit?"],
      };
    },
  },

  // assets, liabilities
  "accounts-equation": {
    original: [12000, 4500],
    rows: [
      [15000, 6200],
      [9000, 3400],
      [20000, 7600],
      [8400, 2900],
      [16500, 4700],
    ],
    write: (assets, liabilities) => {
      const capital = assets - liabilities;
      return {
        question: `A tuck-shop has assets of ${usd(assets)} and liabilities of ${usd(liabilities)}. Calculate the owner's capital.`,
        markingPoints: [
          { id: "M1", text: "Uses capital = assets − liabilities" },
          { id: "A1", text: us(capital), answer: true },
        ],
        workedSolution: ["Assets = capital + liabilities, so capital = assets − liabilities.", `Capital = ${num(assets)} − ${num(liabilities)} = ${usd(capital)}.`],
        finalAnswer: { kind: "number", value: capital },
        misconceptions: [
          { id: "adds", description: `Adds assets and liabilities (${num(assets + liabilities)}).`, nudge: "Liabilities are money the business owes to others. Does that belong to the owner?" },
        ],
        hints: ["What does the accounting equation say about assets, liabilities and capital?", "If the business sold every asset and paid off everything it owes, what would be left for the owner?"],
      };
    },
  },

  // cost price, selling price
  "accounts-profit-percentage": {
    original: [250, 320],
    rows: [
      [150, 210],
      [500, 620],
      [200, 270],
      [350, 420],
      [300, 354],
    ],
    write: (cost, selling) => {
      const profit = selling - cost;
      const percent = tidy((profit / cost) * 100);
      return {
        question: `A trader buys goods for ${usd(cost)} and sells them for ${usd(selling)}. Calculate the profit as a percentage of the cost price.`,
        markingPoints: [
          { id: "M1", text: `Finds the profit: ${us(profit)}` },
          { id: "M2", text: `Divides the profit by the cost price, ${us(cost)} (dividing by the selling price, ${us(selling)}, does not count), and multiplies by 100` },
          { id: "A1", text: `${percent}%`, answer: true },
        ],
        workedSolution: [
          `Profit = selling price − cost price = ${selling} − ${cost} = ${usd(profit)}.`,
          `Profit as a percentage of cost = $\\frac{${profit}}{${cost}} \\times 100$.`,
          `That is ${percent}%.`,
        ],
        finalAnswer: { kind: "number", value: percent, unit: "%" },
        misconceptions: [
          { id: "uses-selling-price", description: `Divides by the selling price (${about((profit / selling) * 100, 1)}%).`, nudge: "The question asks for the profit as a percentage of which price?" },
          { id: "gives-profit", description: `Gives the profit in dollars (${profit}) as the answer.`, nudge: "You have the profit. How do you turn it into a percentage of the cost?" },
        ],
        hints: ["First, how much profit did the trader make?", "To find a percentage of the cost price, divide the profit by the cost price and multiply by 100."],
      };
    },
  },

  // odd numbers whose binary reads differently backwards
  "computing-denary-binary": {
    original: [37],
    rows: [[19], [43], [29], [53], [35]],
    write: (n) => {
      const bits = n.toString(2);
      const all = places(bits);
      const ones = underOnes(bits);
      return {
        question: `Convert the denary number ${n} to binary.`,
        markingPoints: [
          { id: "M1", text: `A valid method: repeated division by 2 with remainders, or place values ${ones.join(" + ")}` },
          { id: "A1", text: bits, answer: true },
        ],
        workedSolution: [`Place values: ${all.join(", ")}.`, `${n} = ${ones.join(" + ")}, so put a 1 under ${list(ones)}.`, `${n} in binary is ${bits}.`],
        finalAnswer: { kind: "text", accept: [bits] },
        misconceptions: [
          {
            id: "reversed",
            description: `Reads the remainders top to bottom, getting ${reverse(bits)}.`,
            nudge: "When you divide by 2 repeatedly, which remainder gives the 1s place: the first one or the last one?",
          },
        ],
        hints: [
          `Write the binary place values: ${all.join(", ")}. Which is the biggest one that fits into ${n}?`,
          `After taking ${all[0]} away, what is left? Which place values make that up?`,
        ],
      };
    },
  },

  // the denary value; its binary reads differently backwards, and it does not look like binary itself (10, 11)
  "computing-binary-denary": {
    original: [13],
    rows: [[14], [19], [22], [12], [26]],
    write: (n) => {
      const bits = n.toString(2);
      const all = places(bits);
      const ones = underOnes(bits);
      const size = COUNT[bits.length];
      return {
        question: `Convert the binary number ${bits} to denary.`,
        markingPoints: [
          { id: "M1", text: `Uses place values ${all.join(", ")} (e.g. ${ones.join(" + ")})` },
          { id: "A1", text: String(n), answer: true },
        ],
        workedSolution: [`The place values for ${size} bits are ${all.join(", ")}.`, `${bits} has 1s under ${list(ones)}: $${ones.join(" + ")}$.`, `${bits} in denary is ${n}.`],
        finalAnswer: { kind: "number", value: n },
        misconceptions: [
          {
            id: "reversed",
            description: `Reads the place values from the wrong end (${[...all].reverse().join(", ")}), getting ${parseInt(reverse(bits), 2)}.`,
            nudge: "Which bit is worth the most: the one on the left or the one on the right?",
          },
          {
            id: "adds-digits",
            description: `Adds the digits (${[...bits].join(" + ")} = ${ones.length}).`,
            nudge: "In binary each position has its own value. What is the leftmost 1 worth?",
          },
        ],
        hints: [
          `In binary, the place on the right is worth 1 and each place to the left is worth twice as much. What is each of the ${size} places worth?`,
          "Add up the values of the places that have a 1 in them. What do you get?",
        ],
      };
    },
  },
};

/** The questions that can be asked again with new numbers. */
export const VARIANT_IDS = Object.keys(TEMPLATES);

/** "maths-linear-equation~3" -> its original's id and 3; an original's id -> itself and 0. Null when the suffix is not one of ours. */
export function splitId(id: string): { original: string; n: number } | null {
  const at = id.indexOf("~");
  if (at < 0) return { original: id, n: 0 };
  const original = id.slice(0, at);
  const suffix = id.slice(at + 1);
  if (!/^[1-9]$/.test(suffix) || !Object.hasOwn(TEMPLATES, original)) return null;
  const n = Number(suffix);
  return n <= TEMPLATES[original].rows.length ? { original, n } : null;
}

/** Variant n (from 1) of a question: the same subject, form, picture and marks, with everything numeric written afresh. */
export function variantOf(item: Item, n: number): Item {
  const t = TEMPLATES[item.id];
  return { ...item, ...t.write(...t.rows[n - 1]), id: `${item.id}~${n}` };
}

/** Every variant of a question, in the order they are offered; none for a question without numbers to change. */
export function variantsOf(item: Item): Item[] {
  return Object.hasOwn(TEMPLATES, item.id) ? TEMPLATES[item.id].rows.map((_, i) => variantOf(item, i + 1)) : [];
}

/** The template applied to the original's own numbers. For the tests: it must equal the question in items.ts. */
export function rebuildOriginal(item: Item): Item {
  const t = TEMPLATES[item.id];
  return { ...item, ...t.write(...t.original) };
}
