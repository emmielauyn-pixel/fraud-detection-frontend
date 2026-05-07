import type { VerificationResult } from "@workspace/api-client-react/src/generated/api.schemas";

export interface SubmissionInput {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  customAnswers: Array<{ question: string; answer: string }>;
  submittedAt: string;
}

interface StoredEntry {
  result: VerificationResult;
  input: SubmissionInput;
}

let _entry: StoredEntry | null = null;

export const resultStore = {
  set(result: VerificationResult, input: SubmissionInput) {
    _entry = { result, input };
  },
  getResult(): VerificationResult | null {
    return _entry?.result ?? null;
  },
  getInput(): SubmissionInput | null {
    return _entry?.input ?? null;
  },
  clear() {
    _entry = null;
  },
};
