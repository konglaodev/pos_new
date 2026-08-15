import { NextResponse } from "next/server";

/**
 * CORS for the tablet terminal, which runs on its own origin.
 *
 * These endpoints authenticate with a Bearer token, never a cookie, so a
 * permissive origin is not itself a way in: a hostile page still has to steal a
 * token to read anything. Credentials are deliberately NOT allowed, which keeps
 * ambient cookie auth impossible here. Set POS_ALLOWED_ORIGINS to a
 * comma-separated list to lock it down to specific tablets.
 */
const CONFIGURED = (process.env.POS_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

export function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    CONFIGURED.length === 0 ? "*" : origin && CONFIGURED.includes(origin) ? origin : "";

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
  if (allowed) headers["Access-Control-Allow-Origin"] = allowed;
  if (CONFIGURED.length > 0) headers["Vary"] = "Origin";
  return headers;
}

/** Attach CORS headers to a response produced by a terminal route. */
export function withCors(res: Response, req: Request): Response {
  for (const [key, value] of Object.entries(corsHeaders(req.headers.get("origin")))) {
    res.headers.set(key, value);
  }
  return res;
}

/** Shared preflight handler for every /api/terminal route. */
export function preflight(req: Request): Response {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(req.headers.get("origin")),
  });
}
