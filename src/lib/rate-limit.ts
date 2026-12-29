// Small in-memory limits. Each server instance counts on its own, so this slows abuse of the public
// demo rather than stopping it; TUTOR_DISABLED=1 switches the API off.
//
// A class on the school's Wi-Fi, or many phones behind one mobile network address, reach us from one
// internet address. So messages are limited per conversation, with a wider limit per address that
// stops a script opening one conversation after another. The numbers are settings: see .env.example.

const WINDOW_MS = 10 * 60 * 1000;
const MAX_KEYS = 10_000;

/** A number from the settings; the default when it is missing, empty or not a number. */
function setting(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** What each limit allows in 10 minutes. */
export const LIMITS = {
  turnsPerConversation: () => setting("TUTOR_TURNS_PER_10_MIN", 40),
  turnsPerAddress: () => setting("TUTOR_TURNS_PER_10_MIN_PER_ADDRESS", 400),
  reportsPerConversation: () => setting("TUTOR_REPORTS_PER_10_MIN", 10),
  reportsPerAddress: () => setting("TUTOR_REPORTS_PER_10_MIN_PER_ADDRESS", 100),
};

/** Kept in order of the latest hit, oldest first. */
const hits = new Map<string, { times: number[]; limit: number }>();

export function allow(key: string, limit: number): boolean {
  const now = Date.now();
  const times = (hits.get(key)?.times ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= limit) return false;
  times.push(now);
  hits.delete(key);
  hits.set(key, { times, limit });
  if (hits.size > MAX_KEYS) makeRoom(now);
  return true;
}

/** Drops keys whose window has passed, then the oldest ones. A key at its limit goes last, so filling the table does not lift it. */
function makeRoom(now: number) {
  for (const [key, { times }] of hits) {
    if (now - times[times.length - 1] < WINDOW_MS) break;
    hits.delete(key);
  }
  for (const [key, { times, limit }] of hits) {
    if (hits.size <= MAX_KEYS) return;
    if (times.length < limit) hits.delete(key);
  }
  for (const key of hits.keys()) {
    if (hits.size <= MAX_KEYS) return;
    hits.delete(key);
  }
}

// A ceiling per server instance per day (UTC) on requests that call a model, so a public demo cannot
// run up the model bill. One address may use only a share of it, so one place cannot use up everyone's day.
let day = "";
let dayCount = 0;
const dayByAddress = new Map<string, number>();

/** Counts one request that is about to call a model, or says which limit refused it. Takes a connectionKey. */
export function spendToday(address: string): "ok" | "total" | "address" {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    dayCount = 0;
    dayByAddress.clear();
  }
  const total = setting("TUTOR_TURNS_PER_DAY", 2000);
  const share = Math.max(1, Math.floor(total * setting("TUTOR_ADDRESS_DAY_SHARE", 0.5)));
  const used = dayByAddress.get(address) ?? 0;
  if (dayCount >= total) return "total";
  if (used >= share) return "address";
  dayCount++;
  dayByAddress.set(address, used + 1);
  return "ok";
}

/** What the learner reads when spendToday refuses. */
export const DAY_MESSAGE = {
  total: "The tutor has had a very busy day. Please come back tomorrow.",
  address: "Many people on this connection have used the tutor today. Please come back tomorrow.",
};

export function clientKey(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

/**
 * The connection behind an address. With IPv6 one connection holds a whole /64 of addresses and can
 * change between them at will, so only that part counts; an IPv4 address is already the connection.
 */
export function connectionKey(req: Request): string {
  const address = clientKey(req);
  if (!address.includes(":") || address.includes(".")) return address;
  const [head, tail] = address.toLowerCase().split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const groups = tail === undefined ? start : [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
