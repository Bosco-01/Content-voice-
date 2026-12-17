import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { promoVoice } from "@/lib/voices";

export const metadata: Metadata = { title: "Log in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const promo = await promoVoice();
  return (
    <Suspense>
      <AuthForm mode="login" promo={promo} />
    </Suspense>
  );
}
