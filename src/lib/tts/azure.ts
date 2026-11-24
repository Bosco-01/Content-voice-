import "server-only";
import { parseWav } from "../audio";
import type { Engine } from "./types";

/**
 * Azure Speech REST (text to speech). Voices are short names such as "en-NG-EzinneNeural".
 * Speed and style go through SSML prosody, which works on every Azure neural voice.
 * Not exercised against a live key yet — first run with real keys should be checked by ear.
 */
const STYLE: Record<string, { rate: number; pitch: number }> = {
  natural: { rate: 0, pitch: 0 },
  calm: { rate: -8, pitch: -3 },
  energetic: { rate: 8, pitch: 5 },
  formal: { rate: -3, pitch: -1 },
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export const azure: Engine = {
  id: "azure",
  configured: () => !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION),
  async synth(voice, text, opts) {
    const lang = voice.split("-").slice(0, 2).join("-") || "en-US";
    const st = STYLE[opts.style] ?? STYLE.natural;
    const rate = Math.round((opts.speed - 1) * 100) + st.rate;
    const ssml =
      `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}">` +
      `<voice name="${esc(voice)}"><prosody rate="${rate >= 0 ? "+" : ""}${rate}%" pitch="${st.pitch >= 0 ? "+" : ""}${st.pitch}%">` +
      `${esc(text)}</prosody></voice></speak>`;
    const res = await fetch(
      `https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY!,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm",
          "User-Agent": "contentvoice",
        },
        body: ssml,
        signal: AbortSignal.timeout(60_000),
      },
    );
    if (!res.ok) throw new Error(`Azure TTS ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    return parseWav(new Uint8Array(await res.arrayBuffer()));
  },
};
