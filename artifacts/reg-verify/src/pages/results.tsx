import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft, ShieldCheck, ShieldAlert, ShieldBan, ShieldEllipsis, ShieldX,
  AlertTriangle, Cpu, ListChecks, ClipboardList, CircleCheck,
  ChevronDown, ChevronUp, FileText, Clock, Zap, Brain,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { resultStore, type SubmissionInput } from "@/lib/resultStore";
import { DECISION_CONFIG, getScoreConfig, type Decision } from "@/lib/decisionConfig";
import type { VerificationResult, RiskSignal } from "@workspace/api-client-react";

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

const MANUAL_REVIEW_CHECKLIST = [
  "Verify identity via government-issued photo ID and cross-check with submitted name.",
  "Confirm email domain matches the company's official public website.",
  "Validate phone number via callback, SMS code, or carrier lookup.",
  "Review free-text answers for coherence, specificity, and authenticity.",
  "Check submission history for duplicate or related entries from this registrant.",
  "Validate company registration through public business registry records.",
];

const SOURCE_CONFIG = {
  rule: {
    label: "Rule-based check",
    description: "Triggered by a deterministic pre-screening rule against known fraud patterns.",
    icon: ListChecks,
    badgeClass: "bg-sky-500/10 text-sky-400 border-sky-500/25",
  },
  ai: {
    label: "AI model detection",
    description: "Inferred by the AI model from semantic and behavioral patterns in the submission.",
    icon: Cpu,
    badgeClass: "bg-violet-500/10 text-violet-400 border-violet-500/25",
  },
};

const FIELD_LABELS: Record<string, string> = {
  name: "Full Name",
  email: "Email Address",
  phone: "Phone Number",
  company: "Company",
  jobTitle: "Job Title",
  submittedAt: "Submission Timestamp",
};

function getScoreConfidence(score: number): { label: string; badgeClass: string } {
  if (score < 20 || score > 75) return { label: "High Confidence", badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" };
  if ((score >= 40 && score <= 60)) return { label: "Low Confidence", badgeClass: "bg-red-500/15 text-red-400 border-red-500/30" };
  return { label: "Medium Confidence", badgeClass: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30" };
}

function getConfidence(score: number, signals: RiskSignal[]): { label: string; color: string } {
  const BOUNDARIES = [15, 30, 50, 65, 85];
  const nearBoundary = BOUNDARIES.some(b => Math.abs(score - b) <= 4);
  const aiCount = signals.filter(s => s.source === "ai").length;
  if (nearBoundary || aiCount >= 2) return { label: "Low", color: "text-red-400" };
  if (aiCount === 1) return { label: "Moderate", color: "text-orange-400" };
  if (score === 0) return { label: "Very High", color: "text-emerald-400" };
  return { label: "High", color: "text-teal-400" };
}

function SignalItem({ signal, idx }: { signal: RiskSignal; idx: number }) {
  const source = (signal.source ?? "rule") as "rule" | "ai";
  const src = SOURCE_CONFIG[source];
  const SrcIcon = src.icon;
  return (
    <li
      className="flex items-start justify-between gap-3 p-3 rounded-md bg-muted/20 border border-border/50 animate-in fade-in slide-in-from-left-2"
      style={{ animationDelay: `${idx * 70}ms`, animationFillMode: "backwards" }}
      data-testid={`signal-item-${idx}`}
    >
      <div className="space-y-1.5 min-w-0 flex-1">
        <p className="text-sm font-medium leading-snug">{signal.label}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-xs text-muted-foreground font-mono">{signal.code}</p>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="outline" className={`text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0 gap-1 cursor-help ${src.badgeClass}`} data-testid={`badge-source-${idx}`}>
                <SrcIcon className="h-2.5 w-2.5" />
                {src.label}
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[240px] text-xs">{src.description}</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <Badge variant="outline" className={`shrink-0 text-[10px] uppercase font-bold px-2 py-0.5 ${SEVERITY_CLASS[signal.severity] ?? SEVERITY_CLASS.low}`} data-testid={`badge-severity-${idx}`}>
        {signal.severity}
      </Badge>
    </li>
  );
}

function SignalGroup({ title, description, icon: Icon, iconClass, signals, startIdx, emptyText }: {
  title: string; description: string; icon: typeof ListChecks; iconClass: string;
  signals: RiskSignal[]; startIdx: number; emptyText: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-1">
        <Icon className={`h-4 w-4 ${iconClass}`} />
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-foreground">{title}</span>
          <span className="text-xs text-muted-foreground ml-2">{description}</span>
        </div>
        <Badge variant="outline" className="ml-auto text-xs font-mono">{signals.length}</Badge>
      </div>
      {signals.length === 0
        ? <p className="text-xs text-muted-foreground px-1 py-2 italic">{emptyText}</p>
        : <ul className="space-y-2">{signals.map((s, i) => <SignalItem key={s.code} signal={s} idx={startIdx + i} />)}</ul>
      }
    </div>
  );
}

function AuditRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-border/40 last:border-0">
      <span className="text-xs text-muted-foreground shrink-0 w-36">{label}</span>
      <span className={`text-xs text-right break-all ${mono ? "font-mono text-foreground/80" : "text-foreground"}`}>{value}</span>
    </div>
  );
}

