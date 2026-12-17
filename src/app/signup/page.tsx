import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { promoVoice } from "@/lib/voices";

export const metadata: Metadata = { title: "Create your account" };
export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const promo = await promoVoice();
  return (
    <Suspense>
      <AuthForm mode="signup" promo={promo} />
    </Suspense>
  );
}
