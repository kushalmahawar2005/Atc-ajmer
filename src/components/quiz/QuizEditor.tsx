"use client";

import { useActionState, useEffect, useState } from "react";
import { saveQuiz } from "@/app/admin/quizzes/actions";
import type { Exam, Question, Translation } from "@/lib/quiz/validation";

const LETTERS = "ABCD";

type Lang = "en" | "hi";
type Draft = { text: string; options: string[]; correct: number; explanation: string; hi: Translation };

function emptyBlock(): Translation {
  return { text: "", options: ["", "", "", ""], explanation: "" };
}

function emptyQuestion(): Draft {
  return { ...emptyBlock(), correct: -1, hi: emptyBlock() };
}

function toDraft(q: Question): Draft {
  return {
    ...q,
    options: [...q.options],
    hi: q.hi ? { ...q.hi, options: [...q.hi.options] } : emptyBlock(),
  };
}

/** The English or Hindi text of a question. */
function blockOf(q: Draft, lang: Lang): Translation {
  return lang === "hi" ? q.hi : q;
}

function blockReady(b: Translation) {
  return Boolean(b.text.trim() && b.options.every((o) => o.trim()) && b.explanation.trim());
}

const COPY = {
  en: {
    question: "Type the question…",
    option: "Option",
    explanation: "Explanation shown after the student submits…",
    prefix: "",
  },
  hi: {
    question: "प्रश्न हिंदी में लिखें…",
    option: "विकल्प",
    explanation: "हिंदी में व्याख्या (सबमिट के बाद दिखेगी)…",
    prefix: "hi",
  },
};

/**
 * Five question cards. The correct answer is picked by clicking the option's
 * letter, which turns that option green, so it is hard to save the wrong key.
 */
export default function QuizEditor({
  exam,
  quiz,
  defaultDate,
  onSaved,
}: {
  exam: Exam;
  quiz?: { id: number; title: string; quizDate: string; published: boolean; questions: Question[] };
  defaultDate?: string;
  onSaved?: () => void;
}) {
  const [state, action, pending] = useActionState(saveQuiz, {});
  const [problem, setProblem] = useState<{ index: number; message: string } | null>(null);
  const [questions, setQuestions] = useState<Draft[]>(
    () => quiz?.questions.map(toDraft) ?? Array.from({ length: 5 }, emptyQuestion),
  );
  // RAS quizzes are written twice: the switch shows one language at a time.
  const bilingual = exam === "ras";
  const langs: Lang[] = bilingual ? ["en", "hi"] : ["en"];
  const [lang, setLang] = useState<Lang>("en");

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

  const updateBlock = (i: number, l: Lang, patch: Partial<Translation>) => {
    setQuestions((list) =>
      list.map((q, index) =>
        index !== i ? q : l === "hi" ? { ...q, hi: { ...q.hi, ...patch } } : { ...q, ...patch },
      ),
    );
    setProblem(null);
  };

  /** First thing stopping a save, in plain words, so the admin knows where to look. */
  function findProblem(): { index: number; lang: Lang; message: string } | null {
    for (const l of langs) {
      const where = bilingual ? (l === "hi" ? " (Hindi)" : " (English)") : "";
      for (const [i, q] of questions.entries()) {
        const n = `Q${i + 1}${where}`;
        const b = blockOf(q, l);
        if (!b.text.trim()) return { index: i, lang: l, message: `${n}: question is empty.` };
        const blank = b.options.findIndex((o) => !o.trim());
        if (blank >= 0) return { index: i, lang: l, message: `${n}: option ${LETTERS[blank]} is empty.` };
        const lower = b.options.map((o) => o.trim().toLowerCase());
        if (new Set(lower).size < 4)
          return { index: i, lang: l, message: `${n}: two options are the same. All four must be different.` };
        if (q.correct < 0)
          return {
            index: i,
            lang: l,
            message: `${n}: correct answer not chosen. Click the A / B / C / D circle of the right option.`,
          };
        if (!b.explanation.trim()) return { index: i, lang: l, message: `${n}: explanation is empty.` };
      }
    }
    return null;
  }

  const readyIn = (l: Lang) => questions.filter((q) => q.correct >= 0 && blockReady(blockOf(q, l))).length;
  const complete = questions.filter((q) => q.correct >= 0 && langs.every((l) => blockReady(blockOf(q, l)))).length;

  return (
    <form
      action={action}
      className="qz-editor"
      onSubmit={(event) => {
        const found = findProblem();
        setProblem(found);
        if (found) {
          event.preventDefault();
          setLang(found.lang);
          const form = event.currentTarget;
          requestAnimationFrame(() =>
            form.querySelectorAll(".qz-card")[found.index]?.scrollIntoView({ behavior: "smooth", block: "center" }),
          );
        }
      }}
    >
      <input type="hidden" name="id" value={quiz?.id ?? 0} />
      <input type="hidden" name="exam" value={exam} />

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

      {bilingual && (
        <div className="qz-lang-switch" role="group" aria-label="Language being edited">
          {langs.map((l) => (
            <button
              type="button"
              key={l}
              className={l === lang ? "is-active" : ""}
              aria-pressed={l === lang}
              onClick={() => setLang(l)}
            >
              {l === "hi" ? "हिंदी" : "English"}
              <span className="qz-lang-count">{readyIn(l)}/5</span>
            </button>
          ))}
          <span className="adm-muted">
            Write each question in both languages. The correct answer is shared.
          </span>
        </div>
      )}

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

          {langs.map((l) => {
            const b = blockOf(q, l);
            const { prefix } = COPY[l];
            return (
              <div className="qz-lang-block" key={l} hidden={l !== lang} lang={l}>
                <textarea
                  className="qz-question"
                  name={`q${i}${prefix}`}
                  maxLength={2000}
                  placeholder={COPY[l].question}
                  value={b.text}
                  onChange={(e) => updateBlock(i, l, { text: e.target.value })}
                />

                <div className="qz-options">
                  {b.options.map((option, j) => (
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
                        name={`q${i}${prefix}o${j}`}
                        maxLength={500}
                        placeholder={`${COPY[l].option} ${LETTERS[j]}`}
                        value={option}
                        onChange={(e) =>
                          updateBlock(i, l, { options: b.options.map((o, k) => (k === j ? e.target.value : o)) })
                        }
                      />
                    </div>
                  ))}
                </div>

                <textarea
                  className="qz-explanation"
                  name={`q${i}${prefix}explanation`}
                  maxLength={4000}
                  placeholder={COPY[l].explanation}
                  value={b.explanation}
                  onChange={(e) => updateBlock(i, l, { explanation: e.target.value })}
                />
              </div>
            );
          })}
          <input type="hidden" name={`q${i}correct`} value={q.correct >= 0 ? q.correct : ""} />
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
