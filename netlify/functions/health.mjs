import Anthropic from "@anthropic-ai/sdk";
import { db } from "../lib/db.mjs";
import { json } from "../lib/http.mjs";
import { parseNotes, generateStory } from "../lib/ai.mjs";
import { validateWrapInput, derive } from "../lib/validate.mjs";

/** Diagnostics: is the database reachable, and is AI Gateway configured and answering? No secrets are returned. */
export default async (req) => {
  const env = {
    ANTHROPIC_API_KEY: Boolean(process.env.ANTHROPIC_API_KEY),
    ANTHROPIC_BASE_URL: Boolean(process.env.ANTHROPIC_BASE_URL),
    NETLIFY_AI_GATEWAY_KEY: Boolean(process.env.NETLIFY_AI_GATEWAY_KEY),
    NETLIFY_AI_GATEWAY_URL: Boolean(process.env.NETLIFY_AI_GATEWAY_URL),
  };

  let database = "ok";
  try { await db().sql`SELECT 1`; } catch (e) { database = String(e?.message || e).slice(0, 200); }

  const q = new URL(req.url).searchParams;
  const model = q.get("model") || process.env.JHW_MODEL || "claude-haiku-5-5";
  const extra = {};
  if (q.get("temp")) extra.temperature = Number(q.get("temp"));
  if (q.get("system")) extra.system = "You are a helpful assistant.";
  let ai;
  const t0 = Date.now();
  try {
    const msg = await new Anthropic().messages.create({ model, max_tokens: 20, ...extra, messages: [{ role: "user", content: "Say OK" }] });
    ai = { ok: true, model, ms: Date.now() - t0, reply: msg.content?.[0]?.text?.slice(0, 40) };
  } catch (e) {
    ai = { ok: false, model, ms: Date.now() - t0, status: e?.status ?? null, error: String(e?.message || e).slice(0, 400) };
  }

  let full = null;
  const which = q.get("full");
  if (which) {
    const t1 = Date.now();
    try {
      if (which === "parse") {
        full = { ok: true, result: await parseNotes("Applied to around 45 companies since March. KPMG never replied. 5 interviews, 12 rejections. Longest wait about 7 weeks.") };
      } else {
        const input = validateWrapInput({ tone: "roast", applications: 64, heardBack: 22, rejections: 15, interviews: 7, offers: 1, longestWaitDays: 58, extras: { ghostedBy: "KPMG" } });
        const story = await generateStory(input, derive(input));
        full = { ok: true, intro: story.intro, personality: story.personality, verdict: story.verdict };
      }
    } catch (e) {
      full = { ok: false, error: String(e?.message || e).slice(0, 500), status: e?.status ?? null };
    }
    full.ms = Date.now() - t1;
  }

  return json({ env, database, ai, full }, 200, { "cache-control": "no-store" });
};

export const config = { path: "/api/health", method: "GET" };
