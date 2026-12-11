# Job Hunt Wrapped 2026

Your year of applications, ghostings and interviews, wrapped into a tap-through story. Pick **Roast me** or **Hype me**, share your story card, and see how you compare in the **Global Ghost Report**.

Built for Netlify Unwrapped 2026 (Week 2: Year in review).

## How it uses Netlify primitives

- **Netlify AI Gateway**: writes each personal story (roast or pep talk, awards, personality, a tip for next year) and turns messy pasted notes into form fields. No API keys: the Anthropic SDK picks up the Gateway's environment variables automatically.
- **Netlify Database**: stores every Wrapped behind a short share link, powers "you vs everyone" comparisons on each story, and adds up anonymous totals for the live Global Ghost Report. Migrations live in `netlify/database/migrations` and apply automatically on deploy.

## Project layout

```
public/                     static site (landing, story player, report)
netlify/functions/          API: /api/wrap, /api/wrap/:id, /api/parse, /api/global
netlify/lib/                shared code (AI prompts, validation, database)
netlify/database/migrations SQL schema
scripts/local-dev.mjs       optional local test server (fake AI + in-memory DB)
```

## Deploy

1. Push this folder to a GitHub repo.
2. In Netlify: **Add new project → Import an existing project → GitHub**, pick the repo. Leave the build command empty; publish directory is `public` (read from `netlify.toml`).
3. Deploy. The first production deploy switches on AI Gateway and creates the database.

Requires a credit-based Netlify plan (Free, Personal or Pro).

## Safety and cost controls

- Rate limit: 5 requests per minute per visitor on the two AI endpoints (code-based rules in the function config).
- Daily AI cap (`DAILY_AI_LIMIT`, default 800). Above it the app keeps working with template text.
- If the AI call fails, the story falls back to templates, so the site never breaks.
- No login. The Global Ghost Report shows only anonymous numbers, never names or free text. Creators can delete their Wrapped from the device they made it on.

## Local testing (optional)

```
npm install
npm install --no-save @electric-sql/pglite
npm run local   # http://localhost:8888
```
