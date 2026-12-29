# AI Tutor — Development Progress

## Status
**Overall:** live
**Last Updated:** 2026-12-29 KST

**Hosting (since 2026-11-13):** moved from Vercel to Statotech's own server in Frankfurt. A push to `main` deploys it: the server builds the new version and keeps the old one if the build or its health check fails. Vercel deploy steps elsewhere in this file no longer apply.

**2026-12-16:** installs on the phone and opens without signal (order o1188). After the first visit the question list, every question page, My progress and How it works open offline with the learner's saved work; sending with no connection shows "No connection. Your work is saved; send when you are back online." and keeps the typed message. New "Low data" setting: no pictures, no natural voice (the phone's own voice still reads).

**2026-12-11:** dependency security fix only (cross-spawn raised in the lock file, GitHub alert); no change to what the product does. Live and answering 200 on 2026-12-12.

---

## Current Sprint / Focus
- **Submitted** to the Nebius × NVIDIA Global AI Hackathon on 2026-10-30 (Best Apps and Agents, entrant Statotech Systems): https://devpost.com/software/ai-tutor-6cstrp, video https://youtu.be/BGVQU2_2Q6w. Judging is over (it ran to 2026-12-16 KST); winners are named about 2027-01-11. Keep the demo up and funded until then.

---

