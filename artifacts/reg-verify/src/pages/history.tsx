import { useMemo, useState } from "react";
import { useListSubmissions } from "@workspace/api-client-react";
import type { SubmissionRecord, RiskSignal } from "@workspace/api-client-react";
import { format } from "date-fns";
import {
  Loader2, AlertTriangle, WifiOff, X, User, Mail, Phone,
  Building2, Briefcase, Link, Clock, Shield, Brain, LayoutList,
  ChevronRight,
} from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DECISION_CONFIG, getScoreConfig, type Decision } from "@/lib/decisionConfig";

function getEmailDomain(email: string): string {
  return email.split("@")[1]?.toLowerCase() ?? "";
}

function norm(sub: unknown): NormedSubmission {
  const s = sub as Record<string, unknown>;
  return {
    id: s.id as number,
    name: (s.name as string) ?? "",
    email: (s.email as string) ?? "",
    phone: ((s.phone ?? s.phone_number) as string | undefined),
    company: (s.company as string | undefined),
    jobTitle: ((s.job_title ?? s.jobTitle) as string | undefined),
    profileUrl: ((s.profile_url ?? s.profileUrl) as string | undefined),
    score: (s.score as number) ?? 0,
    decision: ((s.label ?? s.decision) as string) ?? "",
    explanation: ((s.explanation) as string | undefined),
    signals: ((s.signals ?? s.rule_signals ?? []) as RiskSignal[]),
    submittedAt: ((s.created_at ?? s.submittedAt ?? s.timestamp) as string | undefined),
    createdAt: ((s.created_at ?? s.createdAt) as string | undefined),
  };
}

interface NormedSubmission {
  id: number;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  profileUrl?: string;
  score: number;
  decision: string;
  explanation?: string;
  signals: RiskSignal[];
  submittedAt?: string;
  createdAt?: string;
}

function buildCounts(items: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const v of items) {
    if (v) map.set(v, (map.get(v) ?? 0) + 1);
  }
  return map;
}

