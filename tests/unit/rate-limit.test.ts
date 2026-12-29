import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getItem } from "@/content/items";
import { MAX_TURNS } from "@/lib/tutor/engine";
import { newState, open, seal } from "@/lib/tutor/state";
import type { TutorState } from "@/lib/tutor/types";

// The routes with a fake clock and a fake model. No test here reaches the network.
const model = vi.hoisted(() => ({ calls: 0 }));
vi.mock("@/lib/tutor/model", async (original) => ({
  ...(await original<typeof import("@/lib/tutor/model")>()),
  callModel: async (role: string) => {
    model.calls++;
    const text = role === "marker" ? '{"met":[],"misconception":null,"intent":"question"}' : role === "tutor" ? "What would you do first?" : "{}";
    return { text, usage: { model: "fake", promptTokens: 0, cachedTokens: 0, completionTokens: 0, ms: 0 } };
  },
}));

const ITEM = "maths-linear-equation";
const MINUTE = 60_000;
const SETTINGS = ["TUTOR_TURNS_PER_10_MIN", "TUTOR_TURNS_PER_10_MIN_PER_ADDRESS", "TUTOR_REPORTS_PER_10_MIN", "TUTOR_REPORTS_PER_10_MIN_PER_ADDRESS", "TUTOR_TURNS_PER_DAY", "TUTOR_ADDRESS_DAY_SHARE", "TUTOR_DISABLED"];

type Post = (req: Request) => Promise<Response>;
let turnRoute: Post;
let reportRoute: Post;
let limits: typeof import("@/lib/rate-limit");
let logged: string[];

