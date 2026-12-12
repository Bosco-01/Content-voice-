import type { Metadata } from "next";
import { readAdmin, rowsOf } from "@/lib/admin";
import { api } from "@/lib/cvapi";
import { LoadError, PageHead, Section } from "../../ui";
import { PresetsAdmin } from "./PresetsAdmin";

export const metadata: Metadata = { title: "Voice presets" };

/** The backend has no admin list of presets; the voice list endpoint reports them. */
export default async function AdminPresets() {
  const admin = await readAdmin();
  const r = await api<{ voice_presets?: unknown }>("/api/v1/voices/list", { token: admin?.token });
  const presets = r.ok ? rowsOf(r.data?.voice_presets ?? []) : [];
  return (
    <>
      <PageHead eyebrow="Admin" title="Voice presets" sub="Shared cloned voices everyone can use, made from a consented recording." />
      {!r.ok && <LoadError error={r.error} />}
      <Section title="Presets">
        <PresetsAdmin presets={presets} />
      </Section>
    </>
  );
}
