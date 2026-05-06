import { useListSubmissions } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Loader2, ShieldCheck, ShieldAlert, ShieldBan } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
            <div className="p-12 flex justify-center">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
          ) : !submissions || submissions.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              No submissions found.
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="w-[100px]">ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead className="text-right">Risk Score</TableHead>
                  <TableHead className="w-[120px]">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissions.map((sub) => (
                  <TableRow key={sub.id} className="border-border hover:bg-muted/30 cursor-pointer transition-colors group">
                    <TableCell className="font-mono text-muted-foreground text-xs">
                      #{sub.id.toString().padStart(4, '0')}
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
                      <span className={`inline-flex items-center justify-center font-mono font-bold w-10 h-10 rounded-full border-2 ${
                        sub.score <= 30 ? 'border-chart-1 text-chart-1' :
                        sub.score <= 69 ? 'border-chart-2 text-chart-2' :
                        'border-chart-3 text-chart-3'
                      }`}>
                        {sub.score}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {sub.decision === 'approve' && <ShieldCheck className="h-4 w-4 text-chart-1" />}
                        {sub.decision === 'review' && <ShieldAlert className="h-4 w-4 text-chart-2" />}
                        {sub.decision === 'reject' && <ShieldBan className="h-4 w-4 text-chart-3" />}
                        <span className={`text-xs font-bold uppercase tracking-wider ${
                          sub.decision === 'approve' ? 'text-chart-1' :
                          sub.decision === 'review' ? 'text-chart-2' :
                          'text-chart-3'
                        }`}>
                          {sub.decision}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
