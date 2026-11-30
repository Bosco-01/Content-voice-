/**
 * The ContentVoice ribbon, as vector geometry.
 *
 * Traced from the official logo: a thick glossy ribbon that starts at a pointed citron tip,
 * rises into a blade, dips deep (orange), climbs to a tall peak, dips again (magenta) and
 * flicks up into a violet tip. Control points were measured off the original and normalised
 * to a 120 × 46 box.
 *
 * Animation: every control point is nudged by a travelling sine wave. Each phase uses the same
 * commands and point count, so SVG <animate> can morph between phases smoothly (the ribbon
 * "breathes" like a sound wave) without changing the logo's character.
 */
export const LOGO_W = 120;
export const LOGO_H = 46;

// [x, y] pairs. Top edge left → right, then bottom edge right → left (cubic Béziers).
const START: [number, number] = [0, 29];
const TOP: [number, number][][] = [
  [[6, 24], [16, 13], [27, 13]], // citron blade crest
  [[34, 13], [37, 27], [44, 29]], // down into the dip
  [[52, 31], [60, 1], [70, 1]], // tall orange peak
  [[78, 1], [84, 20], [92, 24]], // down into the magenta dip
  [[99, 27], [104, 12], [110, 12]], // violet rise
  [[114, 12], [118, 18], [120, 25]], // violet tip
];
const BOTTOM: [number, number][][] = [
  [[116, 22], [112, 21], [108, 23]],
  [[102, 26], [99, 38], [91, 38]], // under the magenta dip
  [[84, 38], [80, 12], [71, 11]], // under the peak
  [[62, 10], [54, 45], [41, 45]], // under the orange dip
  [[33, 45], [30, 27], [24, 27]], // under the citron blade
  [[14, 27], [6, 30], START],
];

const r = (n: number) => Math.round(n * 100) / 100;

function nudge([x, y]: [number, number], phase: number, amount: number): string {
  // A travelling wave, quiet at the tips so they stay anchored.
  const tipCalm = Math.sin((Math.PI * x) / LOGO_W);
  const dy = amount * tipCalm * Math.sin((x / LOGO_W) * Math.PI * 3 + phase);
  return `${r(x)} ${r(y + dy)}`;
}

/** The ribbon outline. phase/amount animate it; defaults give the logo exactly as drawn. */
export function ribbonPath(phase = 0, amount = 0) {
  const seg = (pts: [number, number][]) => `C${pts.map((p) => nudge(p, phase, amount)).join(", ")}`;
  return `M${nudge(START, phase, amount)} ${TOP.map(seg).join(" ")} ${BOTTOM.map(seg).join(" ")} Z`;
}

/** Looping keyframes for <animate attributeName="d">: one full travelling-wave cycle. */
export function ribbonKeyframes(amount = 2.4, steps = 6) {
  const frames = Array.from({ length: steps }, (_, i) => ribbonPath((i / steps) * Math.PI * 2, amount));
  return [...frames, frames[0]].join(";");
}

export const LOGO_STOPS = [
  { offset: 0, color: "#D4F03C" },
  { offset: 0.2, color: "#CFEA3A" },
  { offset: 0.36, color: "#FFB21F" },
  { offset: 0.5, color: "#FF6D1F" },
  { offset: 0.68, color: "#E2389F" },
  { offset: 0.86, color: "#AD3CF0" },
  { offset: 1, color: "#8E44F5" },
];
