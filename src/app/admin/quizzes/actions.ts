"use server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { dailyQuizzes } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/auth";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { ensurePush, notifyTodaysQuiz } from "@/lib/push/server";
import { EXAMS, parseExam, validDate, validateQuestions } from "@/lib/quiz/validation";
export async function saveQuiz(
  _: { error?: string; success?: string },
  form: FormData,
): Promise<{ error?: string; success?: string }> {
  await requireAdmin();
  const id = Number(form.get("id"));
  const title = String(form.get("title") ?? "").trim();
  const quizDate = String(form.get("quizDate") ?? "");
  const exam = parseExam(form.get("exam"));
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const questions = Array.from({ length: 5 }, (_, i) => ({
    text: field(`q${i}`),
    options: Array.from({ length: 4 }, (_, j) => field(`q${i}o${j}`)),
    correct: Number(form.get(`q${i}correct`) || -1),
    explanation: field(`q${i}explanation`),
    // RAS quizzes carry a Hindi version; UPSC quizzes are English only.
    ...(exam === "ras" && {
      hi: {
        text: field(`q${i}hi`),
        options: Array.from({ length: 4 }, (_, j) => field(`q${i}hio${j}`)),
        explanation: field(`q${i}hiexplanation`),
      },
    }),
  }));
  if (
    !validDate(quizDate) ||
    !title ||
    title.length > 200 ||
    !validateQuestions(questions, exam) ||
    !Number.isInteger(id) ||
    id < 0
  )
    return {
      error:
        exam === "ras"
          ? "Could not save: check the date and title, and that every question has four different options, a correct answer (green) and an explanation, in both English and Hindi."
          : "Could not save: check the date and title, and that every question has four different options, a correct answer (green) and an explanation.",
    };
  try {
    await ensurePush();
    const data = {
      exam,
      title,
      quizDate,
      questions,
      published: form.get("published") === "on",
      updatedAt: new Date(),
    };
    if (id) {
      const saved = await db
        .update(dailyQuizzes)
        .set(data)
        .where(eq(dailyQuizzes.id, id))
        .returning({ id: dailyQuizzes.id });
      if (!saved.length)
        return {
          error: "This quiz no longer exists. Reload the page to add it again.",
        };
    } else await db.insert(dailyQuizzes).values(data);
  } catch {
    return {
      error:
        `Could not save. Check the database connection and ensure no other ${EXAMS[exam]} quiz uses this date.`,
    };
  }
  revalidatePath("/admin/quizzes");
  revalidatePath("/daily-quiz");
  revalidatePath("/");
  // A quiz published for today is announced right away; one scheduled ahead
  // goes out on the morning of its date (see notifyTodaysQuiz).
  after(() => notifyTodaysQuiz({ force: true }));
  return {
    success:
      "Quiz saved. Published quizzes become available on their date in India, and students with alerts on get a notification that morning.",
  };
}

export async function deleteQuiz(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await db.delete(dailyQuizzes).where(eq(dailyQuizzes.id, id));
  revalidatePath("/admin/quizzes");
  revalidatePath("/daily-quiz");
  revalidatePath("/");
}
