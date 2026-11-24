import type { Pcm } from "../audio";
import type { StyleId } from "../plans";

export type SynthOptions = {
  speed: number; // 0.75 – 1.25
  style: StyleId;
  gender: string;
  language: string;
  /** Stable per voice, so the demo engine always sounds the same for a voice. */
  seed: number;
};

export interface Engine {
  id: "azure" | "elevenlabs" | "mock";
  /** Keys present (voice id is checked separately). */
  configured(): boolean;
  synth(engineVoice: string, text: string, opts: SynthOptions): Promise<Pcm>;
}
