import { h, fmt } from "./common.js";

/**
 * Dating-profile style card for a hunter.
 * opts: { personality, profile, stats: { matches, ghosted, firstDates, official, longestWaitDays }, name, tag, reactions }
 */
export function profileCard(opts) {
  const s = opts.stats;
  const p = opts.personality || {};
  const chip = (emoji, n, label) => h("span", { class: "chip" }, `${emoji} `, h("b", {}, fmt(n)), ` ${label}`);
  const chips = [
    chip("💌", s.matches, s.matches === 1 ? "match" : "matches"),
    chip("👻", s.ghosted, "ghosted"),
    chip("☕", s.firstDates, s.firstDates === 1 ? "first date" : "first dates"),
    chip("💍", s.official, s.official === 1 ? "made it official" : "made it official"),
  ];
  if (s.longestWaitDays) chips.push(chip("⏳", s.longestWaitDays, "days on read"));

  const rx = opts.reactions;
  return h("article", { class: "pcard" },
    h("div", { class: "pcard-photo", "aria-hidden": "true" }, p.emoji || "🎁", opts.tag ? h("span", { class: "tag" }, opts.tag) : null),
    h("div", { class: "pcard-body" },
      h("div", { class: "pcard-name" }, opts.name || p.title || "A hunter", h("small", {}, opts.name ? p.title : "Job hunter, 2026 season")),
      h("div", { class: "chips" }, chips),
      (opts.profile || []).map((item) => h("div", { class: "prompt" }, h("div", { class: "q" }, item.prompt), h("div", { class: "a" }, item.answer))),
      rx ? h("div", { class: "rx", "data-rx": "" }, `👻 ${fmt(rx.ghosted)}`, `🫂 ${fmt(rx.felt)}`, `🔥 ${fmt(rx.iconic)}`) : null
    )
  );
}

export function statsFromWrap(stats) {
  return { matches: stats.applications, ghosted: stats.ghosted, firstDates: stats.interviews, official: stats.offers, longestWaitDays: stats.longestWaitDays };
}
