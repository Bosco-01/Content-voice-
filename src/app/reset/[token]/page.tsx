import { redirect } from "next/navigation";

/** Old emailed reset links: the backend now emails a code instead. */
export default function OldResetLink() {
  redirect("/reset");
}
