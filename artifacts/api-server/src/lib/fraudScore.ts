interface CustomAnswer {
  question: string;
  answer: string;
}

interface RiskSignal {
  code: string;
  label: string;
  severity: "low" | "medium" | "high";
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
  "mailnesia.com", "mailnull.com", "nomail.xl.cx", "nospam4.us",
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

const SUSPICIOUS_NAME_PATTERNS = [
  /^(test|fake|dummy|admin|user|sample|asdf|qwerty)\s/i,
  /^\d+/,                          // Starts with digits
  /^[^a-z\s'-]+$/i,               // No real letters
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

function hasNumericOnlyName(name: string): boolean {
  return /^\d+$/.test(name.trim());
}

function isSuspiciousName(name: string): boolean {
  if (hasNumericOnlyName(name)) return true;
  if (name.trim().split(/\s+/).length === 1 && name.length < 3) return true;
  return SUSPICIOUS_NAME_PATTERNS.some(p => p.test(name));
}

function isGenericCompany(company: string): boolean {
  const normalized = company.trim().toLowerCase().replace(/[^a-z0-9\s]/g, "");
  return GENERIC_COMPANY_NAMES.includes(normalized);
}

function isGenericJobTitle(title: string): boolean {
  const normalized = title.trim().toLowerCase();
  return GENERIC_JOB_TITLES.includes(normalized);
}

function hasVeryShortAnswers(answers: CustomAnswer[]): boolean {
  if (answers.length === 0) return false;
  const avgLength = answers.reduce((sum, a) => sum + a.answer.trim().length, 0) / answers.length;
  return avgLength < 5;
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

function isLikelyFutureTimestamp(submittedAt: string): boolean {
  const submitted = new Date(submittedAt).getTime();
  const now = Date.now();
  return submitted > now + 60_000; // More than 1 minute in the future
}

function isVeryOldTimestamp(submittedAt: string): boolean {
  const submitted = new Date(submittedAt).getTime();
  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return now - submitted > thirtyDaysMs;
}

export function assessFraudRisk(input: {
  name: string;
  email: string;
  phone: string;
  company: string;
  jobTitle: string;
  customAnswers: CustomAnswer[];
  submittedAt: string;
}): FraudAssessment {
  const signals: RiskSignal[] = [];
  let score = 0;

  // --- Email checks ---
  if (isDisposableEmail(input.email)) {
    signals.push({ code: "DISPOSABLE_EMAIL", label: "Disposable or temporary email address detected", severity: "high" });
    score += 35;
  }
  if (isRoleBasedEmail(input.email)) {
    signals.push({ code: "ROLE_BASED_EMAIL", label: "Role-based email address (e.g. info@, admin@)", severity: "low" });
    score += 8;
  }
  if (!input.email.includes("@") || !input.email.includes(".")) {
    signals.push({ code: "INVALID_EMAIL_FORMAT", label: "Email address appears malformed", severity: "high" });
    score += 30;
  }

  // --- Name checks ---
  if (isSuspiciousName(input.name)) {
    signals.push({ code: "SUSPICIOUS_NAME", label: "Name appears to be a placeholder or test value", severity: "medium" });
    score += 20;
  }

  // --- Phone checks ---
  const digitsOnly = input.phone.replace(/\D/g, "");
  if (digitsOnly.length < 7) {
    signals.push({ code: "INVALID_PHONE", label: "Phone number has too few digits", severity: "medium" });
    score += 15;
  }
  if (/^(.)\1+$/.test(digitsOnly) && digitsOnly.length > 4) {
    signals.push({ code: "REPEATED_PHONE_DIGITS", label: "Phone number consists of repeated digits (e.g. 1111111111)", severity: "high" });
    score += 25;
  }

  // --- Company checks ---
  if (isGenericCompany(input.company)) {
    signals.push({ code: "GENERIC_COMPANY", label: "Company name appears generic or test-like", severity: "medium" });
    score += 18;
  }
  if (!hasConsistentDomain(input.email, input.company)) {
    signals.push({ code: "DOMAIN_MISMATCH", label: "Email domain does not appear to match the stated company", severity: "low" });
    score += 10;
  }

  // --- Job title checks ---
  if (isGenericJobTitle(input.jobTitle)) {
    signals.push({ code: "GENERIC_JOB_TITLE", label: "Job title appears generic or placeholder", severity: "low" });
    score += 8;
  }

  // --- Custom answer checks ---
  if (hasEmptyAnswers(input.customAnswers)) {
    signals.push({ code: "EMPTY_CUSTOM_ANSWERS", label: "One or more custom questions were left unanswered", severity: "low" });
    score += 5;
  } else if (hasVeryShortAnswers(input.customAnswers)) {
    signals.push({ code: "LOW_QUALITY_ANSWERS", label: "Custom question answers are unusually short or minimal", severity: "low" });
    score += 8;
  }

  // --- Timestamp checks ---
  if (isLikelyFutureTimestamp(input.submittedAt)) {
    signals.push({ code: "FUTURE_TIMESTAMP", label: "Submission timestamp is in the future — possible clock manipulation", severity: "high" });
    score += 20;
  }
  if (isVeryOldTimestamp(input.submittedAt)) {
    signals.push({ code: "STALE_TIMESTAMP", label: "Submission timestamp is more than 30 days old", severity: "medium" });
    score += 12;
  }

  // Cap score at 100
  score = Math.min(score, 100);

  // Determine decision (6-level scale)
  let decision: "approve" | "likely_approve" | "manual_review" | "quarantine" | "reject" | "blacklist";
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
