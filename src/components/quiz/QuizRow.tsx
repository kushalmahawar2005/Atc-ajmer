"use client";

import { useState } from "react";
import DeleteButton from "@/components/admin/DeleteButton";
import { deleteQuiz } from "@/app/admin/quizzes/actions";
import { parseExam, type Question } from "@/lib/quiz/validation";
import QuizEditor from "./QuizEditor";

type Quiz = {
  id: number;
  exam: string;
  title: string;
  quizDate: string;
  published: boolean;
  questions: Question[];
  notifiedAt: Date | null;
  notifiedCount: number | null;
};

function prettyDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function QuizRow({ quiz, today, attempts }: { quiz: Quiz; today: string; attempts: number }) {
  const [editing, setEditing] = useState(false);

  const status = !quiz.published
    ? { label: "Draft", cls: "adm-badge-off" }
    : quiz.quizDate > today
      ? { label: "Scheduled", cls: "qz-badge-scheduled" }
      : quiz.quizDate === today
        ? { label: "Live today", cls: "adm-badge-on" }
        : { label: "Past", cls: "qz-badge-past" };

  return (
    <div className={`qz-row${editing ? " is-open" : ""}`}>
      <div className="qz-row-main">
        <div className="qz-date">
          <span className="qz-date-day">{quiz.quizDate.slice(8)}</span>
          <span className="qz-date-mon">
            {new Date(`${quiz.quizDate}T00:00:00`).toLocaleDateString("en-IN", { month: "short" })}
          </span>
        </div>
        <div className="qz-row-text">
          <div className="qz-row-title">{quiz.title}</div>
          <div className="adm-muted">
            {prettyDate(quiz.quizDate)} · {attempts} {attempts === 1 ? "attempt" : "attempts"}
            {quiz.notifiedAt && (
              <>
                {" "}
                · <i className="fas fa-bell" aria-hidden="true" /> Alert sent
                {quiz.notifiedCount !== null &&
                  ` to ${quiz.notifiedCount} ${quiz.notifiedCount === 1 ? "device" : "devices"}`}
              </>
            )}
          </div>
        </div>
        <span className={`adm-badge ${status.cls}`}>{status.label}</span>
        <div className="qz-row-actions">
          <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => setEditing(!editing)}>
            <i className={editing ? "fas fa-chevron-up" : "fas fa-pen"} aria-hidden="true" /> {editing ? "Close" : "Edit"}
          </button>
          <DeleteButton action={deleteQuiz} id={quiz.id} />
        </div>
      </div>
      {editing && (
        <div className="qz-row-editor">
          <QuizEditor exam={parseExam(quiz.exam)} quiz={quiz} onSaved={() => setEditing(false)} />
        </div>
      )}
    </div>
  );
}
