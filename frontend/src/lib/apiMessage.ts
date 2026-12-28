import { ApiError } from "./api";
import en from "../../messages/en.json";

/** User-facing copy for a failed API read. Never invents a numeric fallback. */
export function apiFailureMessage(
  error: Error | undefined,
  fallback: string,
  { upstream = en.errors.upstream, showServerText = true }: { upstream?: string; showServerText?: boolean } = {},
): string {
  if (error instanceof ApiError && error.code === "upstream_unavailable") return upstream;
  if (error?.message && showServerText) return error.message;
  return fallback;
}
