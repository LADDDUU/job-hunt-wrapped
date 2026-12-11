import { h, fmt, countUp, toast, getDeleteToken, clearDeleteToken } from "./common.js";
import { drawShareCard } from "./share-card.js";
import { profileCard, statsFromWrap } from "./profile-card.js";

const stage = document.getElementById("stage");
const id = location.pathname.split("/").filter(Boolean).pop();

let data;
let slides = [];
let current = -1;
let timer = null;
let paused = false;
let slideStart = 0;
let elapsedBeforePause = 0;

init();

async function init() {
  try {
    const res = await fetch(`/api/wrap/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Not found");
    data = await res.json();
  } catch (err) {
    stage.className = "stage bg-ink";
    stage.replaceChildren(
      h("div", { class: "state-msg" },
        h("div", { style: "font-size:72px" }, "👻"),
        h("h1", {}, "This Wrapped ghosted you."),
        h("p", {}, err.message),
        h("a", { class: "btn btn-primary", href: "/" }, "Make your own →"))
    );
    return;
  }
  if (getDeleteToken(data.id) && data.publicId) { try { localStorage.setItem("jhw-my-public", data.publicId); } catch {} }
  const who = data.displayName ? `${data.displayName}'s` : "A";
  document.title = `${who} Job Hunt Wrapped 2026`;
  build();
  go(0);
}

/* ------------------------------------------------------------------ */
/* Slides                                                              */
/* ------------------------------------------------------------------ */

function build() {
  const s = data.stats;
  const st = data.story;
  const c = data.compare;
  const roast = data.tone === "roast";
  const name = data.displayName || (roast ? "Champ" : "Legend");

  const defs = [];

  // 1. Intro
  defs.push({
    bg: "bg-violet",
    ms: 5000,
    el: slide(
      h("div", { class: "kicker anim-up d1" }, "Job Hunt Wrapped · 2026"),
      h("h2", { class: "anim-up d2", style: "font-size:clamp(46px,14cqw,76px)" }, `${name}, it's time.`),
      h("p", { class: "line anim-up d3" }, st.intro),
      data.targetRole ? h("div", { class: "pill anim-up d4", style: "background:#ffffff26" }, `🎯 ${data.targetRole}`) : null,
      h("div", { class: "tap-hint" }, "Tap to continue →")
    ),
  });

  // 2. Applications
  const appsNum = h("div", { class: "mega anim-up d2" }, "0");
  defs.push({
    bg: "bg-lime",
    light: true,
    ms: 6500,
    onEnter: () => countUp(appsNum, s.applications),
    el: slide(
      h("div", { class: "kicker anim-up d1" }, "This year you sent"),
      appsNum,
      h("div", { class: "mega-label anim-up d3" }, s.applications === 1 ? "application" : "applications"),
      h("p", { class: "line anim-up d4" }, st.applications_line),
      c ? h("div", { class: "pill anim-up d5" }, `More than ${c.moreAppsThanPct}% of hunters`) : null
    ),
  });

  // 3. Funnel
  const max = Math.max(s.applications, 1);
  const rows = [
    ["Applications", s.applications, "var(--lime)"],
    ["Heard back", s.heardBack, "var(--cyan)"],
    ["Interviews", s.interviews, "var(--pink)"],
    ["Offers", s.offers, "var(--orange)"],
  ];
  const bars = rows.map(([label, n, color]) => {
    const fill = h("i", { style: `background:${color}` });
    fill.dataset.w = `${Math.max((Math.min(n, max) / max) * 100, n > 0 ? 3 : 0)}%`;
    return { label, n, fill };
  });
  defs.push({
    bg: "bg-ink",
    ms: 7000,
    onEnter: () => requestAnimationFrame(() => bars.forEach((b, i) => setTimeout(() => (b.fill.style.width = b.fill.dataset.w), 300 + i * 250))),
    onLeave: () => bars.forEach((b) => (b.fill.style.width = "0")),
    el: slide(
      h("div", { class: "kicker anim-up d1" }, "The funnel"),
      h("h2", { class: "anim-up d1" }, "How it went down"),
      h("div", { class: "funnel" }, bars.map((b) => h("div", { class: "funnel-row" }, h("span", {}, b.label), h("b", {}, fmt(b.n)), h("div", { class: "bar" }, b.fill)))),
      h("p", { class: "line anim-up d5" }, st.funnel_line)
    ),
  });

  // 4. Ghosted
  const ghostNum = h("div", { class: "mega anim-up d2" }, "0");
  const field = h("div", { class: "ghost-field", "aria-hidden": "true" },
    Array.from({ length: Math.min(Math.max(s.ghosted, 3), 28) }, (_, i) =>
      h("span", { style: `left:${(i * 37) % 92}%; top:${10 + ((i * 53) % 78)}%; animation-delay:${(i % 7) * 0.6}s` }, "👻"))
  );
  defs.push({
    bg: "bg-pink",
    light: true,
    ms: 7000,
    onEnter: () => countUp(ghostNum, s.ghosted),
    el: slide(
      field,
      h("div", { class: "kicker anim-up d1" }, "Companies that ghosted you"),
      ghostNum,
      h("div", { class: "mega-label anim-up d3" }, `${s.ghostRate}% of everything you sent`),
      h("p", { class: "line anim-up d4" }, st.ghost_line),
      c ? h("div", { class: "pill anim-up d5" }, `Average hunter: ${c.avgGhostRate}% ghosted`) : null
    ),
  });

  // 5. Waiting + weird question
  const waitBig = s.longestWaitDays ? fmt(s.longestWaitDays) : s.monthsSearching ? fmt(s.monthsSearching) : "∞";
  const waitLabel = s.longestWaitDays ? "days for one single reply" : s.monthsSearching ? `month${s.monthsSearching === 1 ? "" : "s"} of searching` : "patience, apparently";
  defs.push({
    bg: "bg-orange",
    light: true,
    ms: 7000,
    el: slide(
      h("div", { class: "kicker anim-up d1" }, s.longestWaitDays ? "Your longest wait" : "Time in the trenches"),
      h("div", { class: "mega anim-up d2" }, waitBig),
      h("div", { class: "mega-label anim-up d3" }, waitLabel),
      h("p", { class: "line anim-up d4" }, st.wait_line),
      data.extras?.weirdestQuestion ? h("div", { class: "quote anim-up d5" }, h("small", {}, "Weirdest question you got"), `"${data.extras.weirdestQuestion}"`) : null
    ),
  });

  // 6. Awards
  defs.push({
    bg: "bg-cyan",
    light: true,
    ms: 9500,
    el: slide(
      h("div", { class: "kicker anim-up d1" }, "The 2026 awards go to…"),
      h("div", { class: "awards" },
        st.awards.map((a, i) => h("div", { class: `award anim-up d${i + 2}` }, h("div", { class: "t" }, `🏆 ${a.title}`), h("div", { class: "w" }, a.winner), h("div", { class: "r" }, a.reason))))
    ),
  });

  // 7. Personality
  defs.push({
    bg: "bg-ink",
    ms: 7000,
    el: slide(
      h("div", { class: "kicker anim-up d1" }, "Your job hunter personality"),
      h("div", { class: "persona-emoji anim-up d2" }, st.personality.emoji),
      h("h2", { class: "anim-up d3", style: "color:var(--lime)" }, st.personality.title),
      h("p", { class: "line anim-up d4" }, st.personality.description)
    ),
  });

  // 7b. Dating profile
  if (st.profile?.length) {
    defs.push({
      bg: "bg-pink",
      light: true,
      ms: 13000,
      el: h("section", { class: "slide profile-slide" },
        h("div", { class: "kicker anim-up d1" }, "If your job hunt had a dating profile"),
        h("div", { class: "anim-up d2" }, profileCard({
          personality: st.personality,
          profile: st.profile,
          stats: statsFromWrap(s),
          name: data.displayName ? `${data.displayName}, open to work` : null,
          tag: "Swipe right?",
        }))),
    });
  }

  // 8. Verdict
  defs.push({
    bg: roast ? "bg-pink" : "bg-lime",
    light: true,
    ms: 12000,
    el: slide(
      h("div", { class: "kicker anim-up d1" }, roast ? "🔥 The roast" : "📣 The pep talk"),
      h("p", { class: "verdict anim-up d2" }, st.verdict),
      h("div", { class: "quote anim-up d4" }, h("small", {}, "For 2027"), st.takeaway)
    ),
  });

  // 9. Summary + share
  defs.push({ bg: "bg-violet", ms: 0, el: summarySlide() });

  slides = defs;
  const progress = h("div", { class: "progress" }, defs.map(() => h("span", {}, h("i"))));
  const actions = h("div", { class: "top-actions" },
    h("button", { class: "icon-btn", "aria-label": "Pause or play", id: "pauseBtn", onclick: (e) => { e.stopPropagation(); togglePause(); } }, "❚❚"),
    h("button", { class: "icon-btn", "aria-label": "Skip to summary", onclick: (e) => { e.stopPropagation(); go(slides.length - 1); } }, "⏭"));
  stage.replaceChildren(progress, actions, ...defs.map((d) => d.el));

  // Navigation: tap left third = back, elsewhere = forward. Hold to pause.
  let holdTimer = null;
  let held = false;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, a, .summary, .pcard")) return;
    held = false;
    holdTimer = setTimeout(() => { held = true; setPaused(true); }, 260);
  });
  stage.addEventListener("pointerup", (e) => {
    clearTimeout(holdTimer);
    if (e.target.closest("button, a, .summary, .pcard")) return;
    if (held) { setPaused(false); return; }
    const rect = stage.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width / 3) go(current - 1); else go(current + 1);
  });
  stage.addEventListener("pointercancel", () => { clearTimeout(holdTimer); if (held) setPaused(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") go(current + 1);
    if (e.key === "ArrowLeft") go(current - 1);
    if (e.key === " ") { e.preventDefault(); togglePause(); }
  });
}

