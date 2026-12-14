"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";

/** Calls the backend admin API through /api/admin-api, with a toast on failure. */
export function useAdminCall() {
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const call = async (method: string, path: string, body?: unknown, okText?: string) => {
    setBusy(true);
    try {
      const isForm = body instanceof FormData;
      const res = await fetch(`/api/admin-api${path}`, {
        method,
        headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error ?? "That didn't work. Try again.", "error");
        if (data.relogin) router.push("/admin/login");
        return null;
      }
      if (okText) toast(okText, "ok");
      router.refresh();
      return data ?? {};
    } catch {
      toast("You seem to be offline. Check your connection.", "error");
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { call, busy };
}
