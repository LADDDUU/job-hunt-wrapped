export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

export function fail(message, status = 400) {
  return json({ error: message }, status);
}

export async function readJson(req, maxBytes = 20000) {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError("That's a lot of text. Please trim it down.", 413);
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new HttpError("Request body must be valid JSON.", 400);
  }
}

export class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function handleError(err) {
  if (err instanceof HttpError) return fail(err.message, err.status);
  console.error(err);
  return fail("Something went wrong on our side. Please try again.", 500);
}
