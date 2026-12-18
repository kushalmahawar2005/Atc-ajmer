import { getQuiz } from "@/lib/quiz/data";
import { quizPdf } from "@/lib/quiz/pdf";
export const runtime = "nodejs";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1)
    return Response.json({ error: "Invalid quiz." }, { status: 400 });
  try {
    const quiz = await getQuiz({ id: Number(id) });
    if (!quiz)
      return Response.json({ error: "Quiz not found." }, { status: 404 });
    const hindi = new URL(request.url).searchParams.get("lang") === "hi" && quiz.exam === "ras";
    const pdf = await quizPdf(quiz, hindi ? "hi" : "en");
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="ATC-${quiz.exam.toUpperCase()}-Daily-Quiz-${quiz.quizDate}${hindi ? "-Hindi" : ""}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "PDF temporarily unavailable. Please try again." },
      { status: 503 },
    );
  }
}
