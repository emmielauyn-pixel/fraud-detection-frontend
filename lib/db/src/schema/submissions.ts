import { pgTable, serial, text, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const submissionsTable = pgTable("submissions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  company: text("company").notNull(),
  jobTitle: text("job_title").notNull(),
  customAnswers: jsonb("custom_answers").notNull().$type<Array<{ question: string; answer: string }>>(),
  submittedAt: text("submitted_at").notNull(),
  score: integer("score").notNull(),
  decision: text("decision").notNull(),
  explanation: text("explanation").notNull(),
  signals: jsonb("signals").notNull().$type<Array<{ code: string; label: string; severity: string }>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSubmissionSchema = createInsertSchema(submissionsTable).omit({ id: true, createdAt: true });
export type InsertSubmission = z.infer<typeof insertSubmissionSchema>;
export type Submission = typeof submissionsTable.$inferSelect;
