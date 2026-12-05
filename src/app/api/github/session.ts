import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { GitHubSettings } from "@/server/integrations/github";

type Cookie<Payload extends z.ZodType> = {
  name: string;
  maxAge: number;
  schema: Payload;
};

const pendingOAuthValue = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const cookieEnvelope = z.object({ payload: z.unknown(), expires: z.number() });

export const gitHubPendingOAuth = {
  name: "skilltrack_github_oauth",
  maxAge: 10 * 60,
  schema: z.object({ state: pendingOAuthValue, verifier: pendingOAuthValue }),
};

export const gitHubSession = {
  name: "skilltrack_github_session",
  maxAge: 60 * 60,
  schema: z.object({ token: z.string().min(1) }),
};

export const gitHubNoCache = { "Cache-Control": "no-store" };

function cookieKey(settings: GitHubSettings) {
  return Buffer.from(hkdfSync("sha256", settings.clientSecret, settings.clientId, "skilltrack-github-cookies-v1", 32));
}

function cookieOptions(secure: boolean) {
  return { path: "/api/github", httpOnly: true, sameSite: "lax", secure } as const;
}

export function readGitHubCookie<Payload extends z.ZodType>(
  request: NextRequest,
  settings: GitHubSettings,
  cookie: Cookie<Payload>,
): z.infer<Payload> | undefined {
  const value = request.cookies.get(cookie.name)?.value;
  if (!value) return undefined;

  try {
    const bytes = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", cookieKey(settings), bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(cookie.name));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const json = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
    const parsed = cookieEnvelope.safeParse(JSON.parse(json));
    if (parsed.success && parsed.data.expires > Date.now()) {
      return cookie.schema.safeParse(parsed.data.payload).data;
    }
  } catch {
    // Missing or unverifiable cookies require a new authorization.
  }
}

export function setGitHubCookie<Payload extends z.ZodType>(
  response: NextResponse,
  settings: GitHubSettings,
  cookie: Cookie<Payload>,
  payload: z.infer<Payload>,
) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cookieKey(settings), iv);
  cipher.setAAD(Buffer.from(cookie.name));
  const json = JSON.stringify({ payload, expires: Date.now() + cookie.maxAge * 1000 });
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const value = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
  response.cookies.set(cookie.name, value, {
    ...cookieOptions(settings.redirectUri.protocol === "https:"),
    maxAge: cookie.maxAge,
  });
}

export function clearGitHubCookie(response: NextResponse, cookie: { name: string }, protocol: string) {
  response.cookies.set(cookie.name, "", { ...cookieOptions(protocol === "https:"), maxAge: 0 });
}

export function isGitHubPostAllowed(request: NextRequest, settings: GitHubSettings | undefined) {
  const origin = request.headers.get("origin");
  const expectedOrigin = settings?.redirectUri.origin ?? request.nextUrl.origin;
  return (!origin || origin === expectedOrigin) && request.headers.get("sec-fetch-site") !== "cross-site";
}
