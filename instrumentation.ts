import type { Instrumentation } from "next";

/**
 * Server-side error logging with the same digest the portal error
 * page shows the user, so a reported code can be matched to the
 * exact server error in the hosting logs.
 */
export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context,
) => {
  const digest = (error as { digest?: string })?.digest;
  console.error(
    `[request-error] digest=${digest ?? "-"} ${request.method} ${request.path} ` +
      `route=${context.routePath} type=${context.routeType}`,
    error,
  );
};
