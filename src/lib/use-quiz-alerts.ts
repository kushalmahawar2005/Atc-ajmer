"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Quiz alert (web push) state shared by every alerts button on the page.
 *
 * - unsupported:   this browser cannot receive push at all
 * - needs-install: iPhone/iPad Safari, where push only works in the installed app
 * - denied:        the person blocked notifications for this site
 * - off / on:      ready to turn on / already on
 */
export type AlertState = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";

let state: AlertState = "loading";
let started = false;
const listeners = new Set<() => void>();

function set(next: AlertState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

async function registration() {
  // The service worker is registered on load in production; register it here
  // too so alerts also work before that has happened (and in development).
  return (await navigator.serviceWorker.getRegistration()) ?? navigator.serviceWorker.register("/sw.js");
}

function toBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

function send(method: "POST" | "DELETE", body: unknown) {
  return fetch("/api/push", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

async function detect() {
  const pushReady = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!pushReady) return set(isIos() && !isStandalone() ? "needs-install" : "unsupported");
  if (Notification.permission === "denied") return set("denied");
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (sub && Notification.permission === "granted") {
    set("on");
    // Re-send once per visit so the server list heals if it ever lost this device.
    send("POST", sub.toJSON()).catch(() => {});
  } else set("off");
}

export function useQuizAlerts() {
  const [, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const listener = () => setTick((tick) => tick + 1);
    listeners.add(listener);
    if (!started) {
      started = true;
      detect().catch(() => set("unsupported"));
    }
    return () => {
      listeners.delete(listener);
    };
  }, []);

  /** Asks for permission and subscribes. Must run from a tap or click. */
  const enable = useCallback(async () => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return set(permission === "denied" ? "denied" : "off");
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const res = await fetch("/api/push");
      if (!res.ok) throw new Error("no key");
      const { publicKey } = (await res.json()) as { publicKey: string };
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) }));
      const saved = await send("POST", sub.toJSON());
      if (!saved.ok) throw new Error("not saved");
      set("on");
      return true;
    } catch (error) {
      console.warn("[alerts] could not turn on:", error);
      set("off");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (sub) {
        await send("DELETE", { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe();
      }
      set("off");
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, enable, disable };
}
