import "server-only";
import { api, type LoginResult } from "./cvapi";
import { createSession, upsertLocalUser } from "./session";

export type SignInFailure = { status: number; error: string; verifyRequired?: boolean };

/** Signs in against the backend and starts our session. Returns a failure, or null on success. */
export async function signIn(email: string, password: string): Promise<SignInFailure | null> {
  const r = await api<LoginResult>("/api/v1/auth/login", { json: { email, password } });
  if (!r.ok || !r.data) {
    if (!r.ok && r.status === 403 && /verif/i.test(r.error)) {
      return { status: 403, error: "Verify your email to log in. Enter the 6-digit code we emailed you.", verifyRequired: true };
    }
    if (!r.ok && (r.status === 401 || r.status === 400 || r.status === 404)) {
      return { status: 401, error: "That email and password don't match. Try again or reset your password." };
    }
    return { status: r.ok ? 502 : r.status, error: r.ok ? "The voice service sent an unexpected reply. Please try again." : r.error };
  }
  const local = await upsertLocalUser(r.data.user);
  await createSession(local.id, r.data.access_token, r.data.expires_in || 3600, r.data.refresh_token);
  return null;
}
