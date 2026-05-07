import { useMemo } from "react";
import { useListSubmissions } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Loader2, AlertTriangle, WifiOff } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DECISION_CONFIG, getScoreConfig, type Decision } from "@/lib/decisionConfig";

function getEmailDomain(email: string): string {
  return email.split("@")[1]?.toLowerCase() ?? "";
}

function norm(sub: unknown) {
  const s = sub as Record<string, unknown>;
  return {
    id: s.id as number,
    name: (s.name as string) ?? "",
    email: (s.email as string) ?? "",
    phone: ((s.phone ?? s.phone_number) as string | undefined),
    company: (s.company as string | undefined),
    jobTitle: ((s.job_title ?? s.jobTitle) as string | undefined),
    score: (s.score as number) ?? 0,
    decision: ((s.label ?? s.decision) as string) ?? "",
    submittedAt: ((s.created_at ?? s.submittedAt) as string | undefined),
  };
}

function buildCounts(items: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const v of items) {
    if (v) map.set(v, (map.get(v) ?? 0) + 1);
  }
  return map;
}

function PatternBadge({ label, count }: { label: string; count: number }) {
  return (
    <Badge
      variant="outline"
      className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0 bg-amber-500/15 text-amber-400 border-amber-500/30 gap-1"
    >
      <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
      {label} · {count}×
    </Badge>
  );
}

export default function HistoryPage() {
  const { data: submissions, isLoading, isError, error } = useListSubmissions();

  const normed = useMemo(() => submissions?.map(norm) ?? [], [submissions]);

  const counts = useMemo(() => {
    return {
      email: buildCounts(normed.map(s => s.email.toLowerCase())),
      domain: buildCounts(normed.map(s => getEmailDomain(s.email))),
      phone: buildCounts(normed.map(s => s.phone?.replace(/\D/g, "") ?? "")),
      company: buildCounts(normed.map(s => s.company?.trim().toLowerCase() ?? "")),
      name: buildCounts(normed.map(s => s.name.trim().toLowerCase())),
    };
  }, [normed]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Submission History</h1>
        <p className="text-muted-foreground mt-2">
          Repeated email, phone, company, or name across submissions are flagged with a count badge.
        </p>
      </div>

      <Card className="border-border">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-12 flex justify-center" data-testid="loading-history">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
          ) : isError ? (
            <div className="p-12 flex flex-col items-center gap-3 text-center" data-testid="error-history">
              <WifiOff className="h-8 w-8 text-muted-foreground" />
              <p className="font-medium text-foreground">
                {(error instanceof TypeError || (error as { name?: string })?.name === "TypeError")
                  ? "Backend Unreachable"
                  : "Failed to Load History"}
              </p>
              <p className="text-sm text-muted-foreground max-w-xs">
                {(error instanceof TypeError || (error as { name?: string })?.name === "TypeError")
                  ? "Could not connect to the screening service. The backend may be offline or blocking cross-origin requests."
                  : "An error occurred while fetching submission history. Please refresh the page."}
              </p>
            </div>
          ) : normed.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground" data-testid="text-empty-history">
              No submissions yet. Run a verification to see results here.
            </div>
          ) : (
            <Table data-testid="table-history">
              <TableHeader className="bg-muted/50">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="w-[80px]">ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead className="w-[140px]">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {normed.map((sub) => {
                  const cfg = DECISION_CONFIG[sub.decision as Decision] ?? getScoreConfig(sub.score);

                  const emailKey = sub.email.toLowerCase();
                  const domainKey = getEmailDomain(sub.email);
                  const phoneKey = sub.phone?.replace(/\D/g, "") ?? "";
                  const companyKey = sub.company?.trim().toLowerCase() ?? "";
                  const nameKey = sub.name.trim().toLowerCase();

                  const emailCount = counts.email.get(emailKey) ?? 1;
                  const domainCount = counts.domain.get(domainKey) ?? 1;
                  const phoneCount = phoneKey ? (counts.phone.get(phoneKey) ?? 1) : 1;
                  const companyCount = companyKey ? (counts.company.get(companyKey) ?? 1) : 1;
                  const nameCount = counts.name.get(nameKey) ?? 1;

                  const hasPattern = emailCount > 1 || phoneCount > 1 || companyCount > 1 || nameCount > 1;

                  const dateStr = (() => {
                    if (!sub.submittedAt) return "—";
                    const d = new Date(sub.submittedAt);
                    return isNaN(d.getTime()) ? sub.submittedAt : format(d, "MMM d, yyyy HH:mm");
                  })();

                  return (
                    <TableRow
                      key={sub.id}
                      className={`border-border transition-colors group ${
                        hasPattern ? "bg-amber-500/5 hover:bg-amber-500/10" : "hover:bg-muted/30"
                      }`}
                      data-testid={`row-submission-${sub.id}`}
                    >
                      <TableCell className="font-mono text-muted-foreground text-xs">
                        #{sub.id.toString().padStart(4, "0")}
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-sm">
                        {dateStr}
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-medium transition-colors group-hover:text-primary ${nameCount > 1 ? "text-amber-400" : "text-foreground"}`}
                            data-testid={`text-name-${sub.id}`}
                          >
                            {sub.name}
                          </span>
                          {nameCount > 1 && <PatternBadge label="Name" count={nameCount} />}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span
                            className={`text-xs ${emailCount > 1 ? "text-amber-400" : domainCount > 1 ? "text-amber-300/70" : "text-muted-foreground"}`}
                            data-testid={`text-email-${sub.id}`}
                          >
                            {sub.email}
                          </span>
                          {emailCount > 1 && <PatternBadge label="Email" count={emailCount} />}
                          {emailCount <= 1 && domainCount > 1 && <PatternBadge label="Domain" count={domainCount} />}
                        </div>
                        {sub.phone && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className={`text-xs ${phoneCount > 1 ? "text-amber-400" : "text-muted-foreground"}`}>
                              {sub.phone}
                            </span>
                            {phoneCount > 1 && <PatternBadge label="Phone" count={phoneCount} />}
                          </div>
                        )}
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-sm ${companyCount > 1 ? "text-amber-400" : ""}`}>
                            {sub.company}
                          </span>
                          {companyCount > 1 && <PatternBadge label="Company" count={companyCount} />}
                        </div>
                        <div className="text-xs text-muted-foreground">{sub.jobTitle}</div>
                      </TableCell>

                      <TableCell className="text-right">
                        <span
                          className={`inline-flex items-center justify-center font-mono font-bold w-9 h-9 rounded-full border-2 text-sm ${cfg.ringClass} ${cfg.textClass}`}
                          data-testid={`text-score-${sub.id}`}
                        >
                          {sub.score}
                        </span>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 ${cfg.badgeClass}`}
                          data-testid={`badge-decision-${sub.id}`}
                        >
                          {cfg.label}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
