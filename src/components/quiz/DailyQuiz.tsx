"use client";
import { useRef, useState } from "react";
import QuizAppActions from "./QuizAppActions";
import { useLanguage } from "@/components/layout/LanguageProvider";
import type { Exam, grade, PublicQuestion } from "@/lib/quiz/validation";
type Quiz = {
  id: number;
  exam: Exam;
  title: string;
  quizDate: string;
  version: string;
  questions: PublicQuestion[];
};
function scoreMessage(correct: number, total: number) {
  const ratio = correct / total;
  if (ratio === 1) return "Perfect score! Outstanding.";
  if (ratio >= 0.8) return "Excellent work!";
  if (ratio >= 0.6) return "Good job, keep it up!";
  if (ratio >= 0.4) return "Nice try, you're getting there.";
  return "Keep practising, you'll improve.";
}

type Lang = "en" | "hi";

/** The question in the chosen language, falling back to English. */
function inLang<T extends { text: string; options: string[] }>(
  q: T & { hi?: Partial<T> },
  lang: Lang,
): T {
  return lang === "hi" && q.hi ? { ...q, ...q.hi } : q;
}

export default function DailyQuiz({ quiz }: { quiz: Quiz }) {
  // RAS quizzes come in Hindi too. Until the student picks, follow the
  // site-wide language switch in the header.
  const bilingual = quiz.questions.every((q) => q.hi);
  const site = useLanguage().lang;
  const [picked, setPicked] = useState<Lang | null>(null);
  const lang: Lang = bilingual ? (picked ?? site) : "en";
  const [answers, setAnswers] = useState<(number | null)[]>(
    Array(5).fill(null),
  );
  const [result, setResult] = useState<ReturnType<typeof grade> | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [website, setWebsite] = useState("");
  // One question per screen; the step after the last question holds the
  // contact details and the submit button.
  const [step, setStep] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const total = quiz.questions.length;
  const answeredCount = answers.filter((a) => a !== null).length;
  // Questions can be skipped: an unanswered one counts as "Skipped".
  const isAnswered = answers[step] !== null;
  const nextStep = step + 1;

  function goTo(next: number) {
    setStep(Math.max(0, Math.min(total, next)));
    // Keep the question card in view when the student is scrolled past it.
    requestAnimationFrame(() => {
      const form = formRef.current;
      if (form && form.getBoundingClientRect().top < 0)
        form.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // Enter on a question screen moves on; only the details screen submits.
    if (step < total) {
      goTo(nextStep);
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: quiz.id,
          version: quiz.version,
          answers,
          contact,
          website,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to submit. Please try again.");
      setResult(data);
      // Results replace the form, so bring the score into view at the top
      // (the student pressed Submit at the very bottom of the page).
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
        resultRef.current?.focus({ preventScroll: true });
      });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to submit. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="daily-quiz">
      <p className="quiz-date">
        {new Date(`${quiz.quizDate}T00:00:00Z`).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })}{" "}
        · 5 questions
      </p>
      <h2>{quiz.title}</h2>
      {bilingual && (
        <div
          className="quiz-lang"
          role="group"
          aria-label="Question language"
          data-no-translate
        >
          <span>Questions in</span>
          {(["en", "hi"] as const).map((l) => (
            <button
              type="button"
              key={l}
              lang={l}
              className={l === lang ? "is-active" : ""}
              aria-pressed={l === lang}
              onClick={() => setPicked(l)}
            >
              {l === "hi" ? "हिंदी" : "English"}
            </button>
          ))}
        </div>
      )}
      <p>
        One mark per correct answer. No negative marking. You can skip
        questions; answers and explanations appear after submission.
      </p>
      {result ? (
        <div
          ref={resultRef}
          tabIndex={-1}
          className="quiz-result"
          aria-label="Quiz results"
        >
          <div className="quiz-score">
            <div
              className="quiz-ring"
              style={
                {
                  "--pct": `${(result.correct / total) * 100}%`,
                } as React.CSSProperties
              }
              aria-hidden="true"
            >
              <span>
                <b>{result.correct}</b>/{total}
              </span>
            </div>
            <div className="quiz-score-text">
              <p className="quiz-score-kicker">Your score</p>
              <h3>{scoreMessage(result.correct, total)}</h3>
              <p>
                You got {result.correct} of {total} right
                {result.skipped > 0 && `, skipped ${result.skipped}`}. Review
                the answers and explanations below.
              </p>
            </div>
          </div>
          <div className="quiz-stats">
            <span className="is-correct">
              <i className="fas fa-circle-check" aria-hidden="true" />
              <b>{result.correct}</b> Correct
            </span>
            <span className="is-incorrect">
              <i className="fas fa-circle-xmark" aria-hidden="true" />
              <b>{result.incorrect}</b> Incorrect
            </span>
            <span className="is-skipped">
              <i className="fas fa-circle-minus" aria-hidden="true" />
              <b>{result.skipped}</b> Skipped
            </span>
            <span className="is-accuracy">
              <i className="fas fa-bullseye" aria-hidden="true" />
              <b>{result.accuracy}%</b> Accuracy
            </span>
          </div>
          <div className="quiz-actions">
            <a
              className="quiz-button"
              href={`/api/quiz/${quiz.id}/pdf${lang === "hi" ? "?lang=hi" : ""}`}
            >
              <i className="fas fa-file-arrow-down" aria-hidden="true" />{" "}
              Download PDF
            </a>
            <button
              type="button"
              className="quiz-button quiz-secondary"
              onClick={() => {
                setAnswers(Array(5).fill(null));
                setResult(null);
                setStep(0);
                requestAnimationFrame(() =>
                  document
                    .querySelector(".daily-quiz")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                );
              }}
            >
              <i className="fas fa-rotate-right" aria-hidden="true" /> Practise
              again
            </button>
          </div>
          <div className="quiz-result-alerts">
            <p>
              <b>Never miss a quiz.</b> Get a notification on your phone each
              day the new quiz goes live.
            </p>
            <QuizAppActions />
          </div>
          <h3 className="quiz-review-title">Answer review</h3>
          {result.questions.map((full, i) => {
            const q = inLang(full, lang);
            const status =
              q.selected === null
                ? "skipped"
                : q.selected === q.correct
                  ? "correct"
                  : "incorrect";
            return (
              <section
                className={`quiz-review is-${status}`}
                key={i}
                lang={lang}
                {...(bilingual && { "data-no-translate": "" })}
              >
                <header>
                  <span className="quiz-review-num">Q{i + 1}</span>
                  <span className={`quiz-pill is-${status}`}>
                    {status === "correct"
                      ? "Correct"
                      : status === "incorrect"
                        ? "Incorrect"
                        : "Skipped"}
                  </span>
                </header>
                <h4>{q.text}</h4>
                <ul className="quiz-review-options">
                  {q.options.map((option, j) => {
                    const mark =
                      j === q.correct
                        ? "is-answer"
                        : j === q.selected
                          ? "is-wrong"
                          : "";
                    return (
                      <li key={j} className={mark}>
                        <span className="quiz-letter">{"ABCD"[j]}</span>
                        <span className="quiz-review-option-text">
                          {option}
                        </span>
                        {j === q.correct && (
                          <span className="quiz-tag">
                            <i className="fas fa-check" aria-hidden="true" />{" "}
                            {j === q.selected
                              ? "Your answer"
                              : "Correct answer"}
                          </span>
                        )}
                        {j === q.selected && j !== q.correct && (
                          <span className="quiz-tag">
                            <i className="fas fa-xmark" aria-hidden="true" />{" "}
                            Your answer
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {q.explanation && (
                  <div className="quiz-explanation">
                    <p className="quiz-explanation-label">
                      <i className="fas fa-lightbulb" aria-hidden="true" />{" "}
                      Explanation
                    </p>
                    <p>{q.explanation}</p>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <form onSubmit={submit} ref={formRef} className="quiz-form">
          <div className="quiz-stepper">
            <p className="quiz-progress" aria-live="polite">
              {step < total
                ? `Question ${step + 1} of ${total}`
                : "Almost done"}
              <span>
                {" "}
                · {answeredCount} of {total} answered
              </span>
            </p>
            <ol className="quiz-dots" aria-label="Questions">
              {quiz.questions.map((_, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className={`quiz-dot${i === step ? " is-current" : ""}${answers[i] !== null ? " is-answered" : ""}`}
                    aria-label={`Question ${i + 1}${answers[i] !== null ? ", answered" : ""}`}
                    aria-current={i === step ? "step" : undefined}
                    onClick={() => goTo(i)}
                    disabled={pending}
                  >
                    {i + 1}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className={`quiz-dot quiz-dot-finish${step === total ? " is-current" : ""}`}
                  aria-label="Your details and submit"
                  aria-current={step === total ? "step" : undefined}
                  onClick={() => goTo(total)}
                  disabled={pending}
                >
                  <i className="fas fa-flag-checkered" aria-hidden="true" />
                </button>
              </li>
            </ol>
          </div>
          {step < total && (
            <fieldset
              className="quiz-question quiz-step"
              key={step}
              disabled={pending}
              lang={lang}
            >
              <legend {...(bilingual && { "data-no-translate": "" })}>
                {step + 1}. {inLang(quiz.questions[step], lang).text}
              </legend>
              {inLang(quiz.questions[step], lang).options.map((option, j) => (
                <label
                  className={`quiz-option ${answers[step] === j ? "is-selected" : ""}`}
                  key={j}
                  {...(bilingual && { "data-no-translate": "" })}
                >
                  <input
                    type="radio"
                    name={`question-${step}`}
                    checked={answers[step] === j}
                    onChange={() =>
                      setAnswers((prev) =>
                        prev.map((a, k) => (k === step ? j : a)),
                      )
                    }
                  />
                  <span className="quiz-letter" aria-hidden="true">
                    {"ABCD"[j]}
                  </span>
                  <span className="quiz-option-text">{option}</span>
                </label>
              ))}
              {answers[step] !== null && (
                <button
                  className="quiz-clear"
                  type="button"
                  onClick={() =>
                    setAnswers((prev) =>
                      prev.map((a, k) => (k === step ? null : a)),
                    )
                  }
                >
                  Clear answer
                </button>
              )}
              <div className="quiz-nav">
                <button
                  type="button"
                  className="quiz-button quiz-secondary"
                  onClick={() => goTo(step - 1)}
                  disabled={step === 0}
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  className={`quiz-button${isAnswered ? "" : " quiz-secondary"}`}
                  onClick={() => goTo(nextStep)}
                >
                  {isAnswered
                    ? nextStep === total
                      ? "Finish →"
                      : "Next →"
                    : "Skip →"}
                </button>
              </div>
              {!isAnswered && (
                <p className="quiz-hint">
                  Choose an answer, or skip this question.
                </p>
              )}
            </fieldset>
          )}
          {step === total && (
            <div className="quiz-step">
              <fieldset className="quiz-details" disabled={pending}>
                <legend>Your details</legend>
                <div className="quiz-details-note">
                  <p>
                    A few minutes a day keeps your current affairs sharp. Get
                    the ATC app and turn on alerts to hear the moment a new
                    quiz is up.
                  </p>
                  <QuizAppActions />
                </div>
                <label className="quiz-field">
                  <span>Full name</span>
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={160}
                    value={contact.name}
                    onChange={(e) =>
                      setContact((prev) => ({ ...prev, name: e.target.value }))
                    }
                  />
                </label>
                <label className="quiz-field">
                  <span>Mobile number</span>
                  <input
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    inputMode="tel"
                    required
                    maxLength={20}
                    value={contact.phone}
                    onChange={(e) =>
                      setContact((prev) => ({ ...prev, phone: e.target.value }))
                    }
                  />
                </label>
                <label className="quiz-field">
                  <span>
                    Email <i>(optional)</i>
                  </span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    maxLength={200}
                    value={contact.email}
                    onChange={(e) =>
                      setContact((prev) => ({ ...prev, email: e.target.value }))
                    }
                  />
                </label>
                {/* Honeypot: hidden from people, irresistible to bots. */}
                <label className="quiz-honeypot" aria-hidden="true">
                  Leave this empty
                  <input
                    type="text"
                    // A name and label browsers can't map to any autofill field;
                    // "website" got auto-filled by Chrome and blocked real people.
                    name="hp_q7x"
                    id="hp_q7x"
                    tabIndex={-1}
                    autoComplete="new-password"
                    data-lpignore="true"
                    data-1p-ignore
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </label>
              </fieldset>
              {error && <p role="alert">{error}</p>}
              <div className="quiz-nav">
                <button
                  type="button"
                  className="quiz-button quiz-secondary"
                  onClick={() => goTo(total - 1)}
                  disabled={pending}
                >
                  ← Back to questions
                </button>
                <button className="quiz-button" disabled={pending}>
                  {pending ? "Checking answers…" : "Submit & view answers"}
                </button>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
