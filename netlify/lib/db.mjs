import { getDatabase } from "@netlify/database";

let instance;

/** Netlify Database client. Tests can swap it via globalThis.__JHW_DB__. */
export function db() {
  if (globalThis.__JHW_DB__) return globalThis.__JHW_DB__;
  instance ??= getDatabase();
  return instance;
}

const DAILY_AI_LIMIT = Number(process.env.DAILY_AI_LIMIT || 800);

/**
 * Counts one AI call for today and says whether we're still under the daily cap.
 * Over the cap, the app keeps working with template text instead of AI.
 */
export async function claimAiCall() {
  try {
    const rows = await db().sql`
      INSERT INTO ai_usage (day, calls) VALUES (CURRENT_DATE, 1)
      ON CONFLICT (day) DO UPDATE SET calls = ai_usage.calls + 1
      RETURNING calls`;
    return Number(rows[0]?.calls ?? 0) <= DAILY_AI_LIMIT;
  } catch (err) {
    console.error("ai_usage update failed", err);
    return true;
  }
}
