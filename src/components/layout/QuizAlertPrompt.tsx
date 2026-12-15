"use client";

import { useEffect, useState } from "react";
import { useQuizAlerts } from "@/lib/use-quiz-alerts";

const DISMISS_KEY = "atc_alert_prompt_dismissed";
const SNOOZE_DAYS = 7;

/**
 * In the installed app only: a small card, a few seconds after opening,
 * offering a notification whenever a new daily quiz goes live. "Not now"
 * hides it for a week; it never shows once alerts are on or blocked.
 */
export default function QuizAlertPrompt() {
  const { state, busy, enable } = useQuizAlerts();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (state !== "off" || Notification.permission !== "default") return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    const dismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    if (Date.now() - dismissed < SNOOZE_DAYS * 86_400_000) return;
    const timer = setTimeout(() => setShow(true), 5000);
    return () => clearTimeout(timer);
  }, [state]);

  // Hide again once alerts are turned on (here or from another button).
  if (!show || state !== "off") return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setShow(false);
  };

  return (
    <div className="alert-prompt" role="dialog" aria-label="Daily quiz alerts">
      <span className="alert-prompt-icon">
        <i className="fas fa-bell" aria-hidden="true" />
      </span>
      <div className="alert-prompt-text">
        <strong>Never miss a daily quiz</strong>
        <span>Get a notification the moment each new quiz goes live.</span>
      </div>
      <div className="alert-prompt-actions">
        <button type="button" className="alert-prompt-later" onClick={dismiss}>
          Not now
        </button>
        <button
          type="button"
          className="alert-prompt-on"
          disabled={busy}
          onClick={async () => {
            const ok = await enable();
            if (!ok) dismiss();
          }}
        >
          {busy ? "Turning on…" : "Turn on"}
        </button>
      </div>
    </div>
  );
}
