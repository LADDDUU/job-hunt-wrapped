import { h, fmt, countUp } from "./common.js";

const root = document.getElementById("report");

async function load() {
  let g;
  try {
    const res = await fetch("/api/global");
    if (!res.ok) throw new Error();
    g = await res.json();
  } catch {
    root.replaceChildren(h("p", { class: "empty" }, "The ghosts are hiding right now. Refresh in a moment."));
    return;
  }
  render(g);
}

function render(g) {
  const t = g.totals;
  if (!t.hunters) {
    root.replaceChildren(
      h("div", { class: "box", style: "text-align:center; padding:50px" },
        h("div", { style: "font-size:64px" }, "👻"),
        h("h3", {}, "No hunters yet. Suspiciously quiet."),
        h("p", { class: "note" }, "Be the first to add your numbers."),
        h("a", { class: "btn btn-primary", href: "/#make" }, "Wrap my year →"))
    );
    return;
  }

  const kpi = (value, label, bg, isPct = false) => {
    const b = h("b", {}, "0");
    queueMicrotask(() => (isPct ? (b.textContent = value) : countUp(b, value)));
    return h("div", { class: "kpi", style: `background:${bg}` }, b, h("span", {}, label));
  };

  const kpis = h("div", { class: "kpis" },
    kpi(t.hunters, t.hunters === 1 ? "hunter wrapped" : "hunters wrapped", "var(--lime)"),
    kpi(t.applications, "applications sent", "var(--cyan)"),
    kpi(`${g.rates.ghostRate}%`, "never got a reply", "var(--pink)", true),
    kpi(g.rates.applicationsPerOffer ? `1 in ${fmt(g.rates.applicationsPerOffer)}` : "0", "applications became an offer", "var(--orange)", true));

  // Funnel
  const max = Math.max(t.applications, 1);
  const funnelRows = [
    ["Applications", t.applications, "var(--lime)"],
    ["Heard back", t.heard_back, "var(--cyan)"],
    ["Interviews", t.interviews, "var(--pink)"],
    ["Offers", t.offers, "var(--orange)"],
  ].map(([label, n, color]) => {
    const fill = h("i", { style: `background:${color}` });
    setTimeout(() => (fill.style.width = `${Math.max((n / max) * 100, n > 0 ? 1.5 : 0)}%`), 200);
    return h("div", { class: "funnel-row" }, h("span", {}, label), h("b", {}, fmt(n)), h("div", { class: "bar" }, fill));
  });
  const funnel = h("div", { class: "box" },
    h("h3", {}, "Everyone's funnel, combined"),
    h("p", { class: "note" }, `${g.rates.replyRate}% of applications got any reply. ${g.rates.interviewRate}% led to an interview.`),
    h("div", { class: "funnel" }, funnelRows));

  // Ghost-rate histogram
  const labels = ["0–20%", "20–40%", "40–60%", "60–80%", "80–100%"];
  const bmax = Math.max(...g.ghostBuckets, 1);
  const hist = h("div", { class: "box" },
    h("h3", {}, "How ghosted are hunters?"),
    h("p", { class: "note" }, "Number of hunters by share of their applications that got no reply."),
    h("div", { class: "hist", role: "img", "aria-label": labels.map((l, i) => `${l}: ${g.ghostBuckets[i]} hunters`).join(", ") },
      g.ghostBuckets.map((n, i) => {
        const bar = h("i", { style: "height:0" });
        setTimeout(() => (bar.style.height = `${(n / bmax) * 100}%`), 250 + i * 80);
        return h("div", { class: "col" }, h("b", {}, fmt(n)), bar, h("span", {}, labels[i]));
      })));

  // Personalities
  const pmax = Math.max(...g.personalities.map((p) => p.count), 1);
  const personas = h("div", { class: "box" },
    h("h3", {}, "Most common hunter personalities"),
    h("p", { class: "note" }, "As diagnosed by AI from everyone's numbers."),
    g.personalities.length
      ? h("ul", { class: "persona-list" }, g.personalities.map((p) =>
          h("li", {}, h("span", {}, p.title), h("span", {}, fmt(p.count)), h("div", { class: "bar" }, h("i", { style: `width:${(p.count / pmax) * 100}%` })))))
      : h("p", { class: "empty" }, "Not enough data yet."));

  // Recent feed
  const feed = h("div", { class: "box" },
    h("h3", {}, "Just wrapped"),
    h("p", { class: "note" }, "The latest hunters, anonymised."),
    h("ul", { class: "feed" }, g.recent.map((r) =>
      h("li", {},
        h("span", { class: "e" }, r.emoji || "🎁"),
        h("div", {}, `${r.personality || "A hunter"}`, h("small", {}, `${fmt(r.applications)} applications · ${r.ghostRate}% ghosted · ${r.offers} offer${r.offers === 1 ? "" : "s"} · ${ago(r.createdAt)}`))))));

  const extra = h("div", { class: "box", style: "background:var(--violet)" },
    h("h3", {}, "Fun facts"),
    h("ul", { class: "feed" },
      h("li", {}, h("span", { class: "e" }, "⏳"), h("div", {}, `Longest wait for a single reply: ${fmt(t.longest_wait)} days`)),
      h("li", {}, h("span", { class: "e" }, "🙅"), h("div", {}, `${fmt(t.rejections)} rejections survived, collectively`)),
      h("li", {}, h("span", { class: "e" }, "🏆"), h("div", {}, `${fmt(t.hunters_with_offer)} of ${fmt(t.hunters)} hunters landed at least one offer`)),
      h("li", {}, h("span", { class: "e" }, "🔥"), h("div", {}, `${fmt(t.roasted)} chose to get roasted, ${fmt(t.hyped)} chose the hype`)),
      h("li", {}, h("span", { class: "e" }, "🫂"), h("div", {}, `${fmt(t.reactions || 0)} reactions sent in the swipe deck`))));

  root.replaceChildren(
    kpis,
    h("div", { class: "report-grid" }, funnel, hist, personas, feed, extra),
    h("div", { style: "text-align:center; margin:40px 0 20px" }, h("a", { class: "btn btn-primary", href: "/#make" }, "Add your year to the report →"))
  );
}

function ago(iso) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

load();
setInterval(load, 60000);
