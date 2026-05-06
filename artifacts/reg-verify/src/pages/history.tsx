import { useListSubmissions } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DECISION_CONFIG, getScoreConfig, type Decision } from "@/lib/decisionConfig";

export default function HistoryPage() {
  const { data: submissions, isLoading } = useListSubmissions();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Submission History</h1>
        <p className="text-muted-foreground mt-2">Complete log of all screened registrations.</p>
      </div>

      <Card className="border-border">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-12 flex justify-center" data-testid="loading-history">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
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
                {submissions.map((sub) => {
                  const decision = sub.decision as Decision;
                  const cfg = DECISION_CONFIG[decision] ?? getScoreConfig(sub.score);
                  return (
                    <TableRow
                      key={sub.id}
                      className="border-border hover:bg-muted/30 cursor-pointer transition-colors group"
                      data-testid={`row-submission-${sub.id}`}
                    >
                      <TableCell className="font-mono text-muted-foreground text-xs">
                        #{sub.id.toString().padStart(4, "0")}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {format(new Date(sub.submittedAt), "MMM d, yyyy HH:mm")}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-foreground group-hover:text-primary transition-colors">{sub.name}</div>
                        <div className="text-xs text-muted-foreground">{sub.email}</div>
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
