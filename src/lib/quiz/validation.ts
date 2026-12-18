/** The two quiz tracks. UPSC is English only; RAS carries Hindi too. */
export const EXAMS = { upsc: "UPSC", ras: "RAS" } as const;
export type Exam = keyof typeof EXAMS;
export function parseExam(value: unknown): Exam {
  return value === "ras" ? "ras" : "upsc";
}

/** The Hindi version of a question; the correct option index is shared. */
export type Translation = { text: string; options: string[]; explanation: string };
export type Question = {
  text: string;
  options: string[];
  correct: number;
  explanation: string;
  hi?: Translation;
};
/** What a student sees before submitting: no answers, no explanations. */
export type PublicQuestion = {
  text: string;
  options: string[];
  hi?: { text: string; options: string[] };
};
export function publicQuestion({ text, options, hi }: Question): PublicQuestion {
  return hi ? { text, options, hi: { text: hi.text, options: hi.options } } : { text, options };
}
export function indiaDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function validDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
function validBlock(q: unknown): q is Translation {
  if (!q || typeof q !== "object") return false;
  const b = q as Record<string, unknown>;
  return (
    typeof b.text === "string" &&
    b.text.trim().length > 0 &&
    b.text.length <= 2000 &&
    Array.isArray(b.options) &&
    b.options.length === 4 &&
    b.options.every(
      (o: unknown) => typeof o === "string" && o.trim().length > 0 && o.length <= 500,
    ) &&
    new Set(b.options.map((o: string) => o.trim())).size === 4 &&
    typeof b.explanation === "string" &&
    b.explanation.trim().length > 0 &&
    b.explanation.length <= 4000
  );
}
/** Five valid questions; a RAS quiz also needs every question in Hindi. */
export function validateQuestions(value: unknown, exam: Exam = "upsc"): value is Question[] {
  return (
    Array.isArray(value) &&
    value.length === 5 &&
    value.every(
      (q: Question) =>
        validBlock(q) &&
        Number.isInteger(q.correct) &&
        q.correct >= 0 &&
        q.correct < 4 &&
        (exam === "ras" ? validBlock(q.hi) : true),
    )
  );
}
export function grade(questions: Question[], answers: unknown) {
  if (
    !Array.isArray(answers) ||
    answers.length !== 5 ||
    // null marks a skipped question.
    !answers.every(
      (a) => a === null || (Number.isInteger(a) && a >= 0 && a < 4),
    )
  )
    throw new Error("Invalid answers. Please try again.");
  const correct = questions.filter((q, i) => q.correct === answers[i]).length;
  const attempted = answers.filter((a) => a !== null).length;
  return {
    correct,
    attempted,
    incorrect: attempted - correct,
    skipped: 5 - attempted,
    accuracy: attempted ? Math.round((correct / attempted) * 100) : 0,
    questions: questions.map((q, i) => ({
      ...q,
      selected: answers[i] as number | null,
    })),
  };
}

export type Contact = { name: string; phone: string; email: string | null };

/**
 * Details collected alongside a quiz submission. Deliberately forgiving about
 * phone formatting — people type +91, spaces and dashes — but it insists on
 * enough digits to be callable, since that is the whole point of the capture.
 */
export function validateContact(value: unknown): Contact | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 2 || name.length > 160) return null;

  const phone = typeof raw.phone === "string" ? raw.phone.trim() : "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15 || phone.length > 20)
    return null;

  const email = typeof raw.email === "string" ? raw.email.trim() : "";
  if (
    email &&
    (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
  )
    return null;

  return { name, phone, email: email || null };
}
