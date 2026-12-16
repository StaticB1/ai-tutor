"use client";

import { useEffect } from "react";
import { store } from "@/lib/client/store";

/** Registers /sw.js so the app opens without a connection, and saves the pictures unless Low data is on. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const saveArt = () => {
      if (store.prefs().lowData) return;
      navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: "save-art" })).catch(() => {});
    };
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(saveArt)
      .catch(() => {
        // no offline copy this time; the site works as before
      });
  }, []);
  return null;
}
