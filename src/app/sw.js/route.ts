// The service worker, served at /sw.js. It is built once per deploy, so VERSION changes with every
// deploy and the browser swaps the new worker in (and drops the old pages) on the next visit.
// Pages: network first, the saved copy when there is no connection. Built files and pictures: saved copy first.
// /api/* is never touched: answers always come from the server.

import { createHash } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { ITEMS } from "@/content/items";

export const dynamic = "force-static";

const VERSION = Date.now().toString(36);

const PAGES = ["/", "/progress", "/how-it-works", ...ITEMS.map((i) => `/tutor/${i.id}`)];

function illustrations(): { urls: string[]; hash: string } {
  try {
    const dir = path.join(process.cwd(), "public", "illustrations");
    const files = readdirSync(dir).filter((f) => /\.(webp|png|jpe?g|svg)$/.test(f)).sort();
    const hash = createHash("sha256");
    for (const f of files) hash.update(`${f}:${statSync(path.join(dir, f)).size};`);
    return { urls: files.map((f) => `/illustrations/${f}`), hash: hash.digest("hex").slice(0, 10) };
  } catch {
    return { urls: [], hash: "none" };
  }
}

function worker(): string {
  const art = illustrations();
  return `// AI Tutor service worker, version ${VERSION}
const VERSION = ${JSON.stringify(VERSION)};
const PAGE_CACHE = "ai-tutor-pages-" + VERSION;
const ART_CACHE = "ai-tutor-art-" + ${JSON.stringify(art.hash)};
const PAGES = ${JSON.stringify(PAGES)};
const ART = ${JSON.stringify(art.urls)};
const EXTRA = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/icon.svg", "/favicon.ico"];
const NETWORK_WAIT_MS = 4000;

const OFFLINE_HTML = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>No connection · AI Tutor</title><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#0A0C10"><h1 style="color:#143466">No connection</h1><p>This page has not been saved on your phone yet. Your questions and progress are still here.</p><p><a href="/" style="color:#143466;font-weight:600">Open your questions</a></p></body></html>';

// Built files have their hash in the name, so one saved by an older version can be reused as is.
async function fromOlderCache(url) {
  if (!url.startsWith("/_next/static/")) return undefined;
  return caches.match(url);
}

async function save(cache, url) {
  if (await cache.match(url)) return;
  const old = await fromOlderCache(url);
  if (old) return cache.put(url, old);
  const res = await fetch(url, { cache: "no-cache" });
  if (res.ok) await cache.put(url, res);
}

function builtFiles(html) {
  const out = new Set();
  for (const m of html.matchAll(/\\/_next\\/static\\/[^"'\\s\\\\)<>]+/g)) out.add(m[0]);
  return [...out];
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGE_CACHE);
      const files = new Set(EXTRA);
      await Promise.allSettled(
        PAGES.map(async (p) => {
          const res = await fetch(p, { cache: "no-cache" });
          if (!res.ok) return;
          const html = await res.clone().text();
          await cache.put(p, res);
          builtFiles(html).forEach((f) => files.add(f));
        }),
      );
      await Promise.allSettled([...files].map((f) => save(cache, f)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("ai-tutor-") && name !== PAGE_CACHE && name !== ART_CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

// The page asks for the pictures only when Low data is off, so a Low data learner never downloads them.
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "save-art") {
    event.waitUntil(caches.open(ART_CACHE).then((cache) => Promise.allSettled(ART.map((u) => save(cache, u)))));
  } else if (data.type === "version" && event.ports && event.ports[0]) {
    event.ports[0].postMessage(VERSION);
  }
});

async function networkFirst(request) {
  const cache = await caches.open(PAGE_CACHE);
  const key = new URL(request.url).pathname;
  const network = fetch(request).then(async (res) => {
    if (res.ok && res.type === "basic") await cache.put(key, res.clone());
    return res;
  });
  const saved = await cache.match(key);
  if (!saved) {
    try {
      return await network;
    } catch {
      return (await caches.match(key)) || new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
  }
  // A slow connection should not keep a saved page from opening.
  const timeout = new Promise((resolve) => setTimeout(() => resolve(saved), NETWORK_WAIT_MS));
  return Promise.race([network.catch(() => saved), timeout]);
}

async function cacheFirst(request, cacheName) {
  const hit = await caches.match(request.url);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") {
    const cache = await caches.open(cacheName);
    await cache.put(request.url, res.clone());
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname === "/sw.js") return;
  // Next.js's in-app page data: straight to the network. When it fails, Next.js loads the page in full, which is served below.
  if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith("/illustrations/")) {
    event.respondWith(cacheFirst(request, ART_CACHE));
  } else if (url.pathname.startsWith("/_next/static/") || ["image", "font", "script", "style"].includes(request.destination)) {
    event.respondWith(cacheFirst(request, PAGE_CACHE));
  } else {
    event.respondWith(networkFirst(request));
  }
});
`;
}

export function GET() {
  return new Response(worker(), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}
