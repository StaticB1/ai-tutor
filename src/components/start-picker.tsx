"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { store, useStore } from "@/lib/client/store";
import { pickQuestion } from "@/lib/question-list";
import { Icon } from "./icons";

export interface StartPickerItem {
  id: string;
  subject: string;
  level: string;
  topic: string;
  marks: number;
}

const NO_FINISHED: ReturnType<typeof store.finished> = {};
const NO_OPEN: ReturnType<typeof store.openSessions> = [];

export function StartPicker({ items, levels, subjects }: { items: StartPickerItem[]; levels: string[]; subjects: string[] }) {
  const [form, setForm] = useState("");
  const [subject, setSubject] = useState("");
  const saved = useStore(() => ({ finished: store.finished(), open: store.openSessions() }));
  const finished = saved?.finished ?? NO_FINISHED;
  const open = saved?.open ?? NO_OPEN;

  const formOptions = useMemo(
    () => levels.filter((level) => items.some((item) => item.level === level && (!subject || item.subject === subject))),
    [items, levels, subject],
  );
  const subjectOptions = useMemo(
    () => subjects.filter((name) => items.some((item) => item.subject === name && (!form || item.level === form))),
    [items, subjects, form],
  );
  const started = useMemo(() => new Set(open.map((session) => session.itemId)), [open]);
  const picked = useMemo(() => pickQuestion(items, { form, subject }, finished, started), [items, form, subject, finished, started]);
  const carry = open.find((session) => items.some((item) => item.id === session.itemId));
  const carryItem = carry ? items.find((item) => item.id === carry.itemId) : undefined;

  return (
    <div className="space-y-3">
      {carry && carryItem && (
        <Link href={`/tutor/${carryItem.id}`} className="btn h-auto! min-h-12 w-full whitespace-normal! leading-snug! py-2.5! text-center sm:w-auto">
          <span className="text-balance">
            Carry on: {carryItem.topic}, {carry.progress.met}&nbsp;of&nbsp;{carry.progress.needed}&nbsp;points
          </span>
          <Icon.arrowRight size={18} className="shrink-0" />
        </Link>
      )}

      <div className="card p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0">
            <span className="mb-1 block text-sm font-semibold text-ink">Form</span>
            <select value={form} onChange={(e) => setForm(e.target.value)} className="composer h-11 w-full px-3 bg-paper text-ink">
              <option value="">Any form</option>
              {formOptions.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-sm font-semibold text-ink">Subject</span>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} className="composer h-11 w-full px-3 bg-paper text-ink">
              <option value="">Any subject</option>
              {subjectOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {picked && (
          <>
            <p className="text-sm sm:text-base text-text-2" aria-live="polite">
              <span className="font-semibold text-ink">{picked.topic}</span> · {picked.subject}, {picked.level} · {picked.marks}&nbsp;{picked.marks === 1 ? "mark" : "marks"}
            </p>
            <Link href={`/tutor/${picked.id}`} className={`btn w-full ${carry ? "btn-outline" : ""}`}>
              Start this question <Icon.arrowRight size={18} />
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
