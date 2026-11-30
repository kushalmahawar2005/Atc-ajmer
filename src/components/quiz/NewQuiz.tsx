"use client";

import { useState } from "react";
import QuizEditor from "./QuizEditor";

export default function NewQuiz({ defaultDate }: { defaultDate: string }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button type="button" className="adm-btn adm-btn-primary qz-new" onClick={() => setOpen(true)}>
        <i className="fas fa-plus" aria-hidden="true" /> New quiz
      </button>
    );
  }

  return (
    <div className="adm-panel qz-editor-panel">
      <div className="adm-panel-head">
        <div className="adm-panel-title">New quiz</div>
        <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      <QuizEditor defaultDate={defaultDate} onSaved={() => setOpen(false)} />
    </div>
  );
}