function formatDate(str?: string): string {
  if (!str) return "—";
  const d = new Date(str);
  return isNaN(d.getTime()) ? str : format(d, "MMM d, yyyy HH:mm");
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

const SEVERITY_STYLES: Record<string, string> = {
  high: "bg-red-500/15 text-red-400 border-red-500/30",
  medium: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  low: "bg-blue-500/15 text-blue-400 border-blue-500/30",
};

function SignalItem({ signal }: { signal: RiskSignal }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <div className={`mt-0.5 shrink-0 w-1.5 h-1.5 rounded-full ${
        signal.severity === "high" ? "bg-red-400" :
        signal.severity === "medium" ? "bg-amber-400" : "bg-blue-400"
      }`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground leading-snug">{signal.label}</p>
        <p className="text-[10px] text-muted-foreground mt-0.5 font-mono">{signal.code}</p>
      </div>
      <Badge
        variant="outline"
        className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0 shrink-0 ${SEVERITY_STYLES[signal.severity] ?? ""}`}
      >
        {signal.severity}
      </Badge>
    </div>
  );
}

function DetailField({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-[10px] text-muted-foreground uppercase tracking-wide leading-none mb-0.5">{label}</p>
        <p className="text-sm text-foreground break-all">{value}</p>
      </div>
    </div>
  );
}

interface PatternAlerts {
  email: number;
  domain: number;
  phone: number;
  company: number;
  name: number;
}

function SubmissionDetailPanel({
  sub,
  patternAlerts,
  open,
  onClose,
}: {
  sub: NormedSubmission | null;
  patternAlerts: PatternAlerts | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!sub) return null;

  const cfg = DECISION_CONFIG[sub.decision as Decision] ?? getScoreConfig(sub.score);
  const ruleSignals = sub.signals.filter(s => s.source === "rule");
  const aiSignals = sub.signals.filter(s => s.source === "ai");
  const patternItems = patternAlerts ? [
    patternAlerts.email > 1 && { label: `Same email seen ${patternAlerts.email}× across submissions`, code: "PATTERN_DUPLICATE_EMAIL", severity: "medium" as const },
    patternAlerts.email <= 1 && patternAlerts.domain > 1 && { label: `Same email domain seen ${patternAlerts.domain}× across submissions`, code: "PATTERN_DUPLICATE_DOMAIN", severity: "low" as const },
    patternAlerts.phone > 1 && { label: `Same phone number seen ${patternAlerts.phone}× across submissions`, code: "PATTERN_DUPLICATE_PHONE", severity: "medium" as const },
    patternAlerts.company > 1 && { label: `Same company seen ${patternAlerts.company}× across submissions`, code: "PATTERN_DUPLICATE_COMPANY", severity: "low" as const },
    patternAlerts.name > 1 && { label: `Same name seen ${patternAlerts.name}× across submissions`, code: "PATTERN_DUPLICATE_NAME", severity: "medium" as const },
  ].filter(Boolean) as { label: string; code: string; severity: "low" | "medium" | "high" }[] : [];

  const hasSignals = ruleSignals.length > 0 || aiSignals.length > 0 || patternItems.length > 0;

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[520px] p-0 bg-background border-border flex flex-col"
      >
        <SheetHeader className="px-6 pt-5 pb-4 border-b border-border shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <SheetTitle className="text-lg font-bold text-foreground truncate">
                {sub.name}
              </SheetTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                #{sub.id.toString().padStart(4, "0")} · {formatDate(sub.createdAt)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={onClose}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 overflow-hidden">
          <div className="px-6 py-5 space-y-6">

            {/* Score + Decision */}
            <div className="flex items-center gap-4">
              <div className={`flex items-center justify-center w-16 h-16 rounded-full border-2 font-mono font-bold text-2xl shrink-0 ${cfg.ringClass} ${cfg.textClass}`}>
                {sub.score}
              </div>
              <div>
                <Badge
                  variant="outline"
                  className={`text-xs font-bold uppercase tracking-wide px-3 py-1 ${cfg.badgeClass}`}
                >
                  {cfg.label}
                </Badge>
                <p className="text-xs text-muted-foreground mt-1.5">Fraud risk score out of 100</p>
              </div>
            </div>

            <Separator className="bg-border" />

            {/* Applicant Details */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                Applicant Details
              </h3>
              <div className="space-y-2.5">
                <DetailField icon={User} label="Full Name" value={sub.name} />
                <DetailField icon={Mail} label="Email" value={sub.email} />
                <DetailField icon={Phone} label="Phone" value={sub.phone} />
                <DetailField icon={Building2} label="Company" value={sub.company} />
                <DetailField icon={Briefcase} label="Job Title" value={sub.jobTitle} />
                {sub.profileUrl ? (
                  <div className="flex items-start gap-2.5">
                    <Link className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide leading-none mb-0.5">Profile Link</p>
                      <a
                        href={sub.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline break-all"
                      >
                        {sub.profileUrl}
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5">
                    <Link className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide leading-none mb-0.5">Profile Link</p>
                      <p className="text-sm text-muted-foreground italic">Not provided</p>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-2.5">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide leading-none mb-0.5">Submitted</p>
                    <p className="text-sm text-foreground">{formatDate(sub.submittedAt ?? sub.createdAt)}</p>
                  </div>
                </div>
              </div>
            </div>

            <Separator className="bg-border" />

            {/* Explanation */}
            {sub.explanation && (
              <>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">
                    Evaluation Summary
                  </h3>
                  <p className="text-sm text-foreground leading-relaxed">{sub.explanation}</p>
                </div>
                <Separator className="bg-border" />
              </>
            )}

            {/* Signals */}
            {hasSignals ? (
              <div className="space-y-5">
                {ruleSignals.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Shield className="h-3.5 w-3.5 text-muted-foreground" />
                      <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                        Rule Signals
                      </h3>
                      <span className="text-[10px] text-muted-foreground ml-auto">{ruleSignals.length} detected</span>
                    </div>
                    <div className="divide-y divide-border">
                      {ruleSignals.map(s => <SignalItem key={s.code} signal={s} />)}
                    </div>
                  </div>
                )}

                {aiSignals.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Brain className="h-3.5 w-3.5 text-muted-foreground" />
                      <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                        Pattern Inference Signals
                      </h3>
                      <span className="text-[10px] text-muted-foreground ml-auto">{aiSignals.length} detected</span>
                    </div>
                    <div className="divide-y divide-border">
                      {aiSignals.map(s => <SignalItem key={s.code} signal={s} />)}
                    </div>
                  </div>
                )}

                {patternItems.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <LayoutList className="h-3.5 w-3.5 text-muted-foreground" />
                      <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                        Cross-Submission Patterns
                      </h3>
                      <span className="text-[10px] text-muted-foreground ml-auto">{patternItems.length} detected</span>
                    </div>
                    <div className="divide-y divide-border">
                      {patternItems.map(s => (
                        <SignalItem key={s.code} signal={{ code: s.code, label: s.label, severity: s.severity, source: "rule" }} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-1">
                <Shield className="h-4 w-4 shrink-0" />
                No risk signals detected — submission passed all checks.
              </div>
            )}

            <Separator className="bg-border" />

            {/* Audit Trail */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Audit Trail
                </h3>
              </div>
              <div className="space-y-1.5 text-xs text-muted-foreground font-mono">
                <div className="flex justify-between">
                  <span>Submission ID</span>
                  <span className="text-foreground">#{sub.id.toString().padStart(4, "0")}</span>
                </div>
                <div className="flex justify-between">
                  <span>Scored at</span>
                  <span className="text-foreground">{formatDate(sub.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Rule signals</span>
                  <span className="text-foreground">{ruleSignals.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>AI inference signals</span>
                  <span className="text-foreground">{aiSignals.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cross-submission patterns</span>
                  <span className="text-foreground">{patternItems.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total signals</span>
                  <span className="text-foreground">{ruleSignals.length + aiSignals.length + patternItems.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>Final score</span>
                  <span className={cfg.textClass}>{sub.score} / 100</span>
                </div>
                <div className="flex justify-between">
                  <span>Decision</span>
                  <span className={cfg.textClass}>{cfg.label}</span>
                </div>
              </div>
            </div>

          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

export default function HistoryPage() {
  const { data: submissions, isLoading, isError, error } = useListSubmissions();
  const [selected, setSelected] = useState<NormedSubmission | null>(null);

  const normed = useMemo(() => submissions?.map(s => norm(s as unknown)) ?? [], [submissions]);

  const counts = useMemo(() => ({
    email: buildCounts(normed.map(s => s.email.toLowerCase())),
    domain: buildCounts(normed.map(s => getEmailDomain(s.email))),
    phone: buildCounts(normed.map(s => s.phone?.replace(/\D/g, "") ?? "")),
    company: buildCounts(normed.map(s => s.company?.trim().toLowerCase() ?? "")),
    name: buildCounts(normed.map(s => s.name.trim().toLowerCase())),
  }), [normed]);

  function getPatternAlerts(sub: NormedSubmission): PatternAlerts {
    return {
      email: counts.email.get(sub.email.toLowerCase()) ?? 1,
      domain: counts.domain.get(getEmailDomain(sub.email)) ?? 1,
      phone: sub.phone ? (counts.phone.get(sub.phone.replace(/\D/g, "")) ?? 1) : 1,
      company: sub.company ? (counts.company.get(sub.company.trim().toLowerCase()) ?? 1) : 1,
      name: counts.name.get(sub.name.trim().toLowerCase()) ?? 1,
    };
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Submission History</h1>
        <p className="text-muted-foreground mt-2">
          Repeated email, phone, company, or name are flagged with count badges. Click any row for full details.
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
                  ? "Could not connect to the screening service."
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
                  <TableHead className="text-center w-[100px]">Prior Visits</TableHead>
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

                  return (
                    <TableRow
                      key={sub.id}
                      className={`border-border transition-colors cursor-pointer group ${
                        hasPattern ? "bg-amber-500/5 hover:bg-amber-500/10" : "hover:bg-muted/40"
                      }`}
                      onClick={() => setSelected(sub)}
                      data-testid={`row-submission-${sub.id}`}
                    >
                      <TableCell className="font-mono text-muted-foreground text-xs">
                        #{sub.id.toString().padStart(4, "0")}
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-sm">
                        {formatDate(sub.createdAt)}
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`font-medium ${nameCount > 1 ? "text-amber-400" : "text-foreground group-hover:text-primary transition-colors"}`}>
                            {sub.name}
                          </span>
                          {nameCount > 1 && <PatternBadge label="Name" count={nameCount} />}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className={`text-xs ${emailCount > 1 ? "text-amber-400" : domainCount > 1 ? "text-amber-300/70" : "text-muted-foreground"}`}>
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

                      <TableCell className="text-center">
                        {emailCount > 1 ? (
                          <span className={`inline-flex items-center justify-center font-mono font-bold text-sm rounded-full w-7 h-7 border ${
                            emailCount - 1 >= 10
                              ? "border-red-500/40 text-red-400 bg-red-500/10"
                              : emailCount - 1 >= 3
                              ? "border-amber-500/40 text-amber-400 bg-amber-500/10"
                              : "border-border text-muted-foreground bg-muted/30"
                          }`}>
                            {emailCount - 1}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground/40">—</span>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        <span className={`inline-flex items-center justify-center font-mono font-bold w-9 h-9 rounded-full border-2 text-sm ${cfg.ringClass} ${cfg.textClass}`}>
                          {sub.score}
                        </span>
                      </TableCell>

                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 ${cfg.badgeClass}`}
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

      <SubmissionDetailPanel
        sub={selected}
        patternAlerts={selected ? getPatternAlerts(selected) : null}
        open={selected !== null}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