function slide(...children) {
  return h("section", { class: "slide" }, ...children);
}

function summarySlide() {
  const s = data.stats;
  const st = data.story;
  const shareUrl = `${location.origin}/w/${data.id}`;
  const canDelete = Boolean(getDeleteToken(data.id));

  const card = h("div", { class: "card", id: "summaryCard" },
    h("div", { class: "brand" }, "Job Hunt Wrapped · 2026"),
    h("div", { class: "headline" }, st.headline),
    h("div", { class: "stats" },
      stat(fmt(s.applications), "applications"),
      stat(`${s.ghostRate}%`, "ghosted"),
      stat(fmt(s.interviews), "interviews"),
      stat(fmt(s.offers), s.offers === 1 ? "offer" : "offers")),
    h("div", { class: "persona" }, `${st.personality.emoji} ${st.personality.title}`),
    data.extras?.ghostedBy ? h("div", { class: "tip" }, `👻 Ghost of the year: ${data.extras.ghostedBy}`) : null,
    h("div", { class: "tip" }, `💡 ${st.takeaway}`));

  const shareBtn = navigator.share
    ? h("button", { class: "btn btn-primary", onclick: async () => {
        try { await navigator.share({ title: "My Job Hunt Wrapped 2026", text: st.headline, url: shareUrl }); } catch {}
      } }, "📤 Share")
    : null;

  const rx = data.reactions || { ghosted: 0, felt: 0, iconic: 0 };
  const rxTotal = rx.ghosted + rx.felt + rx.iconic;
  const feltLine = data.inDeck
    ? h("div", { class: "felt-line" }, rxTotal
        ? `💘 ${fmt(rxTotal)} ${rxTotal === 1 ? "person" : "people"} reacted to your profile: 👻 ${fmt(rx.ghosted)} · 🫂 ${fmt(rx.felt)} · 🔥 ${fmt(rx.iconic)}`
        : "💘 Your anonymous profile is now in the swipe deck. Check back to see who felt your pain.")
    : null;

  const letterTarget = data.extras?.ghostedBy || "the job market";
  const letterBtn = data.letter
    ? h("button", { class: "btn btn-dark full", onclick: () => showLetter(data.letter) }, `💌 Read ${data.displayName ? data.displayName + "'s" : "the"} breakup letter`)
    : canDelete
      ? h("button", { class: "btn btn-dark full", onclick: writeLetter }, `💌 Write a breakup letter to ${letterTarget}`)
      : null;

  return h("section", { class: "slide summary" },
    h("div", { class: "kicker" }, "That's a wrap"),
    card,
    feltLine,
    h("div", { class: "share-btns" },
      h("button", { class: "btn btn-primary", onclick: downloadCard, id: "dlBtn" }, "⬇️ Story image"),
      shareBtn || h("button", { class: "btn btn-primary", onclick: () => copy(shareUrl) }, "🔗 Copy link"),
      shareBtn ? h("button", { class: "btn btn-ghost", onclick: () => copy(shareUrl) }, "🔗 Copy link") : null,
      h("button", { class: "btn btn-ghost", onclick: () => go(0) }, "↺ Replay"),
      letterBtn,
      h("a", { class: "btn btn-dark full", href: "/swipe" }, "💘 Swipe other hunters"),
      h("a", { class: "btn btn-ghost full", href: "/ghost-report" }, "👻 See the Global Ghost Report"),
      h("a", { class: "btn btn-ghost full", href: "/#make" }, "Make your own →")),
    h("div", { class: "small-links" },
      h("span", {}, `👀 ${fmt(data.views)} view${data.views === 1 ? "" : "s"}${data.aiGenerated ? "" : " · classic mode"}`),
      canDelete ? h("button", { onclick: removeWrap }, "Delete my Wrapped") : null));
}

