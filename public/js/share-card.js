// Draws a 1080x1920 story image (Instagram / LinkedIn story size) on a canvas.
const W = 1080;
const H = 1920;
const FONT = '"Bricolage Grotesque", system-ui, sans-serif';
const C = { ink: "#14111f", cream: "#fff6e6", lime: "#c8ff3d", pink: "#ff3d81", violet: "#6c3dff", cyan: "#3de3ff", orange: "#ff7a1a", muted: "#b8b0cc" };

export async function drawShareCard(data, urlText) {
  try {
    await Promise.all([document.fonts.load(`800 80px ${FONT}`), document.fonts.load(`600 40px ${FONT}`)]);
  } catch {}

  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  const s = data.stats;
  const st = data.story;

  // Background
  ctx.fillStyle = C.violet;
  ctx.fillRect(0, 0, W, H);
  blob(ctx, 930, 170, 360, C.pink);
  blob(ctx, -40, 1960, 230, C.orange);
  blob(ctx, 1000, 1350, 150, C.lime);

  // Brand
  pill(ctx, 80, 90, "JOB HUNT WRAPPED · 2026", C.lime, C.ink, 30);

  // Name + headline
  ctx.fillStyle = C.cream;
  ctx.font = `700 46px ${FONT}`;
  ctx.fillText(data.displayName ? `${data.displayName}'s year` : "My year", 80, 260);
  ctx.font = `800 92px ${FONT}`;
  let y = wrapText(ctx, st.headline, 80, 360, 920, 96, 4);

  // Stat tiles
  y += 50;
  const tiles = [
    [fmt(s.applications), "applications", C.lime],
    [`${s.ghostRate}%`, "ghosted", C.pink],
    [fmt(s.interviews), "interviews", C.cyan],
    [fmt(s.offers), s.offers === 1 ? "offer" : "offers", C.orange],
  ];
  const tw = 450;
  const th = 230;
  tiles.forEach(([n, label, color], i) => {
    const x = 80 + (i % 2) * (tw + 20);
    const ty = y + Math.floor(i / 2) * (th + 20);
    roundRect(ctx, x, ty, tw, th, 36, color);
    ctx.fillStyle = C.ink;
    ctx.font = `800 ${n.length > 5 ? 100 : 120}px ${FONT}`;
    ctx.fillText(n, x + 34, ty + 140);
    ctx.font = `700 38px ${FONT}`;
    ctx.fillText(label, x + 36, ty + 198);
  });
  y += th * 2 + 20 + 70;

  // Personality
  roundRect(ctx, 80, y, 920, 250, 40, C.ink);
  ctx.font = `110px ${FONT}`;
  ctx.fillText(st.personality.emoji, 120, y + 160);
  ctx.fillStyle = C.muted;
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText("JOB HUNTER PERSONALITY", 270, y + 85);
  ctx.fillStyle = C.lime;
  ctx.font = `800 58px ${FONT}`;
  wrapText(ctx, st.personality.title, 270, y + 155, 690, 62, 2);
  y += 250 + 50;

  // Ghost of the year or takeaway
  ctx.fillStyle = C.cream;
  ctx.font = `600 40px ${FONT}`;
  if (data.extras?.ghostedBy) {
    y = wrapText(ctx, `👻 Ghost of the year: ${data.extras.ghostedBy}`, 80, y + 20, 920, 52, 2) + 30;
  }
  wrapText(ctx, `💡 ${st.takeaway}`, 80, y + 20, 920, 52, 4);

  // Footer
  ctx.fillStyle = C.cream;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText("Get yours →", 80, H - 120);
  ctx.font = `600 36px ${FONT}`;
  ctx.fillStyle = C.lime;
  ctx.fillText(urlText, 80, H - 70);

  return new Promise((resolve, reject) => cv.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"));
}

function fmt(n) {
  return new Intl.NumberFormat("en-US").format(Number(n) || 0);
}

function blob(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

function pill(ctx, x, y, text, bg, fg, size) {
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + size * 1.4;
  roundRect(ctx, x, y, w, size * 2, size, bg);
  ctx.fillStyle = fg;
  ctx.fillText(text, x + size * 0.7, y + size * 1.36);
}

/** Draws wrapped text, returns the y of the last line. */
function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = String(text).split(/\s+/);
  let line = "";
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      lines++;
      if (lines === maxLines) {
        ctx.fillText(`${line}…`, x, y);
        return y;
      }
      ctx.fillText(line, x, y);
      y += lineH;
      line = words[i];
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, y);
  return y;
}
