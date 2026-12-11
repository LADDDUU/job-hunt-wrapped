import { h, fmt, toast } from "./common.js";
import { profileCard } from "./profile-card.js";

const deckEl = document.getElementById("deck");
const bar = document.getElementById("reactBar");
const countEl = document.getElementById("deckCount");
const SEEN_KEY = "jhw-seen";
const BURST = { ghosted: "👻", felt: "🫂", iconic: "🔥", skip: "💨" };

let cards = [];
let busy = false;

function seen() {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]")); } catch { return new Set(); }
}
function markSeen(id) {
  try {
    const s = seen();
    s.add(id);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...s].slice(-500)));
  } catch {}
}

async function load() {
  let mine = "";
  try { mine = localStorage.getItem("jhw-my-public") || ""; } catch {}
  try {
    const res = await fetch(`/api/deck?exclude=${encodeURIComponent(mine)}`);
    if (!res.ok) throw new Error();
    const all = (await res.json()).cards;
    const s = seen();
    cards = all.filter((c) => !s.has(c.publicId));
    // If you've seen everyone, let you browse again rather than showing nothing.
    if (!cards.length && all.length) cards = all;
  } catch {
    cards = [];
  }
  render();
}

function render() {
  if (!cards.length) {
    bar.hidden = true;
    countEl.textContent = "";
    deckEl.replaceChildren(h("div", { class: "deck-empty" },
      h("div", { class: "e" }, "💔"),
      h("h2", {}, "That's everyone for now"),
      h("p", { style: "color:var(--muted)" }, "New hunters join all the time. Come back tomorrow, or add your own profile to the deck."),
      h("div", { style: "display:grid; gap:10px; margin-top:20px" },
        h("a", { class: "btn btn-primary", href: "/#make", style: "justify-content:center" }, "Make my Wrapped →"),
        h("a", { class: "btn btn-ghost", href: "/ghost-report", style: "justify-content:center" }, "👻 Global Ghost Report"))));
    return;
  }
  bar.hidden = false;
  const [top, next] = cards;
  const els = [];
  if (next) { const n = cardEl(next); n.classList.add("behind"); els.push(n); }
  const t = cardEl(top);
  els.push(t);
  deckEl.replaceChildren(...els);
  attachDrag(t);
  countEl.textContent = `${cards.length} ${cards.length === 1 ? "hunter" : "hunters"} left in the deck`;
}

function cardEl(c) {
  const el = profileCard({ personality: c.personality, profile: c.profile, stats: c.stats, tag: `${c.stats.ghostRate}% ghosted`, reactions: c.reactions });
  el.prepend(h("div", { class: "stamp-label felt" }, "Felt that"), h("div", { class: "stamp-label skip" }, "Skip"));
  el.dataset.id = c.publicId;
  return el;
}

function attachDrag(el) {
  let startX = 0, startY = 0, dx = 0, dragging = false, pointerId = null;
  el.addEventListener("pointerdown", (e) => {
    if (busy) return;
    startX = e.clientX; startY = e.clientY; dx = 0; dragging = false; pointerId = e.pointerId;
  });
  el.addEventListener("pointermove", (e) => {
    if (pointerId !== e.pointerId) return;
    const mx = e.clientX - startX;
    const my = e.clientY - startY;
    if (!dragging && Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) { dragging = true; el.setPointerCapture(pointerId); el.classList.add("dragging"); }
    if (!dragging) return;
    dx = mx;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    el.querySelector(".stamp-label.felt").style.opacity = Math.max(0, Math.min(dx / 90, 1));
    el.querySelector(".stamp-label.skip").style.opacity = Math.max(0, Math.min(-dx / 90, 1));
  });
  const end = (e) => {
    if (pointerId !== e.pointerId) return;
    pointerId = null;
    if (!dragging) return;
    el.classList.remove("dragging");
    if (dx > 110) act("felt");
    else if (dx < -110) act("skip");
    else {
      el.style.transform = "";
      el.querySelectorAll(".stamp-label").forEach((s) => (s.style.opacity = 0));
    }
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

async function act(kind) {
  if (busy || !cards.length) return;
  busy = true;
  const card = cards[0];
  const el = deckEl.querySelector(`.pcard[data-id="${card.publicId}"]:not(.behind)`);
  burst(BURST[kind]);
  if (el) {
    const dir = kind === "skip" ? -1 : 1;
    el.style.transform = `translateX(${dir * 520}px) rotate(${dir * 24}deg)`;
    el.style.opacity = "0";
  }
  markSeen(card.publicId);
  if (kind !== "skip") {
    fetch("/api/react", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ publicId: card.publicId, kind }) })
      .then((r) => (r.ok ? null : r.status === 429 ? toast("Easy, slow down a little") : null))
      .catch(() => {});
  }
  await new Promise((r) => setTimeout(r, 320));
  cards.shift();
  busy = false;
  render();
}

function burst(emoji) {
  const rect = deckEl.getBoundingClientRect();
  const b = h("div", { class: "burst", style: `left:${rect.left + rect.width / 2}px; top:${rect.top + rect.height / 2}px` }, emoji);
  document.body.append(b);
  setTimeout(() => b.remove(), 950);
}

bar.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-kind]");
  if (btn) act(btn.dataset.kind);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") act("felt");
  if (e.key === "ArrowLeft") act("skip");
});

load();
