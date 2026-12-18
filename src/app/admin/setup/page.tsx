import type { Metadata } from "next";
import { SetupAdmin } from "./SetupAdmin";

export const metadata: Metadata = { title: "Admin setup", robots: { index: false } };

export default function AdminSetupPage() {
  return <SetupAdmin />;
}
