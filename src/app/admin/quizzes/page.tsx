import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";
import AdminShell from "@/components/admin/AdminShell";
import QuizRow from "@/components/quiz/QuizRow";
import NewQuiz from "@/components/quiz/NewQuiz";
import { requireAdmin } from "@/lib/admin/auth";
import { db } from "@/db";
import { dailyQuizzes, quizAttempts } from "@/db/schema";
import { EXAMS, indiaDate, parseExam, type Exam } from "@/lib/quiz/validation";
import { countSubscribers, ensurePush } from "@/lib/push/server";
import "@/styles/quiz.css";

export const metadata: Metadata = { title: "Daily Quiz" };
export const dynamic = "force-dynamic";

/** YYYY-MM-DD plus `days`, computed on the calendar date (no time zones). */
function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default async function Page({ searchParams }: { searchParams: Promise<{ exam?: string }> }) {
  const session = await requireAdmin();
  const exam = parseExam((await searchParams).exam);
  const today = indiaDate();

  await ensurePush();
  const [rows, attempts, subscribers, counts] = await Promise.all([
    db.select().from(dailyQuizzes).where(eq(dailyQuizzes.exam, exam)).orderBy(desc(dailyQuizzes.quizDate)),
    db
      .select({ quizId: quizAttempts.quizId, n: sql<number>`count(*)::int` })
      .from(quizAttempts)
      .groupBy(quizAttempts.quizId),
    countSubscribers(),
    db
      .select({ exam: dailyQuizzes.exam, n: sql<number>`count(*)::int` })
      .from(dailyQuizzes)
      .groupBy(dailyQuizzes.exam),
  ]);
  const countBy = new Map(counts.map((row) => [row.exam, row.n]));
  const name = EXAMS[exam];
  const attemptsBy = new Map(attempts.map((row) => [row.quizId, row.n]));
  const examAttempts = rows.reduce((sum, row) => sum + (attemptsBy.get(row.id) ?? 0), 0);

  const taken = new Set(rows.map((row) => row.quizDate));
  let nextFree = today;
  while (taken.has(nextFree)) nextFree = addDays(nextFree, 1);

  const todays = rows.find((row) => row.quizDate === today);
  const live = rows.find((row) => row.published && row.quizDate <= today);
  const scheduled = rows.filter((row) => row.published && row.quizDate > today).length;
  const drafts = rows.filter((row) => !row.published).length;

  let insight: string;
  if (todays?.published) {
    const n = attemptsBy.get(todays.id) ?? 0;
    insight = `Today's ${name} quiz is live. ${n} ${n === 1 ? "student has" : "students have"} attempted it.`;
  } else if (live) {
    insight = `No ${name} quiz published for today, so students still see the ${live.quizDate} quiz.`;
  } else {
    insight = `No ${name} quiz is live yet. Add one for today and tick Publish.`;
  }

  const tiles = [
    { label: "Today", value: todays?.published ? "Live" : todays ? "Draft" : "Missing", tone: todays?.published ? "ok" : "warn", icon: "fas fa-calendar-day" },
    { label: "Scheduled ahead", value: String(scheduled), tone: "neutral", icon: "fas fa-calendar-check" },
    { label: "Drafts", value: String(drafts), tone: "neutral", icon: "fas fa-pen" },
    { label: "Total attempts", value: String(examAttempts), tone: "neutral", icon: "fas fa-user-check" },
    { label: "Devices with alerts on", value: String(subscribers), tone: "neutral", icon: "fas fa-bell" },
  ];

  return (
    <AdminShell
      session={session}
      title="Daily Quiz"
      subtitle="Five questions a day for each exam. UPSC is in English; RAS is in English and Hindi."
    >
      <nav className="qz-exam-tabs" aria-label="Exam">
        {(Object.keys(EXAMS) as Exam[]).map((key) => (
          <a
            key={key}
            href={key === "upsc" ? "/admin/quizzes" : `/admin/quizzes?exam=${key}`}
            className={`qz-exam-tab${key === exam ? " is-active" : ""}`}
            aria-current={key === exam ? "page" : undefined}
          >
            {EXAMS[key]}
            <span className="qz-exam-tab-lang">{key === "ras" ? "English + हिंदी" : "English"}</span>
            <span className="qz-exam-tab-count">{countBy.get(key) ?? 0}</span>
          </a>
        ))}
      </nav>

      <div className={`qz-insight ${todays?.published ? "is-ok" : "is-warn"}`}>
        <i className={todays?.published ? "fas fa-circle-check" : "fas fa-circle-exclamation"} aria-hidden="true" />
        <span>{insight}</span>
        <a href={exam === "ras" ? "/daily-quiz?exam=ras" : "/daily-quiz"} target="_blank" rel="noopener noreferrer" className="adm-btn adm-btn-ghost adm-btn-sm">
          <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /> View on site
        </a>
      </div>

      <div className="qz-tiles">
        {tiles.map((tile) => (
          <div className={`qz-tile tone-${tile.tone}`} key={tile.label}>
            <i className={tile.icon} aria-hidden="true" />
            <div>
              <div className="qz-tile-value">{tile.value}</div>
              <div className="qz-tile-label">{tile.label}</div>
            </div>
          </div>
        ))}
      </div>

      <NewQuiz key={exam} exam={exam} defaultDate={nextFree} />

      <div className="adm-panel">
        <div className="adm-panel-head">
          <div className="adm-panel-title">All {name} quizzes</div>
        </div>
        {rows.length === 0 ? (
          <div className="adm-empty">No {name} quizzes yet. Click “New {name} quiz” to add the first one.</div>
        ) : (
          <div className="qz-list">
            {rows.map((quiz) => (
              <QuizRow
                key={quiz.id}
                quiz={quiz}
                today={today}
                attempts={attemptsBy.get(quiz.id) ?? 0}
              />
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
