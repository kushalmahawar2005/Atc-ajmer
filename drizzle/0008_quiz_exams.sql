ALTER TABLE "daily_quizzes" DROP CONSTRAINT "daily_quizzes_quiz_date_unique";--> statement-breakpoint
ALTER TABLE "daily_quizzes" ADD COLUMN "exam" varchar(10) DEFAULT 'upsc' NOT NULL;--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD COLUMN "exam" varchar(10) DEFAULT 'upsc' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "daily_quizzes_exam_date_idx" ON "daily_quizzes" USING btree ("exam","quiz_date");