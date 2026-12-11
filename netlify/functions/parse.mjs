import { claimAiCall } from "../lib/db.mjs";
import { json, fail, readJson, handleError } from "../lib/http.mjs";
import { parseNotes } from "../lib/ai.mjs";

export default async (req) => {
  if (req.method !== "POST") return fail("Use POST.", 405);
  try {
    const { text } = await readJson(req, 16000);
    if (typeof text !== "string" || text.trim().length < 10)
      return fail("Paste a few lines about your job hunt first.");
    if (!(await claimAiCall()))
      return fail("Our AI helper is resting after a busy day. Please fill the form by hand.", 503);

    const fields = await parseNotes(text.slice(0, 12000));
    return json(fields);
  } catch (err) {
    return handleError(err);
  }
};

export const config = {
  path: "/api/parse",
  method: "POST",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
