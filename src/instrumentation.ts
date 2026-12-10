import type { Instrumentation } from "next";

/**
 * Logs every error the server captures while rendering or handling a
 * request as one structured line on stdout, like the evaluation loader's.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  // The app runs on Node.js only; the logger writes to its stdout.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logEvent } = await import("@/server/log");
  logEvent("error", "request_failed", {
    method: request.method,
    path: request.path,
    route: context.routePath,
    routeType: context.routeType,
    error: error instanceof Error ? error.message : String(error),
    digest:
      typeof error === "object" && error !== null && "digest" in error
        ? String(error.digest)
        : undefined,
  });
};