function stat(n, label) {
  return h("div", { class: "stat" }, h("b", {}, n), h("span", {}, label));
}

/* ------------------------------------------------------------------ */
/* Player                                                              */
/* ------------------------------------------------------------------ */

function go(i) {
  if (i < 0) i = 0;
  if (i >= slides.length) i = slides.length - 1;
  if (i === current) { if (i === slides.length - 1) return; }
  const prev = slides[current];
  if (prev) { prev.el.classList.remove("active"); prev.onLeave?.(); }
  current = i;
  const sl = slides[i];
  stage.className = `stage ${sl.bg}${sl.light ? " light" : ""}${i === slides.length - 1 ? " at-end" : ""}`;
  // Restart CSS entrance animations.
  sl.el.classList.remove("active");
  void sl.el.offsetWidth;
  sl.el.classList.add("active");
  sl.onEnter?.();

  const bars = stage.querySelectorAll(".progress span i");
  bars.forEach((b, j) => { b.style.transition = "none"; b.style.width = j < i ? "100%" : "0"; });
  elapsedBeforePause = 0;
  paused = false;
  updatePauseIcon();
  schedule();
}

function schedule() {
  clearTimeout(timer);
  const sl = slides[current];
  const bar = stage.querySelectorAll(".progress span i")[current];
  if (!sl.ms) { if (bar) bar.style.width = "100%"; return; }
  const remaining = sl.ms - elapsedBeforePause;
  slideStart = performance.now();
  requestAnimationFrame(() => {
    if (!bar) return;
    bar.style.transition = "none";
    bar.style.width = `${(elapsedBeforePause / sl.ms) * 100}%`;
    void bar.offsetWidth;
    bar.style.transition = `width ${remaining}ms linear`;
    bar.style.width = "100%";
  });
  timer = setTimeout(() => go(current + 1), remaining);
}

