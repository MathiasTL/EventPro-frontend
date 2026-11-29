import { ApiRequestError } from "@/shared/api/client";

type ValidationItem = { msg?: unknown; loc?: unknown };

/**
 * Human-readable message for any thrown value. `apiFetch` already folds the backend `detail`
 * (string or FastAPI validation array) into `ApiRequestError.message`; this also copes with a raw
 * `{ detail }` payload so callers can use it for any error source.
 */
export function apiErrorMessage(error: unknown, fallback = "Ocurrió un error inesperado."): string {
  if (error instanceof ApiRequestError) return error.message || fallback;
  if (error && typeof error === "object" && "detail" in error) {
    const detail = (error as { detail: unknown }).detail;
    if (typeof detail === "string" && detail) return detail;
    if (Array.isArray(detail)) {
      const parts = detail.map((item: ValidationItem) => (typeof item?.msg === "string" ? item.msg : "")).filter(Boolean);
      if (parts.length) return parts.join(" · ");
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
