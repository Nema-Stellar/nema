import { ApiError } from "./api";

/** User-facing copy for a failed API read. Never invents a numeric fallback. */
export function apiFailureMessage(error: Error | undefined, fallback: string): string {
  if (error instanceof ApiError && error.code === "upstream_unavailable") {
    return "The vault API cannot reach its upstream right now.";
  }
  if (error?.message) return error.message;
  return fallback;
}
