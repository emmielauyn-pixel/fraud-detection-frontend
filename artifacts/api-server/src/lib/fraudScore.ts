interface CustomAnswer {
  question: string;
  answer: string;
}

interface RiskSignal {
  code: string;
  label: string;
  severity: "low" | "medium" | "high";
  source: "rule" | "ai";
}

interface FraudAssessment {
  score: number;
  decision: "approve" | "likely_approve" | "manual_review" | "quarantine" | "reject" | "blacklist";
  explanation: string;
  signals: RiskSignal[];
}

const DISPOSABLE_EMAIL_DOMAINS = [
  "mailinator.com", "guerrillamail.com", "tempmail.com", "throwam.com",
  "yopmail.com", "sharklasers.com", "guerrillamailblock.com", "grr.la",
  "guerrillamail.info", "spam4.me", "trashmail.com", "trashmail.me",
  "fakeinbox.com", "mailnull.com", "spamgourmet.com", "spamgourmet.net",
  "maildrop.cc", "dispostable.com", "tempr.email", "discard.email",
  "mailnesia.com", "nomail.xl.cx", "nospam4.us",
];

const GENERIC_COMPANY_NAMES = [
  "test", "testing", "acme", "example", "demo", "dummy", "fake", "n/a",
  "na", "none", "null", "undefined", "asdf", "qwerty", "company",
  "mycompany", "my company", "abc", "xyz", "company name",
];

const GENERIC_JOB_TITLES = [
  "employee", "worker", "staff", "person", "human", "user", "member",
  "test", "n/a", "na", "none", "null", "undefined", "job title",
];

const KNOWN_PROFILE_PATTERNS = [
  /^https?:\/\/(www\.)?linkedin\.com\/in\//i,
  /^https?:\/\/(www\.)?github\.com\/[^/]+\/?$/i,
  /^https?:\/\/(www\.)?gitlab\.com\/[^/]+\/?$/i,
  /^https?:\/\/(www\.)?twitter\.com\/[^/]+\/?$/i,
  /^https?:\/\/(www\.)?x\.com\/[^/]+\/?$/i,
  /^https?:\/\/(www\.)?behance\.net\/[^/]+\/?$/i,
  /^https?:\/\/(www\.)?dribbble\.com\/[^/]+\/?$/i,
  /^https?:\/\/(www\.)?medium\.com\/@?[^/]+\/?$/i,
  /^https?:\/\/(www\.)?stackoverflow\.com\/users\//i,
  /^https?:\/\/(www\.)?angel\.co\/u\//i,
  /^https?:\/\/(www\.)?wellfound\.com\/u\//i,
];

const SUSPICIOUS_NAME_PATTERNS = [
  /^(test|fake|dummy|admin|user|sample|asdf|qwerty)\s/i,
  /^\d+/,
  /^[^a-z\s'-]+$/i,
];

function getEmailDomain(email: string): string {
  return email.split("@")[1]?.toLowerCase() ?? "";
}

function isDisposableEmail(email: string): boolean {
  const domain = getEmailDomain(email);
  return DISPOSABLE_EMAIL_DOMAINS.includes(domain);
}

function isRoleBasedEmail(email: string): boolean {
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  const rolePrefixes = ["info", "admin", "contact", "support", "noreply", "no-reply", "sales", "marketing", "hello", "team", "hr"];
  return rolePrefixes.some(p => local === p || local.startsWith(p + "."));
}

function isSuspiciousName(name: string): boolean {
  if (/^\d+$/.test(name.trim())) return true;
  if (name.trim().split(/\s+/).length === 1 && name.length < 3) return true;
  return SUSPICIOUS_NAME_PATTERNS.some(p => p.test(name));
}

function isGenericCompany(company: string): boolean {
  const normalized = company.trim().toLowerCase().replace(/[^a-z0-9\s]/g, "");
  return GENERIC_COMPANY_NAMES.includes(normalized);
}

function isGenericJobTitle(title: string): boolean {
  return GENERIC_JOB_TITLES.includes(title.trim().toLowerCase());
}

function hasVeryShortAnswers(answers: CustomAnswer[]): boolean {
  if (answers.length === 0) return false;
  const avg = answers.reduce((sum, a) => sum + a.answer.trim().length, 0) / answers.length;
  return avg < 5;
}

function hasEmptyAnswers(answers: CustomAnswer[]): boolean {
  return answers.some(a => a.answer.trim().length === 0);
}

function hasConsistentDomain(email: string, company: string): boolean {
  if (!email || !company) return true;
  const domain = getEmailDomain(email);
  const freeProviders = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "aol.com", "live.com", "msn.com", "protonmail.com"];
  if (freeProviders.includes(domain)) return true;
  const companyWords = company.toLowerCase().replace(/[^a-z0-9]/g, " ").split(/\s+/).filter(w => w.length > 2);
  return companyWords.some(word => domain.includes(word));
}

