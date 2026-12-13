import type { ActionResult } from "@/server/actions";

export const STALE_ACTION_ERROR_KO =
  "앱이 새 버전으로 바뀌었거나 연결이 잠시 끊겼어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.";

/**
 * Wraps a server action so a thrown client-side failure becomes an `ok: false` result.
 * After a deploy, pages opened on the previous build call server action ids the new build no
 * longer has ("Failed to find Server Action"), which throws instead of returning a result and
 * previously left buttons silently doing nothing.
 */
export function safe<A extends unknown[], T>(
  action: (...args: A) => Promise<ActionResult<T>>,
): (...args: A) => Promise<ActionResult<T>> {
  return async (...args: A) => {
    try {
      return await action(...args);
    } catch (err) {
      console.error("[server action failed]", err);
      return { ok: false, error: STALE_ACTION_ERROR_KO };
    }
  };
}
