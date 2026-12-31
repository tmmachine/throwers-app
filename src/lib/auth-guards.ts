import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  getAuthConfig,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type SessionPayload,
} from "./auth";

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const result = getAuthConfig();
  if (result.status !== "ok") return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token, result.config);
}

export async function requirePageSession(): Promise<SessionPayload> {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireActionSession(): Promise<SessionPayload | null> {
  return getCurrentSession();
}