function checkProfileUrl(url?: string | null): "missing" | "valid" | "suspicious" {
  if (!url || url.trim().length === 0) return "missing";
  try {
    new URL(url.trim());
  } catch {
    return "suspicious";
  }
  return KNOWN_PROFILE_PATTERNS.some(p => p.test(url.trim())) ? "valid" : "suspicious";
}

function isLikelyFutureTimestamp(submittedAt: string): boolean {
  return new Date(submittedAt).getTime() > Date.now() + 60_000;
}

function isVeryOldTimestamp(submittedAt: string): boolean {
  return Date.now() - new Date(submittedAt).getTime() > 30 * 24 * 60 * 60 * 1000;
}

// ── AI-style checks ────────────────────────────────────────────────────────────

function detectCopyPasteAnswers(answers: CustomAnswer[]): boolean {
  if (answers.length < 2) return false;
  const normalized = answers.map(a => a.answer.trim().toLowerCase());
  const unique = new Set(normalized.filter(a => a.length > 0));
  if (unique.size === 1 && normalized.filter(a => a.length > 0).length > 1) return true;
  return answers.some(a =>
    a.answer.trim().length > 0 &&
    a.answer.trim().toLowerCase() === a.question.trim().toLowerCase()
  );
}

function detectAnswerQuestionMismatch(answers: CustomAnswer[]): boolean {
  return answers.some(a => {
    const q = a.question.trim();
    const ans = a.answer.trim();
    if (ans.length === 0 || q.length === 0) return false;
    if (ans.length === 1) return true;
    if (/^\d+$/.test(ans) && ans.length < 4 && q.length > 10) return true;
    return false;
  });
}

function detectUniformFieldFormatting(input: {
  name: string; company?: string | null; jobTitle?: string | null; customAnswers: CustomAnswer[];
}): boolean {
  const fields = [input.name, input.company, input.jobTitle].filter((f): f is string => !!f && f.trim().length > 0);
  if (fields.length < 2) return false;
  const allShort = fields.every(f => f.trim().length > 0 && f.trim().length <= 6);
  const allSingleWord = fields.every(f => f.trim().split(/\s+/).length === 1);
  return allShort && allSingleWord;
}

function detectBehavioralAnomaly(ruleSignalCount: number): boolean {
  return ruleSignalCount >= 4;
}

