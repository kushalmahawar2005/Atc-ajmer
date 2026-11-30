"use client";

import { useActionState, useEffect, useState } from "react";
import { saveQuiz } from "@/app/admin/quizzes/actions";
import type { Question } from "@/lib/quiz/validation";

const LETTERS = "ABCD";

type Draft = { text: string; options: string[]; correct: number; explanation: string };

function emptyQuestion(): Draft {
  return { text: "", options: ["", "", "", ""], correct: -1, explanation: "" };
}

/**
 * Five question cards. The correct answer is picked by clicking the option's
 * letter, which turns that option green, so it is hard to save the wrong key.
 */
export default function QuizEditor({
  quiz,
  defaultDate,
  onSaved,
}: {
  quiz?: { id: number; title: string; quizDate: string; published: boolean; questions: Question[] };
  defaultDate?: string;
  onSaved?: () => void;
}) {
  const [state, action, pending] = useActionState(saveQuiz, {});
  const [problem, setProblem] = useState<{ index: number; message: string } | null>(null);
  const [questions, setQuestions] = useState<Draft[]>(
    () => quiz?.questions.map((q) => ({ ...q, options: [...q.options] })) ?? Array.from({ length: 5 }, emptyQuestion),
  );

  useEffect(() => {
    if (state.success && onSaved) {
      const timer = setTimeout(onSaved, 900);
      return () => clearTimeout(timer);
    }
  }, [state, onSaved]);

  const update = (i: number, patch: Partial<Draft>) => {
    setQuestions((list) => list.map((q, index) => (index === i ? { ...q, ...patch } : q)));
    setProblem(null);
  };

  /** First thing stopping a save, in plain words, so the admin knows where to look. */
  function findProblem(): { index: number; message: string } | null {
    for (const [i, q] of questions.entries()) {
      const n = `Q${i + 1}`;
      if (!q.text.trim()) return { index: i, message: `${n}: question is empty.` };
      const blank = q.options.findIndex((o) => !o.trim());
      if (blank >= 0) return { index: i, message: `${n}: option ${LETTERS[blank]} is empty.` };
      const lower = q.options.map((o) => o.trim().toLowerCase());
      if (new Set(lower).size < 4) return { index: i, message: `${n}: two options are the same. All four must be different.` };
      if (q.correct < 0) return { index: i, message: `${n}: correct answer not chosen. Click the A / B / C / D circle of the right option.` };
      if (!q.explanation.trim()) return { index: i, message: `${n}: explanation is empty.` };
    }
    return null;
  }

  const complete = questions.filter(
    (q) => q.text.trim() && q.options.every((o) => o.trim()) && q.correct >= 0 && q.explanation.trim(),
  ).length;

  return (
    <form
      action={action}
      className="qz-editor"
      onSubmit={(event) => {
        const found = findProblem();
        setProblem(found);
        if (found) {
          event.preventDefault();
          event.currentTarget
            .querySelectorAll(".qz-card")
            [found.index]?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }}
    >
      <input type="hidden" name="id" value={quiz?.id ?? 0} />

      <div className="qz-meta">
        <div className="adm-field">
          <label htmlFor={`title-${quiz?.id ?? "new"}`}>Quiz title</label>
          <input
            id={`title-${quiz?.id ?? "new"}`}
            name="title"
            required
            maxLength={200}
            defaultValue={quiz?.title ?? "Daily Current Affairs Quiz"}
          />
        </div>
        <div className="adm-field">
          <label htmlFor={`date-${quiz?.id ?? "new"}`}>Date (India time)</label>
          <input
            id={`date-${quiz?.id ?? "new"}`}
            type="date"
            name="quizDate"
            required
            defaultValue={quiz?.quizDate ?? defaultDate}
          />
        </div>
      </div>

      {questions.map((q, i) => (
        <section className={`qz-card${problem?.index === i ? " has-problem" : ""}`} key={i}>
          <header className="qz-card-head">
            <span className="qz-num">Q{i + 1}</span>
            {q.correct >= 0 ? (
              <span className="qz-answer-tag">Answer: {LETTERS[q.correct]}</span>
            ) : (
              <span className="qz-answer-tag is-missing">
                <i className="fas fa-hand-pointer" aria-hidden="true" /> Click A / B / C / D to mark the correct answer
              </span>
            )}
          </header>

          <textarea
            className="qz-question"
            name={`q${i}`}
            required
            maxLength={2000}
            placeholder="Type the question…"
            value={q.text}
            onChange={(e) => update(i, { text: e.target.value })}
          />

          <div className="qz-options">
            {q.options.map((option, j) => (
              <div className={`qz-option${q.correct === j ? " is-correct" : ""}`} key={j}>
                <button
                  type="button"
                  className="qz-letter"
                  title="Mark as correct answer"
                  aria-pressed={q.correct === j}
                  onClick={() => update(i, { correct: j })}
                >
                  {q.correct === j ? <i className="fas fa-check" aria-hidden="true" /> : LETTERS[j]}
                </button>
                <input
                  name={`q${i}o${j}`}
                  required
                  maxLength={500}
                  placeholder={`Option ${LETTERS[j]}`}
                  value={option}
                  onChange={(e) =>
                    update(i, { options: q.options.map((o, k) => (k === j ? e.target.value : o)) })
                  }
                />
              </div>
            ))}
          </div>
          <input type="hidden" name={`q${i}correct`} value={q.correct >= 0 ? q.correct : ""} />

          <textarea
            className="qz-explanation"
            name={`q${i}explanation`}
            required
            maxLength={4000}
            placeholder="Explanation shown after the student submits…"
            value={q.explanation}
            onChange={(e) => update(i, { explanation: e.target.value })}
          />
        </section>
      ))}

      <div className="qz-savebar">
        <label className="qz-switch">
          <input type="checkbox" name="published" defaultChecked={quiz?.published ?? true} />
          <span className="qz-switch-track" aria-hidden="true" />
          Publish
          <span className="adm-muted">(a future date stays hidden until that day)</span>
        </label>
        <span className="qz-progress">{complete}/5 questions ready</span>
        {problem ? (
          <span role="alert" className="qz-msg is-error">{problem.message}</span>
        ) : (
          (state.error || state.success) && (
            <span role="status" className={state.error ? "qz-msg is-error" : "qz-msg is-ok"}>
              {state.error || state.success}
            </span>
          )
        )}
        <button className="adm-btn adm-btn-primary" disabled={pending}>
          {pending ? "Saving…" : "Save quiz"}
        </button>
      </div>
    </form>
  );
}
