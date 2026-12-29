import { z } from "zod";
import { getItem } from "@/content/items";
import { callModel } from "@/lib/tutor/model";
import { buildReport } from "@/lib/tutor/report";
import { open } from "@/lib/tutor/state";
import { allow, connectionKey, DAY_MESSAGE, LIMITS, spendToday } from "@/lib/rate-limit";
import { renderInline, renderMaths } from "@/lib/render-maths";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  token: z.string().max(4000),
  history: z
    .array(z.object({ role: z.enum(["learner", "tutor"]), text: z.string().max(2000) }))
    .max(80)
    .default([]),
});

export async function POST(req: Request) {
  if (process.env.TUTOR_DISABLED === "1") return Response.json({ error: "The tutor is resting." }, { status: 503 });
  const address = connectionKey(req);
  if (!allow(`report-address:${address}`, LIMITS.reportsPerAddress())) return Response.json({ error: "Too many requests" }, { status: 429 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const state = open(parsed.data.token);
  const item = state ? getItem(state.itemId) : undefined;
  if (!state || !item) return Response.json({ error: "Session not found" }, { status: 400 });
  // A token saved before conversations had an id counts on the address alone; its next message gives it one.
  if (state.cid && !allow(`report:${state.cid}`, LIMITS.reportsPerConversation())) return Response.json({ error: "Too many requests" }, { status: 429 });
  const today = spendToday(address);
  if (today !== "ok") return Response.json({ error: DAY_MESSAGE[today] }, { status: 429 });
  const r = await buildReport(callModel, item, state, parsed.data.history);
  return Response.json({ ...r, summaryHtml: r.summary ? renderMaths(r.summary) : "", misconceptionsHtml: r.misconceptions.map((m) => renderInline(m)) });
}
