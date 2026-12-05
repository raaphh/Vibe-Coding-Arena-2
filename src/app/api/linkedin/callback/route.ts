import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { exchangeLinkedInCode, getLinkedInSettings } from "@/server/integrations/linkedin";
import { accountRequestOrigin } from "@/server/integrations/supabase";
import { linkedInAccess, linkedInRedirect } from "../access";
import { clearLinkedInCookie, linkedInPending, linkedInSession, readLinkedInCookie, setLinkedInCookie } from "../session";

const authorizationDenied = new Set(["access_denied", "user_cancelled_login", "user_cancelled_authorize"]);

function stateMatches(received: string | null, expected: string) {
  if (!received || received.length !== expected.length) return false;
  const bytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);
  return bytes.length === expectedBytes.length && timingSafeEqual(bytes, expectedBytes);
}

export async function GET(request: NextRequest) {
  const settings = getLinkedInSettings();
  if (!settings || accountRequestOrigin(request) !== settings.redirectUri.origin) {
    return linkedInRedirect("unavailable");
  }

  const redirect = (status: Parameters<typeof linkedInRedirect>[0]) => {
    const response = linkedInRedirect(status);
    clearLinkedInCookie(response, settings, linkedInPending);
    return response;
  };

  const params = request.nextUrl.searchParams;
  const pending = readLinkedInCookie(request, settings, linkedInPending);
  if (!pending || !stateMatches(params.get("state"), pending.state)) return redirect("state");

  const providerError = params.get("error");
  if (providerError) return redirect(authorizationDenied.has(providerError) ? "denied" : "error");
  const code = params.get("code");
  if (!code || code.length > 1024) return redirect("error");

  const access = await linkedInAccess(pending.accountId);
  if (access !== "allowed") return redirect(access);

  try {
    const credentials = await exchangeLinkedInCode(settings, code);
    if (!credentials) return redirect("error");
    const response = redirect("ready");
    const written = setLinkedInCookie(response, settings, linkedInSession, {
      token: credentials.token,
      accountId: pending.accountId,
      domains: pending.domains,
    }, credentials.expiresIn);
    return written ? response : redirect("error");
  } catch {
    return redirect("error");
  }
}
