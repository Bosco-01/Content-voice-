/**
 * Generates the static logo files from the same geometry the app uses (src/lib/logo.ts).
 *   npx tsx scripts/logo-assets.ts
 * Outputs: src/app/icon.svg (favicon / app icon) and public/brand/*.svg (for anyone who needs the logo).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { LOGO_H, LOGO_STOPS, LOGO_W, ribbonKeyframes, ribbonPath } from "../src/lib/logo";

const root = path.resolve(__dirname, "..");
const out = (rel: string, svg: string) => {
  const file = path.join(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, svg.trim() + "\n");
  console.log("wrote", rel);
};

const stops = LOGO_STOPS.map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join("");
const defs = (animated = false) => `
  <linearGradient id="cv-fill" x1="0" y1="0" x2="${LOGO_W}" y2="0" gradientUnits="userSpaceOnUse">${stops}</linearGradient>
  <linearGradient id="cv-gloss" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity="0.5"/><stop offset="0.42" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1a0b24" stop-opacity="0.32"/>
  </linearGradient>${
    animated
      ? `
  <linearGradient id="cv-shine" x1="-30" y1="0" x2="0" y2="0" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    <animateTransform attributeName="gradientTransform" type="translate" values="-40 0; -40 0; 190 0" keyTimes="0; 0.55; 1" dur="5.5s" repeatCount="indefinite"/>
  </linearGradient>`
      : ""
  }`;

const d = ribbonPath();
const morph = `<animate attributeName="d" values="${ribbonKeyframes(2.2, 6)}" dur="4.8s" repeatCount="indefinite"/>`;
const ribbon = (animated = false) => `
  <path d="${d}" fill="url(#cv-fill)">${animated ? morph : ""}</path>
  <path d="${d}" fill="url(#cv-gloss)">${animated ? morph : ""}</path>${animated ? `\n  <path d="${d}" fill="url(#cv-shine)">${morph}</path>` : ""}`;

// Embed a tiny Outfit subset (only the letters of "ContentVoice"), so the files render the
// real wordmark font even inside <img> tags, where web-font imports are blocked.
async function embeddedFont() {
  const css = await (await fetch("https://fonts.googleapis.com/css2?family=Outfit:wght@600&text=ContentVoice", {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36" },
  })).text();
  const url = css.match(/url\((https:[^)]+)\)/)?.[1];
  if (!url) throw new Error("Could not find the Outfit font URL");
  const b64 = Buffer.from(await (await fetch(url)).arrayBuffer()).toString("base64");
  return `<style>@font-face{font-family:CVOutfit;font-weight:600;src:url(data:font/woff2;base64,${b64}) format("woff2")}.w{font-family:CVOutfit,Outfit,"Segoe UI",Arial,sans-serif;font-weight:600;letter-spacing:-0.6px}</style>`;
}
let font = "";

async function main() {
font = await embeddedFont();

// 1) App icon / favicon: ribbon on an aubergine rounded square.
out(
  "src/app/icon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<defs>${defs()}</defs>
<rect width="64" height="64" rx="15" fill="#25182F"/>
<g transform="translate(5 19.5) scale(${(54 / LOGO_W).toFixed(4)})">${ribbon()}</g>
</svg>`,
);

// 2) Mark only (transparent).
out(
  "public/brand/contentvoice-mark.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${LOGO_W + 4} ${LOGO_H + 4}" width="480" height="${Math.round((480 * (LOGO_H + 4)) / (LOGO_W + 4))}">
<defs>${defs()}</defs>${ribbon()}
</svg>`,
);

// 3) Animated mark (SMIL — plays in browsers, <img> tags included).
out(
  "public/brand/contentvoice-mark-animated.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${LOGO_W + 4} ${LOGO_H + 4}" width="480" height="${Math.round((480 * (LOGO_H + 4)) / (LOGO_W + 4))}">
<defs>${defs(true)}</defs>${ribbon(true)}
</svg>`,
);

// 4) Stacked lockups (as in the official logo) for dark and light backgrounds.
const lockup = (content: string, voice: string, bg?: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" width="800" height="480">
${font}
<defs>${defs()}</defs>
${bg ? `<rect width="200" height="120" fill="${bg}"/>` : ""}
<g transform="translate(40 14) scale(1)">${ribbon()}</g>
<text class="w" x="100" y="96" text-anchor="middle" font-size="27" fill="${content}">Content<tspan fill="${voice}">Voice</tspan></text>
</svg>`;
out("public/brand/contentvoice-logo-dark.svg", lockup("#F5F0E8", "#D4F03C"));
out("public/brand/contentvoice-logo-light.svg", lockup("#25182F", "#5F7F00"));
out("public/brand/contentvoice-logo-on-aubergine.svg", lockup("#FFFFFF", "#D4F03C", "#25182F"));

// 5) Horizontal lockup (nav bars, email headers).
out(
  "public/brand/contentvoice-logo-horizontal-dark.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 56" width="660" height="112">
${font}
<defs>${defs()}</defs>
<g transform="translate(2 5)">${ribbon()}</g>
<text class="w" x="132" y="39" font-size="32" fill="#F5F0E8">Content<tspan fill="#D4F03C">Voice</tspan></text>
</svg>`,
);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
