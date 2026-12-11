import { randomBytes, createHash } from "node:crypto";
import { db, claimAiCall } from "../lib/db.mjs";
import { json, readJson, handleError, fail } from "../lib/http.mjs";
import { validateWrapInput, derive } from "../lib/validate.mjs";
import { generateStory, fallbackStory } from "../lib/ai.mjs";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
function shortId(len = 6) {
  const bytes = randomBytes(len);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export default async (req) => {
  if (req.method !== "POST") return fail("Use POST.", 405);
  try {
    const input = validateWrapInput(await readJson(req));
    const derived = derive(input);

    let story;
    let aiGenerated = false;
    if (await claimAiCall()) {
      try {
        story = await generateStory(input, derived);
        aiGenerated = true;
      } catch (err) {
        console.error("AI story failed, using template", err);
      }
    }
    story ??= fallbackStory(input, derived);

    const deleteToken = randomBytes(18).toString("base64url");
    const deleteHash = createHash("sha256").update(deleteToken).digest("hex");

    let id;
    for (let attempt = 0; attempt < 4; attempt++) {
      id = shortId();
      try {
        await db().sql`
          INSERT INTO wraps (
            id, public_id, tone, display_name, target_role,
            applications, heard_back, rejections, interviews, offers, ghosted,
            longest_wait_days, months_searching, extras, story, personality,
            ai_generated, include_in_report, delete_token_hash
          ) VALUES (
            ${id}, ${shortId(12)}, ${input.tone}, ${input.displayName}, ${input.targetRole},
            ${input.applications}, ${input.heardBack}, ${input.rejections}, ${input.interviews}, ${input.offers}, ${input.ghosted},
            ${input.longestWaitDays}, ${input.monthsSearching}, ${JSON.stringify(input.extras)}::jsonb, ${JSON.stringify(story)}::jsonb, ${story.personality.title},
            ${aiGenerated}, ${input.includeInReport}, ${deleteHash}
          )`;
        break;
      } catch (err) {
        // Retry only on an id collision.
        if (!String(err?.message || "").includes("duplicate") || attempt === 3) throw err;
      }
    }

    return json({ id, deleteToken, aiGenerated }, 201);
  } catch (err) {
    return handleError(err);
  }
};

export const config = {
  path: "/api/wrap",
  method: "POST",
  // Each visitor can create at most 5 Wrappeds a minute (protects AI credits).
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
