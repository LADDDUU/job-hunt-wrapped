export const fmt = (n) => new Intl.NumberFormat("en-US").format(Number(n) || 0);

const KEY = (id) => `jhw-delete-${id}`;
export function saveDeleteToken(id, token) {
  try { localStorage.setItem(KEY(id), token); } catch {}
}
export function getDeleteToken(id) {
  try { return localStorage.getItem(KEY(id)); } catch { return null; }
}
export function clearDeleteToken(id) {
  try { localStorage.removeItem(KEY(id)); } catch {}
}

/** Small DOM helper: h("div", { class: "x" }, "text", child). Text is always set safely. */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2200);
}

/** Animated count-up for big numbers. */
export function countUp(el, to, ms = 1200) {
  const start = performance.now();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || to <= 0) { el.textContent = fmt(to); return; }
  const step = (now) => {
    const p = Math.min((now - start) / ms, 1);
    el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
