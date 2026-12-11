// Local test server: serves /public, routes /api/* to the Netlify Functions,
// uses an in-memory Postgres (PGlite) and a fake AI. Not deployed.
//   npm install --no-save @electric-sql/pglite && npm run local
import http from "node:http";
import { readFile } from "node:fs/promises";
import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const root = new URL("..", import.meta.url).pathname;
const pg = new PGlite();
for (const dir of readdirSync(join(root, "netlify/database/migrations")).sort()) {
  await pg.exec(readFileSync(join(root, "netlify/database/migrations", dir, "migration.sql"), "utf8"));
}

// Minimal stand-in for @netlify/database's sql tagged template.
function sql(strings, ...values) {
  let text = strings[0];
  values.forEach((v, i) => (text += `$${i + 1}` + strings[i + 1]));
  return pg.query(text, values).then((r) => r.rows);
}
globalThis.__JHW_DB__ = { sql };

// Fake AI: returns story JSON or parse JSON depending on the prompt.
globalThis.__JHW_AI__ = async ({ system, user }) => {
  await new Promise((r) => setTimeout(r, 600));
  if (system.includes("extract job-hunt statistics")) {
    return { applications: 58, heard_back: 21, rejections: 14, interviews: 6, offers: 1, longest_wait_days: 63, months_searching: 8, ghosted_by: "Deloitte", target_role: "Finance internships", summary: "Found about 58 applications and one offer." };
  }
  const d = JSON.parse(user.match(/<user_data>([\s\S]*)<\/user_data>/)[1]);
  const roast = d.mode === "ROAST";
  if (system.includes("breakup letter")) {
    return { greeting: `Dear ${d.to},`, body: `It's been ${d.longest_wait_days} days. I checked my inbox more than my bank account.\n\nI sent ${d.applications_sent} applications this year and you couldn't send one line back. I'm not angry. I'm just updating my LinkedIn headline.`, signoff: `Never yours,\n${d.writer_name || "Me"}`, ps: "I saw you reposted the role. Bold." };
  }
  return {
    intro: roast ? "You treated LinkedIn like a slot machine and kept pulling the lever." : "You kept showing up, even on the days the inbox stayed empty.",
    applications_line: `${d.applications_sent} applications. Your cover letter template has seen things.`,
    funnel_line: `${d.applications_sent} went in, ${d.interviews} interviews came out. The funnel took its cut.`,
    ghost_line: `${d.ghosted_no_reply} companies read your CV and chose violence: silence.`,
    wait_line: `${d.longest_wait_days ?? "Too many"} days waiting for one email. You could have learned French.`,
    awards: [
      { title: "Ghost of the Year", winner: d.company_that_ghosted_hardest || "The ATS", reason: "Opened your application, then left the building." },
      { title: "Most Unhinged Question", winner: "That one interviewer", reason: d.weirdest_interview_question || "Asked where you see yourself in 5 years. Unemployed, apparently." },
      { title: "Comeback of the Year", winner: d.name || "You", reason: d.proudest_moment || "Kept applying after rejection #10." },
    ],
    personality: { title: roast ? "The Spreadsheet Warrior" : (d.applications_sent > 90 ? "The Volume Machine" : "The Eternal Optimist"), description: "Tracked every application like a quarterly forecast and refused to miss a deadline." },
    verdict: roast
      ? `You applied with the energy of someone whose rent is due and the patience of a monk. ${d.ghost_rate_percent}% ghosted is not a statistic, it is a lifestyle. Recruiters owe you a fruit basket.`
      : `${d.applications_sent} applications is ${d.applications_sent} times you bet on yourself. The market was loud with silence and you kept going. That grit is exactly what your next team needs.`,
    takeaway: "Send a short follow-up 7 days after applying. One line, one specific reason. It beats 20 blind applications.",
    profile: [
      { prompt: "My biggest red flag as a candidate", answer: "I call every rejection email 'closure' and frame it." },
      { prompt: "I'm looking for", answer: `Someone who replies in less than ${d.longest_wait_days ?? 30} days. Standards are low.` },
      { prompt: "Together we could", answer: "finally turn 'we'll keep your CV on file' into an actual file." },
    ],
    headline: roast ? `${d.applications_sent} applications, ${d.ghost_rate_percent}% ghosted, still standing` : `${d.applications_sent} shots taken, ready for 2027`,
  };
};

const fnFiles = readdirSync(join(root, "netlify/functions")).filter((f) => f.endsWith(".mjs"));
const routes = [];
for (const f of fnFiles) {
  const mod = await import(join(root, "netlify/functions", f));
  const pattern = new RegExp("^" + mod.config.path.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$");
  const methods = [].concat(mod.config.method || []);
  routes.push({ pattern, methods, handler: mod.default });
}

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png" };

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) {
      const route = routes.find((r) => r.pattern.test(url.pathname) && (!r.methods.length || r.methods.includes(req.method)));
      if (!route) { res.writeHead(404).end("no route"); return; }
      const params = url.pathname.match(route.pattern).groups || {};
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const request = new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
      const response = await route.handler(request, { params, ip: req.socket.remoteAddress + (req.headers["x-test-ip"] || "") });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    let path = url.pathname;
    if (path === "/") path = "/index.html";
    if (path.startsWith("/w/")) path = "/wrap.html";
    if (path === "/ghost-report") path = "/report.html";
    if (path === "/swipe") path = "/swipe.html";
    try {
      const body = await readFile(join(root, "public", path));
      res.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" }).end(body);
    } catch {
      res.writeHead(404).end("Not found");
    }
  })
  .listen(process.env.PORT || 8888, () => console.log(`Local: http://localhost:${process.env.PORT || 8888}`));
