"use client";

import Link from "next/link";
import { Icon } from "./icons";
import { store, useStore } from "@/lib/client/store";
import { goBackLine, goBackList } from "@/lib/go-back";

const TIPS = [
  { icon: Icon.pen, title: "Answer in your own words", text: "Type your working, a step, or what you think. Half an idea is fine." },
  { icon: Icon.bulb, title: "Stuck? Ask for a hint", text: "Hints come one at a time, then worked steps. After those, the full answer opens." },
  { icon: Icon.trophy, title: "Earn every point", text: "Each mark in the question is a point. Get them all and the full working opens." },
];

export function LearnerDashboard({ ids }: { ids: string[] }) {
  const prefs = useStore(store.prefs);
  const finished = useStore(store.finished);
  const open = useStore(store.openSessions);
  const streak = useStore(store.streak);
  const goBack = useStore(() => goBackList(store.finished(), ids, Date.now()).length);
  if (!prefs || !finished || !open || streak === null) return <div className="min-h-[56px]" />;

  const done = Object.values(finished);
  const points = done.reduce((a, f) => a + f.points, 0);
  const started = done.length > 0 || open.length > 0;

  return (
    <div className="space-y-3">
      {started ? (
        <dl className="grid grid-cols-3 gap-2">
          {[
            { label: "Questions done", value: done.length, icon: Icon.check },
            { label: "Points earned", value: points, icon: Icon.trophy },
            { label: streak === 1 ? "Day in a row" : "Days in a row", value: streak, icon: Icon.flame },
          ].map(({ label, value, icon: I }) => (
            <div key={label} className="rounded-xl bg-paper-2 p-3 flex items-center gap-3">
              <I size={18} className="text-navy shrink-0 hidden sm:block" />
              <div>
                <dd className="font-display text-2xl font-semibold leading-7 tabular-nums text-navy">{value}</dd>
                <dt className="text-[11px] leading-[15px] text-muted">{label}</dt>
              </div>
            </div>
          ))}
        </dl>
      ) : (
        <Link href="/progress" className="group rounded-[20px] bg-paper-2 hover:bg-tint-1 transition-colors px-6 py-4 min-h-[64px] flex items-center justify-between gap-3 no-underline">
          <span className="text-[1rem] text-text-2 flex items-center gap-2.5">
            <Icon.flame size={16} className="text-navy shrink-0" /> Your progress starts with your first question.
          </span>
          <span className="font-semibold whitespace-nowrap text-navy inline-flex items-center gap-1.5">
            My progress <Icon.arrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}

      {goBack !== null && goBack > 0 && (
        <Link href="/progress#go-back" className="group rounded-[20px] bg-paper-2 hover:bg-tint-1 transition-colors px-6 py-3 min-h-14 flex items-center justify-between gap-3 no-underline font-semibold text-navy">
          <span className="inline-flex items-center gap-2">
            <Icon.refresh size={16} className="shrink-0" /> {goBackLine(goBack)}
          </span>
          <Icon.arrowRight size={16} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}

      <details className="group rounded-[20px] border border-line bg-paper">
        <summary className="cursor-pointer list-none flex items-center justify-between gap-3 px-6 h-14 text-[1rem] font-semibold text-navy">
          <span className="inline-flex items-center gap-2">
            <Icon.info size={16} /> New here? How to use your tutor
          </span>
          <Icon.chevronDown size={16} className="transition-transform group-open:rotate-180" />
        </summary>
        <ol className="grid gap-4 sm:grid-cols-3 px-4 pb-4 pt-1">
          {TIPS.map(({ icon: I, title, text }) => (
            <li key={title} className="flex gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper-2 text-navy">
                <I size={18} />
              </span>
              <div>
                <p className="font-medium text-sm">{title}</p>
                <p className="text-sm text-text-2">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
