import { HttpError } from "./http.mjs";

const MAX_COUNT = 5000;

function int(value, field, { min = 0, max = MAX_COUNT, optional = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) return null;
    throw new HttpError(`Please fill in "${field}".`);
  }
  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw new HttpError(`"${field}" must be a whole number.`);
  if (n < min || n > max) throw new HttpError(`"${field}" must be between ${min} and ${max}.`);
  return n;
}

/** Strips control characters and angle brackets, collapses whitespace, caps length. */
export function cleanText(value, max = 80) {
  if (typeof value !== "string") return null;
  const t = value
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return t || null;
}

/** Validates the form payload and returns a clean, consistent input object. */
export function validateWrapInput(body) {
  const input = {
    tone: body.tone === "hype" ? "hype" : "roast",
    displayName: cleanText(body.displayName, 30),
    targetRole: cleanText(body.targetRole, 50),
    applications: int(body.applications, "Applications sent", { min: 1 }),
    heardBack: int(body.heardBack, "Heard back"),
    rejections: int(body.rejections, "Rejections"),
    interviews: int(body.interviews, "Interviews"),
    offers: int(body.offers, "Offers", { max: 100 }),
    longestWaitDays: int(body.longestWaitDays, "Longest wait", { optional: true, max: 730 }),
    monthsSearching: int(body.monthsSearching, "Months searching", { optional: true, min: 1, max: 36 }),
    extras: {
      ghostedBy: cleanText(body.extras?.ghostedBy, 50),
      weirdestQuestion: cleanText(body.extras?.weirdestQuestion, 140),
      proudestMoment: cleanText(body.extras?.proudestMoment, 140),
    },
    includeInReport: body.includeInReport !== false,
  };

  if (input.heardBack > input.applications)
    throw new HttpError("You can't hear back from more companies than you applied to.");
  if (input.rejections > input.heardBack)
    throw new HttpError("Rejections are replies too, so they can't be more than \"Heard back\".");
  if (input.offers > input.applications)
    throw new HttpError("More offers than applications? Teach us your ways. (Please check the numbers.)");

  input.ghosted = input.applications - input.heardBack;
  return input;
}

/** Derived numbers used by the story and the report. */
export function derive(input) {
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  return {
    ghostRate: pct(input.ghosted, input.applications),
    replyRate: pct(input.heardBack, input.applications),
    interviewRate: pct(input.interviews, input.applications),
    rejectionRate: pct(input.rejections, input.applications),
    applicationsPerOffer: input.offers > 0 ? Math.round(input.applications / input.offers) : null,
  };
}