function AuditTrail({ result, input }: { result: VerificationResult; input: SubmissionInput }) {
  const [open, setOpen] = useState(false);
  const ruleSignals = result.signals.filter((s: RiskSignal) => (s.source ?? "rule") === "rule");
  const aiSignals = result.signals.filter((s: RiskSignal) => s.source === "ai");
  const confidence = getConfidence(result.score, result.signals);

  const coreFields = (["name", "email", "phone", "company", "jobTitle"] as const)
    .map(k => ({ key: k, label: FIELD_LABELS[k], value: input[k] as string, provided: !!(input[k] as string)?.trim() }));

  return (
    <Card className="border-border" data-testid="card-audit-trail">
      <button
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-muted/20 transition-colors rounded-lg"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        data-testid="button-toggle-audit"
      >
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Audit Trail</span>
          <Badge variant="outline" className="text-[10px] font-mono ml-1">collapsed by default</Badge>
        </div>
        {open
          ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
          : <ChevronDown className="h-4 w-4 text-muted-foreground" />
        }
      </button>

      {open && (
        <CardContent className="pt-0 pb-5 space-y-6 animate-in fade-in slide-in-from-top-2 duration-200">
          {/* Fields provided */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="h-3.5 w-3.5 text-sky-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">Fields Provided</span>
            </div>
            <div className="rounded-md border border-border/50 bg-muted/10 px-4 divide-y divide-border/30">
              {coreFields.map(f => (
                <div key={f.key} className="flex items-start justify-between gap-4 py-2">
                  <span className="text-xs text-muted-foreground shrink-0 w-32">{f.label}</span>
                  <div className="flex items-center gap-2 text-right">
                    <span className={`text-xs break-all ${f.provided ? "text-foreground" : "text-muted-foreground/50 italic"}`}>
                      {f.provided ? f.value : "—"}
                    </span>
                    <span className={`text-[9px] font-bold px-1 py-0.5 rounded ${f.provided ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                      {f.provided ? "✓" : "✗"}
                    </span>
                  </div>
                </div>
              ))}
              <div className="flex items-start justify-between gap-4 py-2">
                <span className="text-xs text-muted-foreground shrink-0 w-32">Custom Q&amp;A pairs</span>
                <span className="text-xs text-foreground">{input.customAnswers.length} provided</span>
              </div>
            </div>
          </div>

          {/* Rule signals triggered */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 mb-3">
              <ListChecks className="h-3.5 w-3.5 text-sky-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">Rule Signals Triggered</span>
              <Badge variant="outline" className="ml-auto text-[10px] font-mono">{ruleSignals.length} of 10 checks fired</Badge>
            </div>
            {ruleSignals.length === 0
              ? <p className="text-xs text-muted-foreground italic px-1">No deterministic rules were triggered.</p>
              : (
                <div className="rounded-md border border-border/50 bg-muted/10 px-4 divide-y divide-border/30">
                  {ruleSignals.map((s: RiskSignal) => (
                    <div key={s.code} className="flex items-center justify-between py-2 gap-3">
                      <span className="text-xs font-mono text-muted-foreground">{s.code}</span>
                      <Badge variant="outline" className={`text-[9px] uppercase font-bold ${SEVERITY_CLASS[s.severity]}`}>{s.severity}</Badge>
                    </div>
                  ))}
                </div>
              )
            }
          </div>

          {/* AI model */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 mb-3">
              <Brain className="h-3.5 w-3.5 text-violet-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">AI Model Used</span>
            </div>
            <div className="rounded-md border border-border/50 bg-muted/10 px-4 divide-y divide-border/30">
              <AuditRow label="Model" value="RegVerify Behavioral Analysis v1.0" />
              <AuditRow label="Checks run" value="4 semantic / behavioral checks" />
              <AuditRow label="Signals fired" value={`${aiSignals.length} of 4`} />
              <AuditRow label="Checks" value="Copy-paste detection · Answer-question mismatch · Uniform formatting · Behavioral anomaly" />
            </div>
          </div>

          {/* Timestamp + confidence */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 mb-3">
              <Zap className="h-3.5 w-3.5 text-yellow-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">Evaluation Metadata</span>
            </div>
            <div className="rounded-md border border-border/50 bg-muted/10 px-4 divide-y divide-border/30">
              <div className="flex items-start justify-between gap-4 py-2">
                <span className="text-xs text-muted-foreground shrink-0 w-36">Submission timestamp</span>
                <div className="flex items-center gap-1.5 text-right">
                  <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                  <span className="text-xs font-mono text-foreground/80">
                    {format(new Date(input.submittedAt), "MMM d, yyyy HH:mm:ss 'UTC'")}
                  </span>
                </div>
              </div>
              <div className="flex items-start justify-between gap-4 py-2">
                <span className="text-xs text-muted-foreground shrink-0 w-36">Confidence level</span>
                <span className={`text-xs font-bold ${confidence.color}`} data-testid="text-confidence">
                  {confidence.label}
                </span>
              </div>
              <AuditRow label="Signals total" value={`${result.signals.length} (${ruleSignals.length} rule · ${aiSignals.length} AI)`} />
              <AuditRow label="Risk score" value={`${result.score} / 100`} mono />
              <AuditRow label="Decision" value={DECISION_CONFIG[result.decision as Decision]?.label ?? result.decision} />
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

export default function ResultsPage() {
  const [, setLocation] = useLocation();
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [input, setInput] = useState<SubmissionInput | null>(null);

  useEffect(() => {
    const storedResult = resultStore.getResult();
    const storedInput = resultStore.getInput();
    if (!storedResult) {
      setLocation("/");
      return;
    }
    setResult(storedResult);
    setInput(storedInput);
  }, [setLocation]);

  if (!result) return null;

  const decision = result.decision as Decision;
  const cfg = DECISION_CONFIG[decision] ?? getScoreConfig(result.score);
  const Icon = DECISION_ICON[decision] ?? ShieldAlert;

  const ruleSignals = result.signals.filter((s: RiskSignal) => (s.source ?? "rule") === "rule");
  const aiSignals = result.signals.filter((s: RiskSignal) => s.source === "ai");
  const scoreConfidence = getScoreConfidence(result.score);

  const showManualReviewBanner =
    (result.score >= 26 && result.score <= 50) ||
    (aiSignals.length > 0 && result.score >= 26 && result.score < 65);

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => setLocation("/")} className="text-muted-foreground hover:text-foreground" data-testid="button-back">
          <ArrowLeft className="mr-2 h-4 w-4" />
          New Screening
        </Button>
      </div>

      <div className="text-center space-y-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Intelligence Report</p>
        <h1 className="text-2xl font-bold tracking-tight">Verification Result</h1>
      </div>

      {/* Repeat Registrant Banner */}
      {(result.repeatCount ?? 0) > 3 && (
        <div
          className={`flex items-start gap-3 rounded-lg border px-4 py-3 animate-in fade-in slide-in-from-top-2 duration-300 ${
            (result.repeatCount ?? 0) >= 10
              ? "bg-red-500/10 border-red-500/30 text-red-300"
              : "bg-amber-500/10 border-amber-500/30 text-amber-300"
          }`}
          data-testid="banner-repeat-registrant"
        >
          <AlertTriangle className={`h-4 w-4 mt-0.5 shrink-0 ${(result.repeatCount ?? 0) >= 10 ? "text-red-400" : "text-amber-400"}`} />
          <div>
            <p className="text-sm font-bold leading-snug">
              Repeat Registrant — This identity has appeared {result.repeatCount} time{result.repeatCount !== 1 ? "s" : ""} in history
            </p>
            <p className="text-xs mt-0.5 opacity-80">
              {(result.repeatCount ?? 0) >= 10
                ? "High-frequency re-registration detected. Escalate for immediate review."
                : "Multiple prior submissions found with this email address. Manual verification recommended."}
            </p>
          </div>
        </div>
      )}

      {/* Score + Decision Hero */}
      <Card className={`border-2 ${cfg.borderClass} ${cfg.bgClass}`} data-testid="card-result">
        <CardContent className="pt-8 pb-8">
          <div className="flex flex-col items-center gap-6">
            <div className="relative w-40 h-40" data-testid="score-gauge">
              <svg className="w-40 h-40 -rotate-90" viewBox="0 0 90 90">
                <circle cx="45" cy="45" r="40" fill="none" stroke="currentColor" strokeWidth="6" className="text-muted/30" />
                <circle cx="45" cy="45" r="40" fill="none" strokeWidth="6" strokeLinecap="round"
                  strokeDasharray={`${(result.score / 100) * 251.3} 251.3`}
                  className={cfg.textClass} stroke="currentColor"
                  style={{ transition: "stroke-dasharray 0.8s ease" }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-5xl font-bold tabular-nums tracking-tighter ${cfg.textClass}`} data-testid="text-score">{result.score}</span>
                <span className="text-xs text-muted-foreground font-medium mt-1">/ 100</span>
                <Badge
                  variant="outline"
                  className={`mt-2 text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 ${scoreConfidence.badgeClass}`}
                  data-testid="badge-score-confidence"
                >
                  {scoreConfidence.label}
                </Badge>
              </div>
            </div>

            <div className="flex flex-col items-center gap-3">
              <div className={`inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full border font-bold text-lg tracking-wide ${cfg.badgeClass}`} data-testid="badge-decision">
                <Icon className="h-5 w-5" />
                {cfg.label.toUpperCase()}
              </div>
              <p className="text-xs text-muted-foreground">Score range for this decision: {cfg.scoreRange}</p>
            </div>

            <div className={`w-full p-4 rounded-lg border ${cfg.borderClass} ${cfg.bgClass}`}>
              <p className="text-sm text-foreground leading-relaxed" data-testid="text-explanation">{result.explanation}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Manual Review Banner */}
      {showManualReviewBanner && (
        <div className="rounded-lg border-2 border-orange-500/40 bg-orange-500/10 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-400" data-testid="banner-manual-review">
          <div className="flex items-start gap-3 px-4 py-3 border-b border-orange-500/20 bg-orange-500/15">
            <ClipboardList className="h-5 w-5 text-orange-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-bold text-orange-300 leading-snug">Cannot determine automatically — human review recommended</p>
              <p className="text-xs text-orange-400/80 mt-0.5">Confidence is insufficient for an automated pass or fail. A reviewer must inspect this submission before any decision is made.</p>
            </div>
          </div>
          <div className="px-4 py-3 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-400/70 mb-2">Verification checklist</p>
            <ul className="space-y-2">
              {MANUAL_REVIEW_CHECKLIST.map((item, i) => (
                <li key={i} className="flex items-start gap-2.5" data-testid={`checklist-item-${i}`}>
                  <CircleCheck className="h-4 w-4 text-orange-500/50 mt-0.5 shrink-0" />
                  <span className="text-xs text-orange-200/80 leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Risk Signals — split by source */}
      <Card className="border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Detected Risk Signals
            {result.signals.length > 0 && (
              <Badge variant="outline" className="ml-auto text-xs font-mono" data-testid="badge-signal-count">{result.signals.length}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {result.signals.length === 0
            ? <div className="py-8 text-center text-muted-foreground text-sm" data-testid="text-no-signals">No risk signals detected. This submission passed all checks.</div>
            : (
              <div className="space-y-6" data-testid="list-signals">
                <SignalGroup title="Pre-check Rules" description="deterministic pattern matching" icon={ListChecks} iconClass="text-sky-400" signals={ruleSignals} startIdx={0} emptyText="No rule-based signals detected." />
                <div className="border-t border-border" />
                <SignalGroup title="AI Detected" description="semantic & behavioral inference" icon={Cpu} iconClass="text-violet-400" signals={aiSignals} startIdx={ruleSignals.length} emptyText="No AI-detected signals for this submission." />
              </div>
            )
          }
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
              <div key={key} className={`px-3 py-2 rounded border text-xs font-semibold flex items-center justify-between gap-2 ${decision === key ? `${c.badgeClass} ring-1 ring-inset ${c.ringClass}` : "border-border text-muted-foreground"}`} data-testid={`legend-item-${key}`}>
                <span>{c.label}</span>
                <span className="font-mono opacity-60">{c.scoreRange}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Audit Trail */}
      {input && <AuditTrail result={result} input={input} />}

      <div className="pb-4">
        <Button className="w-full" onClick={() => { resultStore.clear(); setLocation("/"); }} data-testid="button-screen-another">
          Screen Another Registration
        </Button>
      </div>
    </div>
  );
}
