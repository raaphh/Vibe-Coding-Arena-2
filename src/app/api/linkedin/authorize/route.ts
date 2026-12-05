import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getLinkedInSettings, linkedInPortabilityScope } from "@/server/integrations/linkedin";
import { accountRequestOrigin, isAccountMutationAllowed } from "@/server/integrations/supabase";
import { linkedInAccess, linkedInPrivateHeaders, linkedInRedirect } from "../access";
import { clearLinkedInCookie, linkedInPending, linkedInSession, selectedLinkedInDomains, setLinkedInCookie } from "../session";

const consentSchema = z.object({
  consent: z.literal("accepted"),
  accountId: z.uuid(),
  domains: selectedLinkedInDomains,
});

export async function POST(request: NextRequest) {
  const settings = getLinkedInSettings();
  if (!settings || accountRequestOrigin(request) !== settings.redirectUri.origin) {
    return linkedInRedirect("unavailable");
  }
  if (!isAccountMutationAllowed(request)) return linkedInRedirect("error");

  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim();
  if (contentType !== "application/x-www-form-urlencoded" || Number(request.headers.get("content-length")) > 4096) {
    return linkedInRedirect("error");
  }

  const form = await request.formData().catch(() => undefined);
  const parsed = consentSchema.safeParse({
    consent: form?.get("consent"),
    accountId: form?.get("accountId"),
    domains: form?.getAll("domain"),
  });
  if (!parsed.success) return linkedInRedirect("error");

  const { accountId, domains } = parsed.data;
  const access = await linkedInAccess(accountId);
  if (access !== "allowed") return linkedInRedirect(access);

  const state = randomBytes(32).toString("base64url");
  const authorizeUrl = new URL("https://www.linkedin.com/oauth/v2/authorization");
  authorizeUrl.search = new URLSearchParams({
    response_type: "code",
    client_id: settings.clientId,
    redirect_uri: settings.redirectUri.href,
    state,
    scope: linkedInPortabilityScope,
  }).toString();

  const response = NextResponse.redirect(authorizeUrl, { status: 303, headers: linkedInPrivateHeaders });
  clearLinkedInCookie(response, settings, linkedInSession);
  setLinkedInCookie(response, settings, linkedInPending, { state, accountId, domains: [...new Set(domains)] });
  return response;
}
