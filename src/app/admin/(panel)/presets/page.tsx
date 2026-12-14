import type { Metadata } from "next";
import { readAdmin, rowsOf } from "@/lib/admin";
import { api } from "@/lib/cvapi";
import { LoadError, PageHead, Section } from "../../ui";
import { PresetsAdmin } from "./PresetsAdmin";

export const metadata: Metadata = { title: "Voice presets" };

/** Every preset, including turned-off ones, with its voice-shop price. */
export default async function AdminPresets() {
  const admin = await readAdmin();
  const r = await api<{ voices?: unknown; voice_presets?: unknown }>("/api/admin/voice-presets", { token: admin?.token });
  const presets = r.ok ? rowsOf(r.data?.voices ?? r.data?.voice_presets ?? r.data ?? []) : [];
  return (
    <>
      <PageHead eyebrow="Admin" title="Voice presets" sub="Cloned voices sold in the voice shop, each made from a consented recording." />
      {!r.ok && <LoadError error={r.error} />}
      <Section title="Presets">
        <PresetsAdmin presets={presets} />
      </Section>
    </>
  );
}
