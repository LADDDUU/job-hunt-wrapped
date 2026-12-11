import { db } from "../lib/db.mjs";
import { json } from "../lib/http.mjs";

/** Lightweight status check: database reachable and AI Gateway configured. Never calls the AI (no credit use). */
export default async () => {
  const aiGatewayConfigured = Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_BASE_URL);
  let database = "ok";
  try { await db().sql`SELECT 1`; } catch { database = "error"; }
  return json({ database, aiGatewayConfigured }, 200, { "cache-control": "no-store" });
};

export const config = { path: "/api/health", method: "GET" };
