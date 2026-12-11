import { db } from "../lib/db.mjs";
import { json, handleError } from "../lib/http.mjs";

/** The Global Ghost Report: anonymous totals across every Wrapped. */
export default async () => {
  try {
    const d = db();
    const [totals] = await d.sql`
      SELECT
        COUNT(*)::int                                   AS hunters,
        COALESCE(SUM(applications), 0)::int             AS applications,
        COALESCE(SUM(heard_back), 0)::int               AS heard_back,
        COALESCE(SUM(rejections), 0)::int               AS rejections,
        COALESCE(SUM(interviews), 0)::int               AS interviews,
        COALESCE(SUM(offers), 0)::int                   AS offers,
        COALESCE(SUM(ghosted), 0)::int                  AS ghosted,
        COALESCE(MAX(longest_wait_days), 0)::int        AS longest_wait,
        COALESCE(ROUND(AVG(longest_wait_days)), 0)::int AS avg_longest_wait,
        COUNT(*) FILTER (WHERE offers > 0)::int         AS hunters_with_offer,
        COUNT(*) FILTER (WHERE tone = 'roast')::int     AS roasted,
        COUNT(*) FILTER (WHERE tone = 'hype')::int      AS hyped
      FROM wraps WHERE include_in_report`;

    const [rx] = await d.sql`SELECT COUNT(*)::int AS reactions, COUNT(*) FILTER (WHERE kind = 'felt')::int AS felt FROM reactions`;
    totals.reactions = rx.reactions;
    totals.felt = rx.felt;

    const personalities = await d.sql`
      SELECT personality AS title, COUNT(*)::int AS count
      FROM wraps WHERE include_in_report AND personality IS NOT NULL
      GROUP BY personality ORDER BY count DESC, personality LIMIT 6`;

    const ghostBuckets = await d.sql`
      SELECT bucket, COUNT(*)::int AS count FROM (
        SELECT LEAST(FLOOR(ghosted::float / NULLIF(applications, 0) * 5), 4)::int AS bucket
        FROM wraps WHERE include_in_report AND applications > 0
      ) b GROUP BY bucket ORDER BY bucket`;

    const recent = await d.sql`
      SELECT applications, ghosted, offers, personality, story->'personality'->>'emoji' AS emoji, created_at
      FROM wraps WHERE include_in_report
      ORDER BY created_at DESC LIMIT 8`;

    const buckets = [0, 0, 0, 0, 0];
    for (const b of ghostBuckets) if (b.bucket >= 0 && b.bucket <= 4) buckets[b.bucket] = b.count;

    return json(
      {
        totals,
        rates: {
          ghostRate: totals.applications ? Math.round((totals.ghosted / totals.applications) * 100) : 0,
          replyRate: totals.applications ? Math.round((totals.heard_back / totals.applications) * 100) : 0,
          interviewRate: totals.applications ? Math.round((totals.interviews / totals.applications) * 100) : 0,
          applicationsPerOffer: totals.offers ? Math.round(totals.applications / totals.offers) : null,
        },
        personalities,
        ghostBuckets: buckets,
        recent: recent.map((r) => ({
          applications: r.applications,
          ghostRate: r.applications ? Math.round((r.ghosted / r.applications) * 100) : 0,
          offers: r.offers,
          personality: r.personality,
          emoji: r.emoji,
          createdAt: r.created_at,
        })),
        generatedAt: new Date().toISOString(),
      },
      200,
      // Cache briefly at the edge so a busy report page doesn't hammer the database.
      { "cache-control": "public, max-age=0, must-revalidate", "netlify-cdn-cache-control": "public, max-age=30, stale-while-revalidate=120" }
    );
  } catch (err) {
    return handleError(err);
  }
};

export const config = { path: "/api/global", method: "GET" };