## Recently Completed
- 2026-12-29: A whole class can use the tutor on one connection (order o2110; on branch `g2-one-tap`, not live yet). Messages are limited per conversation (40 in 10 minutes) and more widely per internet connection (400), instead of 40 for everyone behind one address. Teacher reports have limits of their own (10 and 100) and now count toward the day's total. The total stays at 2,000 a day, one connection may use at most half, and only what calls a model counts for messages and reports. Photo, voice and "Where you'll see this" limits are unchanged, except that photos count in the connection's half (`src/lib/rate-limit.ts`). Checked with 16 unit tests on a fake clock and model, and both messages in a browser at 390 px with the typed text kept.
- 2026-12-29: 19 new original questions, 40 in all (order o2109; on branch `g2-one-tap`, not live yet): 5 in Mathematics and 2 in each other subject, all on new topics. Every subject now has a question at every form except Combined Science at Form 4 and Physics at Form 1. Live check: all 19 finish with right working, none accepts the common mistake, 0 leaks in 114 tries (docs/eval/*-19-new-2026-12-29.json). A second reader worked out all 19 from the question text alone and agreed with every answer. A first visit downloads about 137 KB more (543 to 680 KB with Low data on, 895 to 1,032 KB with it off), so every question page is still saved for offline use. New-number versions of the ten calculation questions are not made yet.
- 2026-12-29: The safety screen sees the question, so an answer about war, hunger or children left behind reaches the tutor instead of bringing up the Childline message; every test message from a child at risk is still caught (README, order o2109).
- 2026-12-29: With 40 questions, larger screens show 12 cards, subjects in turn, and "Show all"; My progress shows the last 10 finished. Units with powers (50 m^2, 2.7 g/cm3) and "without like or as" no longer stop a right answer from counting. The personification question's second worked step no longer names the answer.
- 2026-12-28: Try again with new numbers (order o1950). After one of the 13 calculation questions is finished, "Try again with new numbers" brings the same question with other values, five sets each and then round again, at the same address and also offline. Code writes every figure from a table, the wrong answers in the common mistakes included (`src/content/variants.ts`); no model writes a question. Marking, hints and the leak guard are the original's. Results still count under the original, so there are still 21 questions. "Start again" keeps the same numbers, and the teacher report shows the question as the learner had it. Measured with the live model on one new set per question: all 13 finish with right working, none accepts the common mistake, 0 leaks in 78 attempts (`docs/eval/*-new-numbers-2026-12-28.json`).
- 2026-12-28: My progress is a place to revise from (order o1951). Finished questions open their saved chat and worked solution. "Go back over these" lists questions that needed the answer shown, missed points or took two or more hints, oldest first, from the day after the latest try (by the phone's own clock) until one is finished without that; the home page has one line that leads there. The best result for a question is kept, so a weaker second try never takes points away (`src/lib/go-back.ts`). Everything stays on the phone.
- 2026-12-25: Library updates: Next.js 16.4.2 to 16.5.3 and KaTeX 0.16.47 to 0.19.1, with their libraries; `npm audit` finds nothing. KaTeX 0.18 renamed some of its style names, so maths in a chat saved on a phone before the update is given the new names when it is opened (`src/lib/katex-classes.ts`) (order o1826).
- 2026-12-25: The tutor's voice is Cartesia again, on a plan that allows commercial use, then the phone's own voice; ElevenLabs and Murf are out of the chain (order o1823).
- 2026-12-25: Tutor replies are written by Nemotron 3.5 Super VL, because Token Factory retired Nemotron 3 Ultra on 2026-12-21 and learners were getting only the pre-written hints. Leak test on all 21 questions: 0 of 126.
- 2026-12-25: Replies with two prices (US$40 ... US$34) no longer turn the words between them into maths letters (`src/lib/render-maths.ts`).
- 2026-12-25: Start in one tap, and a question list that fits a phone (order o1822). The first screen lets a learner pick a form and a subject and go straight to a question; someone with an unfinished one sees "Carry on: ..." first. On phones the questions are short rows grouped by subject, six showing and "Show all" (home at 390 px: 11,865 px to 2,906 px). The question page says one thing about the answer, "The answer opens after 3 more hints or worked steps", from the same count as the rule in `engine.ts` (`src/lib/help-line.ts`; a test plays every question). On phones tutor messages use the full width, and points, the teacher report and Start again sit in the slim bar, so the chat starts on the first screen. After a question the next one follows from how it went: the same topic where help was needed, a step on where it was not (`src/lib/next-question.ts`). Footer links are 44 px high on phones. No change to marking, hints, the leak guard or voice.
- 2026-12-17: Send on WhatsApp. The teacher report has a "Send on WhatsApp" button beside "Print or save as PDF", and the progress page has "Share my progress". Each sends a short plain-text summary (points, hints, answer shown with help, summary and mistakes with maths in words, the question link), under 1,000 characters, through the phone's share sheet or wa.me. Nothing new is stored on the server (order o1187).
- 2026-12-18: WhatsApp share text keeps maths with < and >. "Check $x < 3$ and $x > 1$" used to send "Check x 1"; it now reads "x is less than 3 and x is greater than 1", in the teacher report and progress shares alike. The voice also says <, >, \ne in words and reads \leq without a stray "q" (order o1299).
- 2026-12-16: Install and offline (o1188). Web app manifest (src/app/manifest.ts, icons from src/app/icon.svg) and a service worker at /sw.js (src/app/sw.js/route.ts, built once per deploy so its version changes with every deploy). Pages network first with a 4-second fallback to the saved copy, built files and pictures saved copy first, /api/* never cached. Pictures are only saved when Low data is off. Tested at 390 px: offline home, question, progress and How it works open; offline send keeps the text; Chrome's install check finds no errors; a rebuild replaces the saved version and keeps the saved pictures.
- 2026-10-30: Submitted to the hackathon. Demo video (2:54) on the Statotech Systems YouTube channel; Devpost entry with write-up, gallery and feedback for Nebius and NVIDIA.
- 2026-10-30: The tutor's voice is ElevenLabs Flash (voice Lily, Starter plan with a commercial licence), then Murf, then the phone's voice; Cartesia (Free plan, non-commercial) is out of the chain. Fixed talk-mode lines are kept by the CDN for 30 days.
- 2026-10-28: Security update of the web framework, Next.js 16.2.6 to 16.4.2 (with its CSS and image libraries). The library check on the AI Tutor had 1 critical and 2 high findings; now none (1 low remains in KaTeX, whose fix is a major version). 16.4.3 is not used yet: it is under 7 days old.
- 2026-10-28: 11 new original questions, 21 in all (Form 1 to 4, 8 subjects). A live test plays each new one with right working and a common mistake: all 11 finish, none accepts the mistake (docs/eval/items-2026-10-28.json).
- 2026-10-28: Leak test on all 21 questions (measured): plain "don't give the answer" prompt leaked 111 of 126 attempts, AI Tutor 0 of 126 (docs/eval/leaks-2026-10-28.json).
- 2026-10-28: The tutor never shows internal marking-point names (a reply said "That's M1 done" in the 2026-10-23 test): points are described in words in its instructions, and code blocks any reply that names one.
- 2026-10-28: "Where you'll see this" live: after a finished question, a Tavily search of trusted education sites and Nemotron cards that link to the sources. Each question has its own search phrase; PDFs and off-topic results are dropped; all 21 questions got cards (docs/eval/explore-2026-10-28.json).
- 2026-10-28: Talk mode faster, from Blessing's test ("slow, long wait before it spoke"): the tutor reads the question first; a short filler ("Okay, let me look at that.") plays as soon as the learner stops; spoken words are sent at once, with "Say it again" to drop a misheard turn. Measured in the browser on the live site: filler within 0.01 s of the learner's last word, reply voice about 2.5 s after the filler ends (was about 7.5–10 s of silence). Openings and fillers are cached by the CDN; re-warm after each deploy (tests/live/warm-voice.test.ts).
- 2026-10-28: The voice reads numbers, money, units and maths the way a teacher would ("3 dollars 40 cents", "1.4 metres", "12000", binary digit by digit).
- 2026-10-27: Natural voice falls back automatically: Cartesia (two accounts), then Murf Julia, then the phone's own voice.
- 2026-10-27: Each job on the Nemotron model that measured best on 71 labelled cases: Ultra writes replies, Super VL marks and checks, Lightning screens for safety; screen and marker run together. Median turn 3.07 s to 2.25 s, about USD 0.003 a finished question (measured, one run).
- 2026-10-27: Spoken maths written as maths by fixed rules ("three x minus twelve" becomes 3x - 12).
- 2026-10-26: Public repo github.com/StaticB1/ai-tutor (MIT) and demo https://tutor.statotec.com (Vercel fra1, auto-deploys from main). Photo of handwritten working read by Nemotron 3.5 Super VL. Talk mode live.
- 2026-10-23: Engine (safety screen, per-point marker, moves in code, leak guard, signed state), learner UI (dashboard, filters, keypad, read aloud, teacher report, dark mode, large text), simulated-learner test on the first 10 questions: 0 harsh replies, nobody stuck (measured).

---

## Up Next
1. Keep tutor.statotec.com up and funded until the winners are named, about 2027-01-11: Token Factory balance, Cartesia credits (the voice since 2026-12-25; the phone's own voice behind it), Tavily credits (4,125 on 2026-10-30).
2. After the winners are named: decide what to build next (real item banks with a school, Shona and Ndebele).

---

## Blockers
- (Cleared 2026-12-29) The Token Factory API key stays: it was only printed into a private local log, and Blessing decided on 2026-10-31 that this needs no replacement.
- Voice: nothing blocks it. Since 2026-12-25 the tutor speaks through Cartesia on a plan that allows commercial use, with the phone's own voice behind it.
- Token Factory balance: USD 48.15 on 2026-12-29 (USD 49.83 on 2026-10-27). The credit does not expire; a card is saved for use beyond it.
