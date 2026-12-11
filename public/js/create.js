import { fmt, saveDeleteToken } from "./common.js";

const $ = (id) => document.getElementById(id);
const form = $("wrapForm");
const numberFields = ["applications", "heardBack", "rejections", "interviews", "offers", "longestWaitDays", "monthsSearching"];

/* ---------- Live stats on the hero ---------- */
async function loadLive() {
  const strip = $("liveStrip");
  try {
    const res = await fetch("/api/global");
    if (!res.ok) throw new Error();
    const g = await res.json();
    const t = g.totals;
    if (!t.hunters) {
      strip.innerHTML = `<span><span class="live-dot"></span>Be the first hunter to get wrapped this season.</span>`;
      return;
    }
    strip.innerHTML = "";
    const items = [
      [fmt(t.hunters), t.hunters === 1 ? "hunter wrapped" : "hunters wrapped"],
      [fmt(t.applications), "applications counted"],
      [`${g.rates.ghostRate}%`, "got ghosted"],
    ];
    items.forEach(([n, label], i) => {
      const s = document.createElement("span");
      if (i === 0) s.innerHTML = `<span class="live-dot"></span>`;
      const b = document.createElement("b");
      b.textContent = n;
      s.append(b, " " + label);
      strip.append(s);
    });
  } catch {
    strip.textContent = "";
  }
}
loadLive();

/* ---------- Ghost counter ---------- */
function updateGhost() {
  const apps = Number($("applications").value) || 0;
  const heard = Number($("heardBack").value) || 0;
  const ghosted = Math.max(apps - heard, 0);
  $("ghostCount").textContent = fmt(ghosted);
  $("ghostPct").textContent = apps > 0 ? `That's ${Math.round((ghosted / apps) * 100)}% of everything you sent.` : "";
}
["applications", "heardBack"].forEach((id) => $(id).addEventListener("input", updateGhost));

/* ---------- Paste -> AI fills the form ---------- */
$("parseBtn").addEventListener("click", async () => {
  const text = $("pasteText").value.trim();
  const status = $("pasteStatus");
  if (text.length < 10) {
    status.textContent = "Paste a few lines first.";
    return;
  }
  const btn = $("parseBtn");
  btn.disabled = true;
  status.textContent = "Reading your chaos…";
  try {
    const res = await fetch("/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(res.status === 429 ? "Slow down a little, try again in a minute." : data.error || "Couldn't read that.");
    const map = { ...data, ghostedBy: data.ghostedBy, targetRole: data.targetRole };
    let filled = 0;
    for (const key of [...numberFields, "ghostedBy", "targetRole"]) {
      if (map[key] !== null && map[key] !== undefined && map[key] !== "") {
        const el = $(key);
        el.value = map[key];
        el.classList.add("filled");
        setTimeout(() => el.classList.remove("filled"), 2500);
        filled++;
      }
    }
    updateGhost();
    status.textContent = filled
      ? `${data.summary || "Done."} Filled ${filled} field${filled === 1 ? "" : "s"}, please double-check them.`
      : "Couldn't find numbers in there. Try adding counts like '40 applications'.";
  } catch (err) {
    status.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});

/* ---------- Submit ---------- */
const loadingLines = [
  ["👻", "Counting your ghosts…"],
  ["📮", "Re-reading 'we'll keep your CV on file'…"],
  ["🧮", "Calculating your reply rate (brace yourself)…"],
  ["🎤", "Warming up the roast…"],
  ["🏆", "Polishing your awards…"],
];
let loadingTimer;
function showLoading(on, tone) {
  const el = $("loading");
  el.classList.toggle("show", on);
  clearInterval(loadingTimer);
  if (!on) return;
  const lines = tone === "hype" ? loadingLines.map((l, i) => (i === 3 ? ["📣", "Warming up the hype squad…"] : l)) : loadingLines;
  let i = 0;
  const tick = () => {
    $("loadingEmoji").textContent = lines[i % lines.length][0];
    $("loadingText").textContent = lines[i % lines.length][1];
    i++;
  };
  tick();
  loadingTimer = setInterval(tick, 1600);
}

function showError(msg) {
  const el = $("formError");
  el.textContent = msg;
  el.classList.toggle("show", Boolean(msg));
  if (msg) el.scrollIntoView({ behavior: "smooth", block: "center" });
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  showError("");
  const val = (id) => $(id).value.trim();
  const num = (id) => (val(id) === "" ? null : Number(val(id)));
  const tone = form.querySelector('input[name="tone"]:checked').value;

  const payload = {
    tone,
    displayName: val("displayName"),
    targetRole: val("targetRole"),
    applications: num("applications"),
    heardBack: num("heardBack"),
    rejections: num("rejections"),
    interviews: num("interviews"),
    offers: num("offers"),
    longestWaitDays: num("longestWaitDays"),
    monthsSearching: num("monthsSearching"),
    extras: { ghostedBy: val("ghostedBy"), weirdestQuestion: val("weirdestQuestion"), proudestMoment: val("proudestMoment") },
    includeInReport: $("includeInReport").checked,
  };

  for (const [id, label] of [["applications", "Applications sent"], ["heardBack", "Heard back"], ["rejections", "Rejections"], ["interviews", "Interviews"], ["offers", "Offers"]]) {
    if (payload[id] === null) {
      showError(`Please fill in "${label}" (0 is fine).`);
      $(id).focus();
      return;
    }
  }

  const btn = $("submitBtn");
  btn.disabled = true;
  showLoading(true, tone);
  try {
    const res = await fetch("/api/wrap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(res.status === 429 ? "Whoa, that's a lot of Wrappeds. Give it a minute and try again." : data.error || "Something went wrong.");
    saveDeleteToken(data.id, data.deleteToken);
    location.href = `/w/${data.id}`;
  } catch (err) {
    showLoading(false);
    btn.disabled = false;
    showError(err.message);
  }
});
