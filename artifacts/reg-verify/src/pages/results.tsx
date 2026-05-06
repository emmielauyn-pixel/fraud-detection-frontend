import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ShieldCheck, ShieldAlert, ShieldBan, ShieldEllipsis, ShieldX, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { resultStore } from "@/lib/resultStore";
import { DECISION_CONFIG, type Decision } from "@/lib/decisionConfig";
import type { VerificationResult } from "@workspace/api-client-react/src/generated/api.schemas";

const DECISION_ICON: Record<Decision, typeof ShieldCheck> = {
  approve: ShieldCheck,
  likely_approve: ShieldCheck,
  manual_review: ShieldAlert,
  quarantine: ShieldEllipsis,
  reject: ShieldBan,
  blacklist: ShieldX,
};

const SEVERITY_CLASS: Record<string, string> = {
  high: "bg-red-500/15 text-red-400 border-red-500/30",
  medium: "bg-orange-400/15 text-orange-400 border-orange-400/30",
  low: "bg-muted/50 text-muted-foreground border-border",
};

export default function ResultsPage() {
  const [, setLocation] = useLocation();
  const [result, setResult] = useState<VerificationResult | null>(null);

  useEffect(() => {
    const stored = resultStore.get();
    if (!stored) {
      setLocation("/");
      return;
    }
    setResult(stored);
  }, [setLocation]);

  if (!result) return null;

  const decision = result.decision as Decision;
  const cfg = DECISION_CONFIG[decision];
  const Icon = DECISION_ICON[decision];

  const scoreArc = Math.round((result.score / 100) * 251.2);

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setLocation("/")}
          className="text-muted-foreground hover:text-foreground"
          data-testid="button-back"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          New Screening
        </Button>
      </div>

      <div className="text-center space-y-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Intelligence Report</p>
        <h1 className="text-2xl font-bold tracking-tight">Verification Result</h1>
      </div>

      {/* Score + Decision Hero */}
      <Card className={`border-2 ${cfg.borderClass} ${cfg.bgClass}`} data-testid="card-result">
        <CardContent className="pt-8 pb-8">
          <div className="flex flex-col items-center gap-6">
            {/* Circular score gauge */}
            <div className="relative w-40 h-40" data-testid="score-gauge">
              <svg className="w-40 h-40 -rotate-90" viewBox="0 0 90 90">
                <circle
                  cx="45" cy="45" r="40"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  className="text-muted/30"
                />
                <circle
                  cx="45" cy="45" r="40"
                  fill="none"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${(result.score / 100) * 251.3} 251.3`}
                  className={cfg.textClass}
                  stroke="currentColor"
                  style={{ transition: "stroke-dasharray 0.8s ease" }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-5xl font-bold tabular-nums tracking-tighter ${cfg.textClass}`} data-testid="text-score">
                  {result.score}
                </span>
                <span className="text-xs text-muted-foreground font-medium mt-1">/ 100</span>
              </div>
            </div>

            {/* Decision badge */}
            <div className="flex flex-col items-center gap-3">
              <div className={`inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full border font-bold text-lg tracking-wide ${cfg.badgeClass}`} data-testid="badge-decision">
                <Icon className="h-5 w-5" />
                {cfg.label.toUpperCase()}
              </div>
              <p className="text-xs text-muted-foreground">Score range for this decision: {cfg.scoreRange}</p>
            </div>

            {/* Explanation */}
            <div className={`w-full p-4 rounded-lg border ${cfg.borderClass} ${cfg.bgClass}`}>
              <p className="text-sm text-foreground leading-relaxed" data-testid="text-explanation">
                {result.explanation}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Risk Signals */}
      <Card className="border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Detected Risk Signals
            {result.signals.length > 0 && (
              <Badge variant="outline" className="ml-auto text-xs font-mono" data-testid="badge-signal-count">
                {result.signals.length}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {result.signals.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground text-sm" data-testid="text-no-signals">
              No risk signals detected. This submission passed all checks.
            </div>
          ) : (
            <ul className="space-y-2.5" data-testid="list-signals">
              {result.signals.map((signal, idx) => (
                <li
                  key={idx}
                  className="flex items-start justify-between gap-3 p-3 rounded-md bg-muted/20 border border-border/50 animate-in fade-in slide-in-from-left-2"
                  style={{ animationDelay: `${idx * 75}ms`, animationFillMode: "backwards" }}
                  data-testid={`signal-item-${idx}`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-medium leading-snug">{signal.label}</p>
                    <p className="text-xs text-muted-foreground font-mono">{signal.code}</p>
                  </div>
                  <Badge
                    variant="outline"
                    className={`shrink-0 text-[10px] uppercase font-bold px-2 py-0.5 ${SEVERITY_CLASS[signal.severity] ?? SEVERITY_CLASS.low}`}
                    data-testid={`badge-severity-${idx}`}
                  >
                    {signal.severity}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Decision Legend */}
      <Card className="border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Decision Reference</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(Object.entries(DECISION_CONFIG) as [Decision, typeof DECISION_CONFIG[Decision]][]).map(([key, c]) => (
              <div
                key={key}
                className={`px-3 py-2 rounded border text-xs font-semibold flex items-center justify-between gap-2 ${decision === key ? `${c.badgeClass} ring-1 ring-inset ${c.ringClass}` : "border-border text-muted-foreground"}`}
                data-testid={`legend-item-${key}`}
              >
                <span>{c.label}</span>
                <span className="font-mono opacity-60">{c.scoreRange}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="pb-4">
        <Button
          className="w-full"
          onClick={() => {
            resultStore.clear();
            setLocation("/");
          }}
          data-testid="button-screen-another"
        >
          Screen Another Registration
        </Button>
      </div>
    </div>
  );
}