function post(route: Post, address: string, body: unknown): Promise<Response> {
  return route(new Request("http://x/api", { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": address }, body: typeof body === "string" ? body : JSON.stringify(body) }));
}
const say = (address: string, token: string | null, over: object = {}) => post(turnRoute, address, { itemId: ITEM, token, message: "Where do I start?", ...over });
const errorOf = async (r: Response) => ((await r.json()) as { error: string }).error;
const tokenOf = async (r: Response) => ((await r.json()) as { token: string }).token;
/** A signed token for a chat in a given state. */
const tokenWith = (over: Partial<TutorState> = {}) => seal({ ...newState(ITEM), ...over });
const oldToken = () => {
  const s = newState(ITEM);
  delete s.cid;
  return seal(s);
};
/** A chat that has used every hint and step, so "Show me the answer" is open. */
const allHelpUsed = () => {
  const item = getItem(ITEM)!;
  return tokenWith({ hintLevel: item.hints.length, stepsShown: item.workedSolution.length - 1 });
};

beforeEach(async () => {
  for (const name of SETTINGS) vi.stubEnv(name, undefined);
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-12T08:00:00Z") });
  logged = [];
  for (const m of ["log", "error"] as const) vi.spyOn(console, m).mockImplementation((...a) => void logged.push(a.join(" ")));
  model.calls = 0;
  vi.resetModules(); // empty limits for every test
  limits = await import("@/lib/rate-limit");
  turnRoute = (await import("@/app/api/turn/route")).POST;
  reportRoute = (await import("@/app/api/report/route")).POST;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("messages", () => {
  it("lets 30 learners on one address send a message a minute for 10 minutes", async () => {
    const tokens: (string | null)[] = Array(30).fill(null);
    for (let minute = 0; minute < 10; minute++) {
      for (let n = 0; n < 30; n++) {
        const r = await say("school", tokens[n]);
        expect(r.status).toBe(200);
        tokens[n] = await tokenOf(r);
      }
      vi.advanceTimersByTime(MINUTE);
    }
    expect(new Set(tokens.map((t) => open(t!)!.cid)).size).toBe(30);
  });

  it("refuses the 41st message of one conversation, and lets it go on when the 10 minutes have passed", async () => {
    let token: string | null = null;
    for (let n = 0; n < 40; n++) {
      const r = await say("home", token);
      expect(r.status).toBe(200);
      token = await tokenOf(r);
    }
    const refused = await say("home", token);
    expect(refused.status).toBe(429);
    expect(await errorOf(refused)).toContain("Take a short break");
    expect((await say("elsewhere", token)).status).toBe(429); // the limit goes with the conversation
    expect((await say("home", null)).status).toBe(200); // and does not stop the others on the address
    vi.advanceTimersByTime(10 * MINUTE);
    expect((await say("home", token)).status).toBe(200);
  });

  it("refuses an address that keeps opening new conversations after 400", async () => {
    for (let n = 0; n < 400; n++) expect((await say("script", null)).status).toBe(200);
    const refused = await say("script", null);
    expect(refused.status).toBe(429);
    expect(await errorOf(refused)).toBe("Many people on this connection are using the tutor right now. Please try again in a few minutes.");
    expect((await say("other", null)).status).toBe(200);
  });

  it("refuses a forged or changed token, which counts on the address and calls no model", async () => {
    vi.stubEnv("TUTOR_TURNS_PER_10_MIN_PER_ADDRESS", "5");
    const [body, sig] = tokenWith().split(".");
    for (let n = 0; n < 5; n++) {
      const changed = { ...JSON.parse(Buffer.from(body, "base64url").toString()), cid: `mine-${n}` };
      expect((await say("forger", `${Buffer.from(JSON.stringify(changed)).toString("base64url")}.${sig}`)).status).toBe(400);
    }
    expect((await say("forger", null)).status).toBe(429);
    expect(model.calls).toBe(0);
  });

  it("gives a token saved without an id one on its next message, and keeps it", async () => {
    const first = await say("phone", oldToken());
    expect(first.status).toBe(200);
    const token = await tokenOf(first);
    const cid = open(token)!.cid;
    expect(cid).toBeTruthy();
    expect(open(await tokenOf(await say("phone", token)))!.cid).toBe(cid);
  });

  it("never logs an address, a conversation id or learner text", async () => {
    const token = await tokenOf(await say("203.0.113.9", null));
    await say("203.0.113.9", token);
    const all = logged.join("\n");
    expect(all).toContain(ITEM);
    for (const secret of ["203.0.113.9", open(token)!.cid!, "Where do I start?"]) expect(all).not.toContain(secret);
  });
});

describe("the day's total", () => {
  it("stops one address at half of it while another still gets through, until the total is used", async () => {
    vi.stubEnv("TUTOR_TURNS_PER_DAY", "10");
    for (let n = 0; n < 5; n++) expect((await say("a", null)).status).toBe(200);
    const refused = await say("a", null);
    expect(refused.status).toBe(429);
    expect(await errorOf(refused)).toContain("this connection");
    for (let n = 0; n < 5; n++) expect((await say("b", null)).status).toBe(200);
    expect(await errorOf(await say("c", null))).toContain("very busy day");
    vi.setSystemTime(new Date("2027-01-13T00:00:01Z"));
    expect((await say("a", null)).status).toBe(200);
  });

  it("is 2,000 by default, 1,000 for one address", () => {
    for (let n = 0; n < 1000; n++) expect(limits.spendToday("a")).toBe("ok");
    expect(limits.spendToday("a")).toBe("address");
    for (let n = 0; n < 1000; n++) expect(limits.spendToday("b")).toBe("ok");
    expect(limits.spendToday("c")).toBe("total");
  });

  it("is not used by anything that calls no model", async () => {
    vi.stubEnv("TUTOR_TURNS_PER_DAY", "2"); // one per address
    expect((await post(turnRoute, "a", "not json")).status).toBe(400);
    expect((await say("a", null, { message: " " })).status).toBe(400);
    expect((await say("a", null, { itemId: "no-such-question" })).status).toBe(404);
    expect((await say("a", "forged.token")).status).toBe(400);
    expect((await say("a", null, { action: "reveal" })).status).toBe(409);
    expect((await say("a", allHelpUsed(), { action: "reveal", message: "" })).status).toBe(200);
    expect((await say("a", tokenWith({ done: true }))).status).toBe(200);
    expect((await say("a", tokenWith({ turns: MAX_TURNS }))).status).toBe(200);
    expect((await post(reportRoute, "a", { token: "forged.token" })).status).toBe(400);
    expect(model.calls).toBe(0);
    expect((await say("a", null)).status).toBe(200);
    expect(model.calls).toBeGreaterThan(0);
    expect((await say("a", null)).status).toBe(429);
    // The answer button still works when the day's share is used up.
    expect((await say("a", allHelpUsed(), { action: "reveal", message: "" })).status).toBe(200);
  });
});

describe("teacher reports", () => {
  it("have their own allowance: 10 per conversation, apart from messages", async () => {
    const token = tokenWith();
    for (let n = 0; n < 40; n++) expect((await say("a", token)).status).toBe(200);
    for (let n = 0; n < 10; n++) expect((await post(reportRoute, "a", { token })).status).toBe(200);
    expect((await post(reportRoute, "a", { token })).status).toBe(429);
    expect((await post(reportRoute, "a", { token: tokenWith() })).status).toBe(200);
  });

  it("allow 100 per address, tokens without an id included", async () => {
    for (let n = 0; n < 100; n++) expect((await post(reportRoute, "a", { token: oldToken() })).status).toBe(200);
    expect((await post(reportRoute, "a", { token: oldToken() })).status).toBe(429);
    expect((await say("a", null)).status).toBe(200);
  });

  it("count toward the day's total", async () => {
    vi.stubEnv("TUTOR_TURNS_PER_DAY", "2");
    expect((await post(reportRoute, "a", { token: tokenWith() })).status).toBe(200);
    expect((await post(reportRoute, "a", { token: tokenWith() })).status).toBe(429);
    expect((await say("a", null)).status).toBe(429);
  });
});

describe("many keys at once", () => {
  it("keeps a conversation at its limit when more than 10,000 keys are held", () => {
    for (let n = 0; n < 40; n++) limits.allow("full", 40);
    for (let n = 0; n < 10_500; n++) limits.allow(`k${n}`, 40);
    expect(limits.allow("full", 40)).toBe(false);
  });

  it("drops the expired keys first, then the oldest", () => {
    limits.allow("expired", 1);
    vi.advanceTimersByTime(10 * MINUTE);
    limits.allow("early", 2);
    vi.advanceTimersByTime(1);
    for (let n = 0; n < 9_999; n++) limits.allow(`k${n}`, 2);
    // "expired" made the room, so "early" still has its one hit
    expect(limits.allow("early", 2)).toBe(true);
    expect(limits.allow("early", 2)).toBe(false);
    // full of live keys: the oldest, k0, makes room and starts again; the newest keeps its count
    limits.allow("one-more", 2);
    expect(limits.allow("k9998", 2)).toBe(true);
    expect(limits.allow("k9998", 2)).toBe(false);
    expect([limits.allow("k0", 2), limits.allow("k0", 2)]).toEqual([true, true]);
  });
});

it("counts one IPv6 connection once, whichever of its addresses it uses", () => {
  const key = (a: string) => limits.connectionKey(new Request("http://x", { headers: { "x-forwarded-for": a } }));
  expect(key("2001:db8:0:12::1")).toBe(key("2001:0DB8:0000:0012:aaaa:bbbb:cccc:dddd"));
  expect(key("2001:db8::1")).toBe(key("2001:db8:0:0:9:9:9:9"));
  expect(key("2001:db8:0:12::1")).not.toBe(key("2001:db8:0:13::1"));
  expect(key("203.0.113.9")).toBe("203.0.113.9");
  expect(key("::ffff:203.0.113.9")).not.toBe(key("::ffff:203.0.113.10"));
});

it("uses the default when a setting is empty or not a number", () => {
  vi.stubEnv("TUTOR_TURNS_PER_10_MIN", "");
  vi.stubEnv("TUTOR_TURNS_PER_10_MIN_PER_ADDRESS", "lots");
  expect(limits.LIMITS.turnsPerConversation()).toBe(40);
  expect(limits.LIMITS.turnsPerAddress()).toBe(400);
});
