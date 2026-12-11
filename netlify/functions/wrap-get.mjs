import { createHash } from "node:crypto";
import { db } from "../lib/db.mjs";
import { json, fail, handleError, readJson } from "../lib/http.mjs";

export default async (req, context) => {
  const id = String(context.params?.id || "").toLowerCase();
  if (!/^[a-z0-9]{4,12}$/.test(id)) return fail("Wrapped not found.", 404);

  try {
    if (req.method === "DELETE") return await remove(req, id);
    if (req.method !== "GET") return fail("Method not allowed.", 405);

    const rows = await db().sql`
      UPDATE wraps SET views = views + 1 WHERE id = ${id}
      RETURNING id, created_at, tone, display_name, target_role, applications, heard_back,
                rejections, interviews, offers, ghosted, longest_wait_days, months_searching,
                extras, story, ai_generated, views, public_id, letter, include_in_report`;
    const w = rows[0];
    if (!w) return fail("Wrapped not found. It may have been deleted.", 404);

    const reactionRows = await db().sql`
      SELECT kind, COUNT(*)::int AS n FROM reactions WHERE public_id = ${w.public_id} GROUP BY kind`;
    const reactions = { ghosted: 0, felt: 0, iconic: 0 };
    for (const r of reactionRows) reactions[r.kind] = r.n;

    const ghostRate = w.applications > 0 ? w.ghosted / w.applications : 0;

    // How this person compares with everyone else in the database.
    const cmp = (
      await db().sql`
        SELECT
          COUNT(*)::int AS hunters,
          COUNT(*) FILTER (WHERE applications < ${w.applications})::int AS fewer_apps,
          COUNT(*) FILTER (WHERE ghosted::float / NULLIF(applications, 0) < ${ghostRate})::int AS less_ghosted,
          COALESCE(ROUND(AVG(ghosted::float / NULLIF(applications, 0)) * 100), 0)::int AS avg_ghost_rate,
          COALESCE(ROUND(AVG(applications)), 0)::int AS avg_applications
        FROM wraps
        WHERE include_in_report AND id <> ${id}`
    )[0];

    const others = cmp.hunters;
    const compare =
      others >= 5
        ? {
            hunters: others + 1,
            moreAppsThanPct: Math.round((cmp.fewer_apps / others) * 100),
            moreGhostedThanPct: Math.round((cmp.less_ghosted / others) * 100),
            avgGhostRate: cmp.avg_ghost_rate,
            avgApplications: cmp.avg_applications,
          }
        : null;

    return json(
      {
        id: w.id,
        createdAt: w.created_at,
        tone: w.tone,
        displayName: w.display_name,
        targetRole: w.target_role,
        stats: {
          applications: w.applications,
          heardBack: w.heard_back,
          rejections: w.rejections,
          interviews: w.interviews,
          offers: w.offers,
          ghosted: w.ghosted,
          longestWaitDays: w.longest_wait_days,
          monthsSearching: w.months_searching,
          ghostRate: Math.round(ghostRate * 100),
        },
        extras: w.extras,
        story: w.story,
        aiGenerated: w.ai_generated,
        views: w.views,
        compare,
        reactions,
        inDeck: w.include_in_report,
        publicId: w.public_id,
        letter: w.letter || null,
      },
      200,
      { "cache-control": "no-store" }
    );
  } catch (err) {
    return handleError(err);
  }
};

async function remove(req, id) {
  const { deleteToken } = await readJson(req, 500);
  if (typeof deleteToken !== "string" || deleteToken.length < 10) return fail("Missing delete key.", 403);
  const hash = createHash("sha256").update(deleteToken).digest("hex");
  const rows = await db().sql`DELETE FROM wraps WHERE id = ${id} AND delete_token_hash = ${hash} RETURNING id`;
  if (!rows.length) return fail("You can only delete a Wrapped you created on this device.", 403);
  return json({ deleted: true });
}

export const config = {
  path: "/api/wrap/:id",
  method: ["GET", "DELETE"],
};
