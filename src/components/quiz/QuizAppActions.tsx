"use client";

import InstallButton from "@/components/layout/InstallButton";
import QuizAlertsButton from "./QuizAlertsButton";

/** Install App (hidden once installed) next to the quiz alerts toggle. */
export default function QuizAppActions() {
  return (
    <div className="quiz-app-actions">
      <InstallButton className="quiz-app-btn" />
      <QuizAlertsButton />
    </div>
  );
}
