"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// document.referrer never changes during client-side navigation, so only the
// first view of a visit carries it; otherwise every page would credit Google.
let sentReferrer = false;

/** Sends one anonymous page view per route change to /api/track. */
export default function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    const referrer = sentReferrer ? "" : document.referrer;
    sentReferrer = true;
    const body = JSON.stringify({ path: pathname, referrer });
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}
