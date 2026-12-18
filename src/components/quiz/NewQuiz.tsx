"use client";

import { useState } from "react";
import { EXAMS, type Exam } from "@/lib/quiz/validation";
import QuizEditor from "./QuizEditor";

export default function NewQuiz({ exam, defaultDate }: { exam: Exam; defaultDate: string }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button type="button" className="adm-btn adm-btn-primary qz-new" onClick={() => setOpen(true)}>
        <i className="fas fa-plus" aria-hidden="true" /> New {EXAMS[exam]} quiz
      </button>
    );
  }

  return (
    <div className="adm-panel qz-editor-panel">
      <div className="adm-panel-head">
        <div className="adm-panel-title">New {EXAMS[exam]} quiz</div>
        <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      <QuizEditor exam={exam} defaultDate={defaultDate} onSaved={() => setOpen(false)} />
    </div>
  );
}
