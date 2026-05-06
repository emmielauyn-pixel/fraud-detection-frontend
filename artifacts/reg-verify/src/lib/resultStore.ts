import type { VerificationResult } from "@workspace/api-client-react/src/generated/api.schemas";

let _result: VerificationResult | null = null;

export const resultStore = {
  set(result: VerificationResult) {
    _result = result;
  },
  get(): VerificationResult | null {
    return _result;
  },
  clear() {
    _result = null;
  },
};
