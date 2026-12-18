import PDFDocument from "pdfkit";
import path from "node:path";
import type { Question } from "./validation";
export async function quizPdf(
  quiz: { title: string; quizDate: string; exam: string; questions: Question[] },
  lang: "en" | "hi" = "en",
) {
  // A RAS quiz downloaded in Hindi uses each question's Hindi version.
  const questions = quiz.questions.map((q) =>
    lang === "hi" && q.hi ? { ...q, ...q.hi } : q,
  );
  const label =
    lang === "hi"
      ? { questions: "5 प्रश्न", key: "उत्तर कुंजी और व्याख्या", correct: "सही उत्तर" }
      : { questions: "5 questions", key: "Answer key & explanations", correct: "Correct answer" };
  const fontPath = path.join(
    process.cwd(),
    "public/fonts/NotoSansDevanagari.ttf",
  );
  const doc = new PDFDocument({
    size: "A4",
    margin: 48,
    font: fontPath,
    info: { Title: `${quiz.title} — ${quiz.quizDate}`, Author: "ATC Ajmer" },
  });
  const chunks: Buffer[] = [];
  const complete = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  // Faint centered ATC logo behind the content of every page.
  const watermarkPath = path.join(
    process.cwd(),
    "public/images/atc-watermark.png",
  );
  const drawWatermark = () => {
    const { x, y } = doc;
    const { width, height } = doc.page;
    const w = width * 0.6;
    const h = w * (790 / 870); // logo aspect ratio
    doc.save().opacity(0.08);
    doc.image(watermarkPath, (width - w) / 2, (height - h) / 2, { width: w });
    doc.restore();
    doc.x = x;
    doc.y = y;
  };
  drawWatermark();
  doc.on("pageAdded", drawWatermark);
  doc.fontSize(11).fillColor("#00374c").text(`ATC AJMER • ${quiz.exam.toUpperCase()} DAILY QUIZ`);
  doc.moveDown().fontSize(20).text(quiz.title);
  doc
    .moveDown(0.4)
    .fontSize(11)
    .fillColor("#475569")
    .text(
      lang === "hi"
        ? `${quiz.quizDate} | ${label.questions} | प्रश्न, उत्तर और व्याख्या`
        : `${quiz.quizDate} | ${label.questions} | Questions, answers and explanations`,
    );
  const body = (value: string) => {
    doc.fontSize(11).fillColor("#172b40").text(value, { lineGap: 4 });
    doc.moveDown(0.5);
  };
  doc.moveDown();
  questions.forEach((q, i) => {
    // Start a question on a fresh page when the heading and first option won't fit.
    if (doc.y > doc.page.height - 190) doc.addPage();
    doc
      .fontSize(13)
      .fillColor("#00374c")
      .text(`${i + 1}. ${q.text}`, { lineGap: 4 });
    doc.moveDown(0.5);
    q.options.forEach((option, j) => body(`${"ABCD"[j]}. ${option}`));
    doc.moveDown();
  });
  doc.addPage();
  doc.fontSize(18).fillColor("#00374c").text(label.key);
  doc.moveDown();
  questions.forEach((q, i) => {
    if (doc.y > doc.page.height - 170) doc.addPage();
    doc
      .fontSize(13)
      .fillColor("#00374c")
      .text(`${i + 1}. ${label.correct}: ${"ABCD"[q.correct]}`);
    doc.moveDown(0.4);
    body(q.options[q.correct]);
    body(q.explanation);
    doc.moveDown();
  });
  doc.end();
  return complete;
}
