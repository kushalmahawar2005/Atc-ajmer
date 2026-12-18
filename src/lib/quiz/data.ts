import "server-only";
import { and, desc, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { dailyQuizzes } from "@/db/schema";
import { ensurePush } from "@/lib/push/server";
import { indiaDate, parseExam, validateQuestions, type Exam } from "./validation";
/**
 * The latest published quiz up to today for one exam, or, given an id, that
 * quiz if it is published and its date has come (whatever its exam).
 */
export async function getQuiz({ exam, id }: { exam?: Exam; id?: number }) {
  await ensurePush(); // adds the alert and exam columns this select reads
  const [quiz] = await db
    .select()
    .from(dailyQuizzes)
    .where(
      and(
        eq(dailyQuizzes.published, true),
        lte(dailyQuizzes.quizDate, indiaDate()),
        id === undefined ? undefined : eq(dailyQuizzes.id, id),
        exam === undefined ? undefined : eq(dailyQuizzes.exam, exam),
      ),
    )
    .orderBy(desc(dailyQuizzes.quizDate))
    .limit(1);
  if (!quiz) return null;
  const quizExam = parseExam(quiz.exam);
  if (!validateQuestions(quiz.questions, quizExam)) return null;
  return { ...quiz, exam: quizExam };
}
