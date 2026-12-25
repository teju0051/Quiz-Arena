import crypto from "crypto";
import { cookies } from "next/headers";

export const HOST_COOKIE = "zt_host_session";
export const TEAM_COOKIE = "zt_team_session";

const SECRET = process.env.SESSION_SECRET || "fallback-dev-secret-change-me";

export function hashToken(raw: string): string {
  return crypto.createHmac("sha256", SECRET).update(raw).digest("hex");
}

export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function generateJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export async function getHostToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(HOST_COOKIE)?.value ?? null;
}

export async function getTeamToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(TEAM_COOKIE)?.value ?? null;
}
