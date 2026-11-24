/**
 * Script helpers shared by the studio (client) and the generator (server).
 * Pause markers: [pause] = 0.6 s, [long pause] = 1.2 s.
 */
export const PAUSE_RE = /\[(long\s+)?pause\]/gi;

export type Piece = { kind: "text"; text: string } | { kind: "pause"; seconds: number };

export function hasPauses(text: string) {
  PAUSE_RE.lastIndex = 0;
  return PAUSE_RE.test(text);
}

export function stripPauses(text: string) {
  return text.replace(PAUSE_RE, " ").replace(/[ \t]{2,}/g, " ").trim();
}

/** Splits a script into speakable chunks (≤ maxChunk chars, cut at sentence ends) and pauses. */
export function toPieces(text: string, maxChunk = 2400): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  PAUSE_RE.lastIndex = 0;
  for (const m of text.matchAll(PAUSE_RE)) {
    pushText(out, text.slice(last, m.index), maxChunk);
    out.push({ kind: "pause", seconds: m[1] ? 1.2 : 0.6 });
    last = (m.index ?? 0) + m[0].length;
  }
  pushText(out, text.slice(last), maxChunk);
  return out;
}

function pushText(out: Piece[], raw: string, maxChunk: number) {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!text) return;
  if (text.length <= maxChunk) {
    out.push({ kind: "text", text });
    return;
  }
  const sentences = text.match(/[^.!?…]+[.!?…]+["'”’)]*\s*|[^.!?…]+$/g) ?? [text];
  let buf = "";
  for (const s of sentences) {
    if ((buf + s).length > maxChunk && buf) {
      out.push({ kind: "text", text: buf.trim() });
      buf = "";
    }
    if (s.length > maxChunk) {
      for (let i = 0; i < s.length; i += maxChunk) out.push({ kind: "text", text: s.slice(i, i + maxChunk).trim() });
    } else buf += s;
  }
  if (buf.trim()) out.push({ kind: "text", text: buf.trim() });
}

export const SAMPLE_SCRIPTS: Record<string, string> = {
  English:
    "Welcome to Lagos Tech Week. [pause] Doors open at nine on Friday morning, so come early for the keynote and stay for the networking session.",
  Yorùbá: "Ẹ káàbọ̀ sí ìpàdé wa. [pause] A ó bẹ̀rẹ̀ ní agogo mẹ́sàn-án òwúrọ̀ ọjọ́ Ẹtì. Ẹ jọ̀wọ́, ẹ tètè dé.",
  Hausa: "Barka da zuwa taronmu. [pause] Za mu fara da ƙarfe tara na safiyar Juma'a. Don Allah ku zo da wuri.",
  French:
    "Bienvenue à notre événement. [pause] Les portes ouvrent à neuf heures vendredi matin, alors venez tôt pour la conférence.",
};
