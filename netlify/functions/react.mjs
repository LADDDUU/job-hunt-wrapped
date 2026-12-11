import { createHash } from "node:crypto";
import { db } from "../lib/db.mjs";
import { json, fail, readJson, handleError } from "../lib/http.mjs";

const KINDS = ["ghosted", "felt", "iconic"];

/** One reaction per visitor per card (changing your mind replaces it). Visitors are identified by a salted hash, never stored raw. */
export default async (req, context) => {
  try {
    const { publicId, kind } = await readJson(req, 300);
    if (typeof publicId !== "string" || !/^[a-z0-9]{6,20}$/.test(publicId)) return fail("Unknown card.", 404);
    if (!KINDS.includes(kind)) return fail("Unknown reaction.");

    const ip = context?.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
    const salt = process.env.REACTION_SALT || "jhw-2026";
    const voter = createHash("sha256").update(`${salt}:${ip}:${publicId}`).digest("hex").slice(0, 32);

    const found = await db().sql`SELECT 1 FROM wraps WHERE public_id = ${publicId} AND include_in_report`;
    if (!found.length) return fail("Unknown card.", 404);

    await db().sql`
      INSERT INTO reactions (public_id, kind, voter_hash) VALUES (${publicId}, ${kind}, ${voter})
      ON CONFLICT (public_id, voter_hash) DO UPDATE SET kind = EXCLUDED.kind, created_at = NOW()`;

    const rows = await db().sql`SELECT kind, COUNT(*)::int AS n FROM reactions WHERE public_id = ${publicId} GROUP BY kind`;
    const reactions = { ghosted: 0, felt: 0, iconic: 0 };
    for (const r of rows) reactions[r.kind] = r.n;
    return json({ reactions });
  } catch (err) {
    return handleError(err);
  }
};

export const config = { path: "/api/react", method: "POST" };
