import { createHash } from "node:crypto";
import { db, claimAiCall } from "../lib/db.mjs";
import { json, fail, readJson, handleError } from "../lib/http.mjs";
import { generateLetter, fallbackLetter } from "../lib/ai.mjs";

const MAX_LETTERS = 3; // a Wrapped's owner can (re)write the letter at most 3 times

/** Owner-only: writes a breakup letter to the company that ghosted them, and saves it on the Wrapped. */
export default async (req, context) => {
  const id = String(context.params?.id || "").toLowerCase();
  if (!/^[a-z0-9]{4,12}$/.test(id)) return fail("Wrapped not found.", 404);
  try {
    const { deleteToken } = await readJson(req, 500);
    if (typeof deleteToken !== "string" || deleteToken.length < 10) return fail("Only the person who made this Wrapped can write its letter.", 403);
    const hash = createHash("sha256").update(deleteToken).digest("hex");

    // Reserve a slot first so parallel clicks can't exceed the cap.
    const rows = await db().sql`
      UPDATE wraps SET letter_count = letter_count + 1
      WHERE id = ${id} AND delete_token_hash = ${hash} AND letter_count < ${MAX_LETTERS}
      RETURNING tone, display_name, target_role, applications, ghosted, interviews, offers,
                longest_wait_days, months_searching, extras, letter_count`;
    if (!rows.length) {
      const exists = await db().sql`SELECT letter_count FROM wraps WHERE id = ${id} AND delete_token_hash = ${hash}`;
      if (!exists.length) return fail("Only the person who made this Wrapped can write its letter.", 403);
      return fail("You've rewritten this letter enough times. Time to let it go. 💔", 429);
    }
    const w = rows[0];

    let letter;
    if (await claimAiCall()) {
      try { letter = await generateLetter(w); } catch (err) { console.error("letter AI failed", err); }
    }
    letter ??= fallbackLetter(w);

    await db().sql`UPDATE wraps SET letter = ${JSON.stringify(letter)}::jsonb WHERE id = ${id}`;
    return json({ letter, rewritesLeft: MAX_LETTERS - w.letter_count });
  } catch (err) {
    return handleError(err);
  }
};

export const config = { path: "/api/wrap/:id/letter", method: "POST" };
