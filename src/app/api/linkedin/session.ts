import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { linkedInDomains } from "@/features/linkedin/profile";
import type { getLinkedInSettings } from "@/server/integrations/linkedin";

type Settings = NonNullable<ReturnType<typeof getLinkedInSettings>>;
type Cookie<Payload extends z.ZodType> = {
  name: string;
  maxAge: number;
  schema: Payload;
};

const envelope = z.object({ payload: z.unknown(), expires: z.number() });
const accountId = z.uuid();
export const selectedLinkedInDomains = z.array(z.enum(linkedInDomains)).min(1).max(linkedInDomains.length);

export const linkedInPending = {
  name: "skilltrack_linkedin_oauth",
  maxAge: 10 * 60,
  schema: z.object({ state: z.string().regex(/^[A-Za-z0-9_-]{43}$/), accountId, domains: selectedLinkedInDomains }),
};

export const linkedInSession = {
  name: "skilltrack_linkedin_import",
  maxAge: 3 * 60,
  schema: z.object({ token: z.string().min(1).max(2048), accountId, domains: selectedLinkedInDomains }),
};

function cookieKey(settings: Settings) {
  return Buffer.from(hkdfSync("sha256", settings.clientSecret, settings.clientId, "skilltrack-linkedin-cookies-v1", 32));
}

function cookieOptions(settings: Settings) {
  return {
    path: "/api/linkedin",
    httpOnly: true,
    sameSite: "lax",
    secure: settings.redirectUri.protocol === "https:",
  } as const;
}

export function readLinkedInCookie<Payload extends z.ZodType>(
  request: NextRequest,
  settings: Settings,
  cookie: Cookie<Payload>,
): z.infer<Payload> | undefined {
  const value = request.cookies.get(cookie.name)?.value;
  if (!value || value.length > 4096) return undefined;

  try {
    const bytes = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", cookieKey(settings), bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(cookie.name));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const json = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
    const parsed = envelope.safeParse(JSON.parse(json));
    if (parsed.success && parsed.data.expires > Date.now()) {
      return cookie.schema.safeParse(parsed.data.payload).data;
    }
  } catch {
    // Missing or unverifiable cookies require a new authorization.
  }
}

export function setLinkedInCookie<Payload extends z.ZodType>(
  response: NextResponse,
  settings: Settings,
  cookie: Cookie<Payload>,
  payload: z.infer<Payload>,
  providerMaxAge = cookie.maxAge,
) {
  if (!cookie.schema.safeParse(payload).success || !Number.isFinite(providerMaxAge) || providerMaxAge < 1) return false;
  const maxAge = Math.min(cookie.maxAge, Math.floor(providerMaxAge));
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cookieKey(settings), iv);
  cipher.setAAD(Buffer.from(cookie.name));
  const json = JSON.stringify({ payload, expires: Date.now() + maxAge * 1000 });
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const value = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
  response.cookies.set(cookie.name, value, { ...cookieOptions(settings), maxAge });
  return true;
}

export function clearLinkedInCookie(response: NextResponse, settings: Settings, cookie: { name: string }) {
  response.cookies.set(cookie.name, "", { ...cookieOptions(settings), maxAge: 0 });
}
