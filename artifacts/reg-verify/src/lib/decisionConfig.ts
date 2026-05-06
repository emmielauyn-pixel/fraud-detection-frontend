export type Decision = "approve" | "likely_approve" | "manual_review" | "quarantine" | "reject" | "blacklist";

export interface DecisionConfig {
  label: string;
  scoreRange: string;
  ringClass: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
}

export const DECISION_CONFIG: Record<Decision, DecisionConfig> = {
  approve: {
    label: "Approve",
    scoreRange: "0 – 14",
    ringClass: "border-emerald-500",
    textClass: "text-emerald-500",
    bgClass: "bg-emerald-500/10",
    borderClass: "border-emerald-500/30",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
  likely_approve: {
    label: "Likely Approve",
    scoreRange: "15 – 29",
    ringClass: "border-teal-400",
    textClass: "text-teal-400",
    bgClass: "bg-teal-400/10",
    borderClass: "border-teal-400/30",
    badgeClass: "bg-teal-400/15 text-teal-400 border-teal-400/30",
  },
  manual_review: {
    label: "Manual Review",
    scoreRange: "30 – 49",
    ringClass: "border-yellow-400",
    textClass: "text-yellow-400",
    bgClass: "bg-yellow-400/10",
    borderClass: "border-yellow-400/30",
    badgeClass: "bg-yellow-400/15 text-yellow-400 border-yellow-400/30",
  },
  quarantine: {
    label: "Quarantine",
    scoreRange: "50 – 64",
    ringClass: "border-orange-500",
    textClass: "text-orange-500",
    bgClass: "bg-orange-500/10",
    borderClass: "border-orange-500/30",
    badgeClass: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  },
  reject: {
    label: "Reject",
    scoreRange: "65 – 84",
    ringClass: "border-red-500",
    textClass: "text-red-500",
    bgClass: "bg-red-500/10",
    borderClass: "border-red-500/30",
    badgeClass: "bg-red-500/15 text-red-400 border-red-500/30",
  },
  blacklist: {
    label: "Blacklist",
    scoreRange: "85 – 100",
    ringClass: "border-rose-700",
    textClass: "text-rose-600",
    bgClass: "bg-rose-700/10",
    borderClass: "border-rose-700/30",
    badgeClass: "bg-rose-700/15 text-rose-400 border-rose-700/30",
  },
};

export function getScoreConfig(score: number): DecisionConfig {
  if (score >= 85) return DECISION_CONFIG.blacklist;
  if (score >= 65) return DECISION_CONFIG.reject;
  if (score >= 50) return DECISION_CONFIG.quarantine;
  if (score >= 30) return DECISION_CONFIG.manual_review;
  if (score >= 15) return DECISION_CONFIG.likely_approve;
  return DECISION_CONFIG.approve;
}
