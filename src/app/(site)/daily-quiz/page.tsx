import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import DailyQuiz from "@/components/quiz/DailyQuiz";
import { getQuiz } from "@/lib/quiz/data";
import { EXAMS, parseExam, publicQuestion, type Exam } from "@/lib/quiz/validation";
import "@/styles/quiz.css";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Daily Current Affairs Quiz",
  description:
    "Practise five daily UPSC and RAS questions with answers, explanations and a downloadable PDF.",
  alternates: { canonical: "/daily-quiz" },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string }>;
}) {
  const exam = parseExam((await searchParams).exam);
  let quiz = null;
  let unavailable = false;
  try {
    quiz = await getQuiz({ exam });
  } catch {
    unavailable = true;
  }
  return (
    <PageShell
      title="Daily Quiz"
      breadcrumb={[{ label: "Home", href: "/" }, { label: "Daily Quiz" }]}
    >
      <nav className="quiz-exam-tabs" aria-label="Choose your exam">
        {(Object.keys(EXAMS) as Exam[]).map((key) => (
          <Link
            key={key}
            href={key === "upsc" ? "/daily-quiz" : `/daily-quiz?exam=${key}`}
            scroll={false}
            replace
            className={`quiz-exam-tab${key === exam ? " is-active" : ""}`}
            aria-current={key === exam ? "page" : undefined}
          >
            <b>{EXAMS[key]}</b>
            <span>{key === "ras" ? "English / हिंदी" : "English"}</span>
          </Link>
        ))}
      </nav>
      {quiz ? (
        <DailyQuiz
          key={quiz.id}
          quiz={{
            id: quiz.id,
            exam: quiz.exam,
            title: quiz.title,
            quizDate: quiz.quizDate,
            version: quiz.updatedAt.toISOString(),
            questions: quiz.questions.map(publicQuestion),
          }}
        />
      ) : (
        <div className="daily-quiz">
          <h2>
            {unavailable
              ? "Quiz temporarily unavailable"
              : `Your daily ${EXAMS[exam]} practice starts here`}
          </h2>
          <p>
            {unavailable
              ? "Please try again shortly."
              : `Our team will publish five ${EXAMS[exam]} questions here. Check back soon for the first quiz.`}
          </p>
        </div>
      )}
    </PageShell>
  );
}
