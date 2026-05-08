import { Router, type IRouter } from "express";
import { db, submissionsTable } from "@workspace/db";
import { desc, eq, avg, count, sql } from "drizzle-orm";
import {
  VerifyRegistrationBody,
  VerifyRegistrationResponse,
  ListSubmissionsResponse,
  GetSubmissionParams,
  GetSubmissionResponse,
  GetVerificationStatsResponse,
} from "@workspace/api-zod";
import { assessFraudRisk } from "../lib/fraudScore";

const router: IRouter = Router();

router.post("/verify", async (req, res): Promise<void> => {
  const parsed = VerifyRegistrationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const input = parsed.data;
  const assessment = assessFraudRisk({
    name: input.name,
    email: input.email,
    phone: input.phone,
    company: input.company,
    jobTitle: input.jobTitle,
    profileUrl: input.profileUrl,
    customAnswers: input.customAnswers,
    submittedAt: input.submittedAt,
  });

  await db.insert(submissionsTable).values({
    name: input.name,
    email: input.email,
    phone: input.phone,
    company: input.company,
    jobTitle: input.jobTitle,
    customAnswers: input.customAnswers,
    submittedAt: input.submittedAt,
    score: assessment.score,
    decision: assessment.decision,
    explanation: assessment.explanation,
    signals: assessment.signals,
  });

  const [{ cnt }] = await db
    .select({ cnt: count() })
    .from(submissionsTable)
    .where(eq(submissionsTable.email, input.email));
  const repeatCount = Number(cnt);

  req.log.info({ score: assessment.score, decision: assessment.decision, repeatCount }, "Registration verified");
  res.json(VerifyRegistrationResponse.parse({ ...assessment, repeatCount }));
});

router.get("/submissions", async (req, res): Promise<void> => {
  const rows = await db.select().from(submissionsTable).orderBy(desc(submissionsTable.createdAt));
  res.json(ListSubmissionsResponse.parse(rows.map(r => ({
    ...r,
    phone: r.phone ?? undefined,
    company: r.company ?? undefined,
    jobTitle: r.jobTitle ?? undefined,
    createdAt: r.createdAt.toISOString(),
    signals: (r.signals as Array<Record<string, unknown>>).map(s => ({
      source: "rule",
      ...s,
    })),
  }))));
});

router.get("/submissions/:id", async (req, res): Promise<void> => {
  const params = GetSubmissionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select()
    .from(submissionsTable)
    .where(eq(submissionsTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "Submission not found" });
    return;
  }

  res.json(GetSubmissionResponse.parse({
    ...row,
    phone: row.phone ?? undefined,
    company: row.company ?? undefined,
    jobTitle: row.jobTitle ?? undefined,
    createdAt: row.createdAt.toISOString(),
    signals: (row.signals as Array<Record<string, unknown>>).map(s => ({ source: "rule", ...s })),
  }));
});

router.get("/stats", async (_req, res): Promise<void> => {
  const [totals] = await db
    .select({
      total: count(),
      averageScore: avg(submissionsTable.score),
    })
    .from(submissionsTable);

  const decisionCounts = await db
    .select({
      decision: submissionsTable.decision,
      cnt: count(),
    })
    .from(submissionsTable)
    .groupBy(submissionsTable.decision);

  const [highRisk] = await db
    .select({ cnt: count() })
    .from(submissionsTable)
    .where(sql`${submissionsTable.score} >= 70`);

  const approved = decisionCounts.find(r => r.decision === "approve")?.cnt ?? 0;
  const review = decisionCounts.find(r => r.decision === "review")?.cnt ?? 0;
  const rejected = decisionCounts.find(r => r.decision === "reject")?.cnt ?? 0;

  res.json(
    GetVerificationStatsResponse.parse({
      total: Number(totals?.total ?? 0),
      approved: Number(approved),
      review: Number(review),
      rejected: Number(rejected),
      averageScore: Number(totals?.averageScore ?? 0),
      highRiskCount: Number(highRisk?.cnt ?? 0),
    })
  );
});

export default router;
