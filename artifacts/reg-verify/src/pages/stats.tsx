import { useMemo } from "react";
import { useListSubmissions } from "@workspace/api-client-react";
import { Loader2, Activity, ShieldCheck, ShieldAlert, ShieldBan, Users, WifiOff } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export default function StatsPage() {
  const { data: submissions, isLoading, isError, error } = useListSubmissions();

  const stats = useMemo(() => {
    if (!submissions || submissions.length === 0) return null;
    const total = submissions.length;
    const scoreSum = submissions.reduce((sum, s) => sum + (s.score ?? 0), 0);
    const averageScore = scoreSum / total;
    const approved = submissions.filter(s => (s.score ?? 0) < 30).length;
    const review = submissions.filter(s => (s.score ?? 0) >= 30 && (s.score ?? 0) < 65).length;
    const rejected = submissions.filter(s => (s.score ?? 0) >= 65).length;
    const highRiskCount = rejected;
    return { total, averageScore, approved, review, rejected, highRiskCount };
  }, [submissions]);

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  if (isError) {
    const isCorsOrNetwork = error instanceof TypeError || (error as { name?: string })?.name === "TypeError";
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="text-center space-y-3 max-w-sm">
          <WifiOff className="h-10 w-10 text-muted-foreground mx-auto" />
          <p className="font-medium text-foreground">
            {isCorsOrNetwork ? "Backend Unreachable" : "Failed to Load Stats"}
          </p>
          <p className="text-sm text-muted-foreground">
            {isCorsOrNetwork
              ? "Could not connect to the screening service. The backend may be offline or blocking cross-origin requests."
              : "An error occurred while fetching statistics. Please refresh the page."}
          </p>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <p className="text-muted-foreground text-sm">No submissions yet. Run a verification to see stats here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Intelligence Stats</h1>
        <p className="text-muted-foreground mt-2">Aggregate metrics for registration risk screening.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Submissions</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Average Risk Score</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold font-mono text-primary">{Math.round(stats.averageScore)}</div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">High Risk Detections</CardTitle>
            <ShieldBan className="h-4 w-4 text-chart-3" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-chart-3">{stats.highRiskCount}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3 mt-4">
        <Card className="border-chart-1/30 bg-chart-1/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-chart-1 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              Approved
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-chart-1">{stats.approved}</div>
          </CardContent>
        </Card>

        <Card className="border-chart-2/30 bg-chart-2/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-chart-2 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4" />
              Manual Review
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-chart-2">{stats.review}</div>
          </CardContent>
        </Card>

        <Card className="border-chart-3/30 bg-chart-3/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-chart-3 flex items-center gap-2">
              <ShieldBan className="h-4 w-4" />
              Rejected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-chart-3">{stats.rejected}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