function setPaused(p) {
  const sl = slides[current];
  if (!sl?.ms || p === paused) return;
  paused = p;
  const bar = stage.querySelectorAll(".progress span i")[current];
  if (p) {
    clearTimeout(timer);
    elapsedBeforePause += performance.now() - slideStart;
    if (bar) { bar.style.transition = "none"; bar.style.width = `${Math.min(elapsedBeforePause / sl.ms, 1) * 100}%`; }
  } else {
    schedule();
  }
  updatePauseIcon();
}
function togglePause() { setPaused(!paused); }
function updatePauseIcon() {
  const b = document.getElementById("pauseBtn");
  if (b) b.textContent = paused ? "▶" : "❚❚";
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast("Link copied ✨"); }
  catch { prompt("Copy your link:", text); }
}

async function downloadCard() {
  const btn = document.getElementById("dlBtn");
  btn.disabled = true;
  try {
    const blob = await drawShareCard(data, `${location.host}/w/${data.id}`);
    const file = new File([blob], `job-hunt-wrapped-${data.id}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ files: [file], title: "My Job Hunt Wrapped 2026" }).catch(() => {});
    } else {
      const a = h("a", { href: URL.createObjectURL(blob), download: file.name });
      document.body.append(a);
      a.click();
      a.remove();
      toast("Story image saved 📸");
    }
  } catch (err) {
    console.error(err);
    toast("Couldn't make the image, try a screenshot");
  } finally {
    btn.disabled = false;
  }
}

async function removeWrap() {
  if (!confirm("Delete this Wrapped for good? The link will stop working.")) return;
  const res = await fetch(`/api/wrap/${data.id}`, {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ deleteToken: getDeleteToken(data.id) }),
  });
  if (res.ok) {
    clearDeleteToken(data.id);
    location.href = "/";
  } else {
    toast((await res.json().catch(() => ({}))).error || "Couldn't delete it");
  }
}

/* ------------------------------------------------------------------ */
/* Breakup letter                                                      */
/* ------------------------------------------------------------------ */

function modal() {
  let m = document.getElementById("letterModal");
  if (!m) {
    m = h("div", { class: "modal", id: "letterModal", role: "dialog", "aria-modal": "true", "aria-label": "Breakup letter", onclick: (e) => { if (e.target === m) closeLetter(); } });
    document.body.append(m);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLetter(); });
  }
  return m;
}
function closeLetter() {
  document.getElementById("letterModal")?.classList.remove("show");
}

async function writeLetter() {
  const m = modal();
  setPaused(true);
  m.replaceChildren(h("div", { class: "letter writing" }, h("div", {}, h("div", { class: "big" }, "💌"), h("p", {}, "Writing your breakup letter…"), h("p", { style: "color:#6b6380; font-size:14px" }, "Choosing the pettiest words."))));
  m.classList.add("show");
  try {
    const res = await fetch(`/api/wrap/${data.id}/letter`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ deleteToken: getDeleteToken(data.id) }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || "Couldn't write the letter.");
    data.letter = j.letter;
    data.rewritesLeft = j.rewritesLeft;
    showLetter(j.letter);
    // Swap the summary button to "read" now that a letter exists.
    const idx = slides.length - 1;
    const fresh = summarySlide();
    slides[idx].el.replaceWith(fresh);
    slides[idx].el = fresh;
    fresh.classList.add("active");
  } catch (err) {
    m.replaceChildren(h("div", { class: "letter" }, h("button", { class: "close", onclick: closeLetter, "aria-label": "Close" }, "✕"), h("h3", {}, "The letter got lost in the mail"), h("p", {}, err.message)));
  }
}

function showLetter(letter) {
  const m = modal();
  setPaused(true);
  const isOwner = Boolean(getDeleteToken(data.id));
  const paragraphs = String(letter.body || "").split(/\n\s*\n|\n/).filter(Boolean).map((t) => h("p", {}, t));
  const shareText = `${letter.greeting}\n\n${letter.body}\n\n${letter.signoff}\n\nP.S. ${letter.ps}\n\nWrite yours: ${location.origin}`;
  m.replaceChildren(h("div", { class: "letter" },
    h("button", { class: "close", onclick: closeLetter, "aria-label": "Close" }, "✕"),
    h("div", { class: "stamp", "aria-hidden": "true" }, "💔"),
    h("div", { class: "to", style: "margin-top:14px" }, `A breakup letter to ${letter.to}`),
    h("h3", {}, letter.greeting),
    paragraphs,
    h("div", { class: "sign" }, letter.signoff),
    letter.ps ? h("div", { class: "ps" }, `P.S. ${letter.ps}`) : null,
    h("div", { class: "actions" },
      h("button", { class: "btn btn-primary", onclick: () => copy(shareText) }, "📋 Copy letter"),
      isOwner && (data.rewritesLeft ?? 1) > 0
        ? h("button", { class: "btn btn-ghost", style: "color:#1d1a28; border-color:#d9cfe9", onclick: writeLetter }, "↻ Rewrite")
        : h("button", { class: "btn btn-ghost", style: "color:#1d1a28; border-color:#d9cfe9", onclick: closeLetter }, "Close"))));
  m.classList.add("show");
}
