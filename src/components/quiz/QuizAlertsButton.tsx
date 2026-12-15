"use client";

import { useQuizAlerts } from "@/lib/use-quiz-alerts";

/** "Get quiz alerts" toggle. Renders nothing where push cannot work. */
export default function QuizAlertsButton({ className = "" }: { className?: string }) {
  const { state, busy, enable, disable } = useQuizAlerts();

  if (state === "off")
    return (
      <button type="button" className={`quiz-alerts-btn ${className}`} onClick={() => void enable()} disabled={busy}>
        <i className={busy ? "fas fa-spinner fa-spin" : "fas fa-bell"} aria-hidden="true" />
        {busy ? "Turning on…" : "Get quiz alerts"}
      </button>
    );

  if (state === "on")
    return (
      <span className={`quiz-alerts-on ${className}`}>
        <i className="fas fa-bell" aria-hidden="true" /> Quiz alerts on
        <button type="button" onClick={() => void disable()} disabled={busy}>
          Turn off
        </button>
      </span>
    );

  if (state === "denied")
    return (
      <span className={`quiz-alerts-blocked ${className}`}>
        <i className="fas fa-bell-slash" aria-hidden="true" /> Alerts are blocked. Allow notifications for this site in
        your browser settings.
      </span>
    );

  return null;
}
