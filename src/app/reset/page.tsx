import type { Metadata } from "next";
import { RequestReset } from "./ResetForms";

export const metadata: Metadata = { title: "Reset password" };

export default function ResetPage() {
  return <RequestReset />;
}
