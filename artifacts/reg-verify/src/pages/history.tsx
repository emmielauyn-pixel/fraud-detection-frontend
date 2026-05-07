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
    company: (s.company as string | undefined),
    jobTitle: ((s.job_title ?? s.jobTitle) as string | undefined),
    score: (s.score as number) ?? 0,
    decision: ((s.label ?? s.decision) as string) ?? "",
    submittedAt: ((s.created_at ?? s.submittedAt) as string | undefined),
  };
}

export default function HistoryPage() {
  const { data: submissions, isLoading, isError, error } = useListSubmissions();

  const { domainCounts, nameCounts } = useMemo(() => {
    if (!submissions) return { domainCounts: new Map<string, number>(), nameCounts: new Map<string, number>() };

    const domainCounts = new Map<string, number>();
    const nameCounts = new Map<string, number>();

    for (const sub of submissions) {
      const domain = getEmailDomain(sub.email);
      if (domain) domainCounts.set(domain, (domainCounts.get(domain) ?? 0) + 1);

      const name = sub.name.trim().toLowerCase();
      if (name) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
    }

    return { domainCounts, nameCounts };
  }, [submissions]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Submission History</h1>
        <p className="text-muted-foreground mt-2">Complete log of all screened registrations. Repeated email domains or names are flagged.</p>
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
          ) : !submissions || submissions.length === 0 ? (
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
                {submissions.map((raw) => {
                  const sub = norm(raw);
                  const cfg = DECISION_CONFIG[sub.decision as Decision] ?? getScoreConfig(sub.score);
                  const domain = getEmailDomain(sub.email);
                  const nameLower = sub.name.trim().toLowerCase();

                  const isRepeatedDomain = (domainCounts.get(domain) ?? 0) > 1;
                  const isRepeatedName = (nameCounts.get(nameLower) ?? 0) > 1;
                  const hasPattern = isRepeatedDomain || isRepeatedName;

                  const dateStr = (() => {
                    if (!sub.submittedAt) return "—";
                    const d = new Date(sub.submittedAt);
                    return isNaN(d.getTime()) ? sub.submittedAt : format(d, "MMM d, yyyy HH:mm");
                  })();

                  return (
                    <TableRow
                      key={sub.id}
                      className={`border-border transition-colors group ${
                        hasPattern
                          ? "bg-amber-500/5 hover:bg-amber-500/10"
                          : "hover:bg-muted/30"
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
                            className={`font-medium transition-colors group-hover:text-primary ${
                              isRepeatedName ? "text-amber-400" : "text-foreground"
                            }`}
                            data-testid={`text-name-${sub.id}`}
                          >
                            {sub.name}
                          </span>
                          {isRepeatedName && (
                            <Badge
                              variant="outline"
                              className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0 bg-amber-500/15 text-amber-400 border-amber-500/30"
                              data-testid={`badge-pattern-name-${sub.id}`}
                            >
                              <AlertTriangle className="h-2.5 w-2.5 mr-1 inline-block" />
                              Pattern Alert
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span
                            className={`text-xs ${isRepeatedDomain ? "text-amber-400" : "text-muted-foreground"}`}
                            data-testid={`text-email-${sub.id}`}
                          >
                            {sub.email}
                          </span>
                          {isRepeatedDomain && (
                            <Badge
                              variant="outline"
                              className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0 bg-amber-500/15 text-amber-400 border-amber-500/30"
                              data-testid={`badge-pattern-domain-${sub.id}`}
                            >
                              <AlertTriangle className="h-2.5 w-2.5 mr-1 inline-block" />
                              Pattern Alert
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{sub.company}</div>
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
