import { db } from "../lib/db.mjs";
import { json, handleError } from "../lib/http.mjs";

/** Anonymous swipe deck: random hunters who opted in. Only numbers and AI-written text, never what people typed. */
export default async (req) => {
  try {
    const url = new URL(req.url);
    const exclude = (url.searchParams.get("exclude") || "").slice(0, 20);
    const rows = await db().sql`
      SELECT w.public_id, w.applications, w.heard_back, w.ghosted, w.interviews, w.offers, w.rejections,
             w.longest_wait_days, w.story->'personality' AS personality, w.story->'profile' AS profile, w.created_at,
             COALESCE(r.ghosted, 0)::int AS r_ghosted, COALESCE(r.felt, 0)::int AS r_felt, COALESCE(r.iconic, 0)::int AS r_iconic
      FROM wraps w
      LEFT JOIN (
        SELECT public_id,
               COUNT(*) FILTER (WHERE kind = 'ghosted') AS ghosted,
               COUNT(*) FILTER (WHERE kind = 'felt') AS felt,
               COUNT(*) FILTER (WHERE kind = 'iconic') AS iconic
        FROM reactions GROUP BY public_id
      ) r ON r.public_id = w.public_id
      WHERE w.include_in_report AND w.public_id <> ${exclude} AND w.story->'profile' IS NOT NULL
      ORDER BY random()
      LIMIT 30`;

    const cards = rows.map((r) => ({
      publicId: r.public_id,
      personality: { title: r.personality?.title, emoji: r.personality?.emoji, description: r.personality?.description },
      profile: Array.isArray(r.profile) ? r.profile.slice(0, 3) : [],
      stats: {
        matches: r.applications,
        ghosted: r.ghosted,
        firstDates: r.interviews,
        official: r.offers,
        rejections: r.rejections,
        longestWaitDays: r.longest_wait_days,
        ghostRate: r.applications ? Math.round((r.ghosted / r.applications) * 100) : 0,
      },
      reactions: { ghosted: r.r_ghosted, felt: r.r_felt, iconic: r.r_iconic },
    }));
    return json({ cards }, 200, { "cache-control": "no-store" });
  } catch (err) {
    return handleError(err);
  }
};

export const config = { path: "/api/deck", method: "GET" };
