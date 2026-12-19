import type { Instrumentation } from "next";

// Every uncaught server error lands in the host's logs; with OPS_ALERT_EMAIL set it is also mailed to the operator, at most once an hour per kind (ADR 0062).
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const err = error as { name?: string; message?: string; digest?: string; stack?: string } | null;
  // Database errors quote the row's values, so addresses are masked before the message leaves the server.
  const message = String(err?.message ?? error).replace(/[^\s@()'"]+@[^\s@()'"]+/g, "<email>").slice(0, 300);
  // The real path can hold an invite code or a token; the route pattern (/join/[code]) names the same place without it.
  const path = context.routePath;
  const { alertOperator } = await import("@/lib/ops-alert");
  await alertOperator({
    fingerprint: `${context.routePath}|${err?.name ?? "Error"}|${message.slice(0, 120)}`,
    subject: `Gatsby error on ${context.routePath}: ${message.slice(0, 80)}`,
    body: [
      `${request.method} ${path}`,
      `${context.routeType} in ${context.routerKind}${context.renderSource ? `, ${context.renderSource}` : ""}`,
      `host ${String(request.headers.host ?? "unknown")}`,
      err?.digest ? `digest ${err.digest}` : "",
      "",
      message,
      ...(err?.stack ?? "").split("\n").slice(1, 9),
    ].join("\n"),
  });
};
