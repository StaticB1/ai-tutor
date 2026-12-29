<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# AI Tutor

A hint-only tutor for any school subject. The engine is in `src/lib/tutor/`; the sample items in `src/content/items.ts`.

- The pedagogy lives in code (`engine.ts`: `chooseMove`). Models mark (`assess.ts`), word replies and check them (`guard.ts`); they never decide what the learner may see.
- A final answer is only ever accepted by `numeric.ts`, never by a model.
- Session state is signed (`state.ts`). Never trust anything else the browser sends, including the chat history.
- Never log learner text. The turn route logs one JSON line of counts.
- Items in this repo are original samples. Never add past exam papers or mark schemes.
- After adding or changing a question, give it a scripted right answer and common mistake in `tests/live/items.test.ts` and run it, and give it an `explore` search phrase.
- The 13 calculation questions have templates in `src/content/variants.ts` that also write them with new numbers. Change the wording of one in `items.ts` and its template together; `tests/unit/variants.test.ts` fails if they differ. A new row must not have an answer that appears in its question or hints: the leak guard would ignore it.
- Every deploy empties the server's memory of talk-mode lines: run `TUTOR_WARM_VOICE=1 npx vitest run --project live tests/live/warm-voice.test.ts` after it.

## Dependencies

No new dependency without Blessing's approval and a checked registry page. `.npmrc` refuses install scripts and packages younger than 7 days.

## Tests

`npm test` (unit, fake model). `npm run eval` calls the real models and needs `TUTOR_API_KEY`. The leak test on all 40 questions needs `--testTimeout=3600000`; `TUTOR_ITEMS=id,id` with `TUTOR_EVAL_PART=name` runs a part of it, so parts can go side by side.