export function assessFraudRisk(input: {
  name: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  jobTitle?: string | null;
  profileUrl?: string | null;
  customAnswers: CustomAnswer[];
  submittedAt: string;
}): FraudAssessment {
  const signals: RiskSignal[] = [];
  let score = 0;

  // ── Pre-check Rules ──────────────────────────────────────────────────────────

  if (isDisposableEmail(input.email)) {
    signals.push({ code: "DISPOSABLE_EMAIL", label: "Disposable or temporary email address detected", severity: "high", source: "rule" });
    score += 35;
  }
  if (isRoleBasedEmail(input.email)) {
    signals.push({ code: "ROLE_BASED_EMAIL", label: "Role-based email address (e.g. info@, admin@)", severity: "low", source: "rule" });
    score += 8;
  }
  if (!input.email.includes("@") || !input.email.includes(".")) {
    signals.push({ code: "INVALID_EMAIL_FORMAT", label: "Email address appears malformed", severity: "high", source: "rule" });
    score += 30;
  }

  if (isSuspiciousName(input.name)) {
    signals.push({ code: "SUSPICIOUS_NAME", label: "Name appears to be a placeholder or test value", severity: "medium", source: "rule" });
    score += 20;
  }

  if (!input.phone || input.phone.trim().length === 0) {
    signals.push({ code: "MISSING_PHONE", label: "No phone number provided", severity: "low", source: "rule" });
    score += 5;
  } else {
    const digitsOnly = input.phone.replace(/\D/g, "");
    if (digitsOnly.length < 7) {
      signals.push({ code: "INVALID_PHONE", label: "Phone number has too few digits", severity: "medium", source: "rule" });
      score += 15;
    }
    if (/^(.)\1+$/.test(digitsOnly) && digitsOnly.length > 4) {
      signals.push({ code: "REPEATED_PHONE_DIGITS", label: "Phone number consists of repeated digits (e.g. 1111111111)", severity: "high", source: "rule" });
      score += 25;
    }
  }

  if (input.company && input.company.trim().length > 0) {
    if (isGenericCompany(input.company)) {
      signals.push({ code: "GENERIC_COMPANY", label: "Company name appears generic or test-like", severity: "medium", source: "rule" });
      score += 18;
    }
    if (!hasConsistentDomain(input.email, input.company)) {
      signals.push({ code: "DOMAIN_MISMATCH", label: "Email domain does not appear to match the stated company", severity: "low", source: "rule" });
      score += 10;
    }
  }

  if (input.jobTitle && input.jobTitle.trim().length > 0) {
    if (isGenericJobTitle(input.jobTitle)) {
      signals.push({ code: "GENERIC_JOB_TITLE", label: "Job title appears generic or placeholder", severity: "low", source: "rule" });
      score += 8;
    }
  }

  const profileStatus = checkProfileUrl(input.profileUrl);
  if (profileStatus === "missing") {
    signals.push({ code: "MISSING_PROFILE_URL", label: "No professional profile provided", severity: "low", source: "rule" });
    score += 5;
  } else if (profileStatus === "suspicious") {
    signals.push({ code: "SUSPICIOUS_PROFILE_URL", label: "Profile URL does not match known professional network patterns", severity: "medium", source: "rule" });
    score += 12;
  }

  if (hasEmptyAnswers(input.customAnswers)) {
    signals.push({ code: "EMPTY_CUSTOM_ANSWERS", label: "One or more custom questions were left unanswered", severity: "low", source: "rule" });
    score += 5;
  } else if (hasVeryShortAnswers(input.customAnswers)) {
    signals.push({ code: "LOW_QUALITY_ANSWERS", label: "Custom question answers are unusually short or minimal", severity: "low", source: "rule" });
    score += 8;
  }

  if (isLikelyFutureTimestamp(input.submittedAt)) {
    signals.push({ code: "FUTURE_TIMESTAMP", label: "Submission timestamp is in the future — possible clock manipulation", severity: "high", source: "rule" });
    score += 20;
  }
  if (isVeryOldTimestamp(input.submittedAt)) {
    signals.push({ code: "STALE_TIMESTAMP", label: "Submission timestamp is more than 30 days old", severity: "medium", source: "rule" });
    score += 12;
  }

  const ruleSignalCount = signals.length;

  // ── AI Model Checks ──────────────────────────────────────────────────────────

  if (detectCopyPasteAnswers(input.customAnswers)) {
    signals.push({ code: "AI_COPY_PASTE_ANSWERS", label: "Answers appear identical or copied — template-based submission inferred", severity: "medium", source: "ai" });
    score += 18;
  }

  if (detectAnswerQuestionMismatch(input.customAnswers)) {
    signals.push({ code: "AI_ANSWER_MISMATCH", label: "Answer content is semantically unrelated to the question asked", severity: "medium", source: "ai" });
    score += 14;
  }

  if (detectUniformFieldFormatting(input)) {
    signals.push({ code: "AI_UNIFORM_FORMATTING", label: "All text fields share suspiciously uniform short formatting — consistent with bot submission", severity: "high", source: "ai" });
    score += 22;
  }

  if (detectBehavioralAnomaly(ruleSignalCount)) {
    signals.push({ code: "AI_BEHAVIORAL_ANOMALY", label: "Co-occurrence of multiple weak signals indicates a coordinated or scripted submission pattern", severity: "high", source: "ai" });
    score += 15;
  }

  score = Math.min(score, 100);

  // ── Decision ─────────────────────────────────────────────────────────────────

  let decision: FraudAssessment["decision"];
  let explanation: string;
  const highSignals = signals.filter(s => s.severity === "high");

  if (score >= 85) {
    decision = "blacklist";
    explanation = `This submission has been blacklisted with a critical fraud risk score of ${score}/100. Definitive indicators of fraudulent intent were found: ${highSignals.map(s => s.label).join("; ")}. This registrant should be permanently blocked.`;
  } else if (score >= 65) {
    decision = "reject";
    explanation = `This submission has been rejected with a high fraud risk score of ${score}/100. Strong fraud indicators were detected: ${highSignals.length > 0 ? highSignals.map(s => s.label).join("; ") : `${signals.length} risk signal${signals.length !== 1 ? "s" : ""} identified`}. Do not approve without further investigation.`;
  } else if (score >= 50) {
    decision = "quarantine";
    explanation = `This submission has been quarantined with a risk score of ${score}/100. Multiple suspicious signals suggest a high probability of fraud. Hold and investigate before taking any action.`;
  } else if (score >= 30) {
    decision = "manual_review";
    explanation = `This submission requires manual review with a risk score of ${score}/100. ${signals.length > 0 ? `${signals.length} risk signal${signals.length !== 1 ? "s were" : " was"} detected.` : ""} The signals are inconclusive but warrant human verification before approval.`;
  } else if (score >= 15) {
    decision = "likely_approve";
    explanation = `This submission is likely legitimate with a low risk score of ${score}/100. Minor signals were flagged but are not sufficient grounds for rejection. Standard onboarding may proceed with normal monitoring.`;
  } else {
    decision = "approve";
    explanation = score === 0
      ? `This submission passed all fraud checks with a perfect risk score of 0/100. No suspicious signals were detected. Approved for immediate processing.`
      : `This submission appears legitimate with a minimal risk score of ${score}/100. No meaningful fraud indicators were found.`;
  }

  return { score, decision, explanation, signals };
}
