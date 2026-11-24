import type { Metadata } from "next";
import { SetPassword } from "../ResetForms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function SetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SetPassword token={token} />;
}
