import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { exchangeGitHubCode, getGitHubSettings } from "@/server/integrations/github";
import { clearGitHubCookie, gitHubNoCache, gitHubPendingOAuth, gitHubSession, readGitHubCookie, setGitHubCookie } from "../session";

function stateMatches(received: string | null, expected: string) {
  if (!received) return false;
  const bytes = Buffer.from(received);
  const expectedBytes = Buffer.from(expected);
  return bytes.length === expectedBytes.length && timingSafeEqual(bytes, expectedBytes);
}

export async function GET(request: NextRequest) {
  const settings = getGitHubSettings();
  if (!settings) {
    return NextResponse.json({ error: "La connexion GitHub n’est pas configurée." }, { status: 503, headers: gitHubNoCache });
  }

  const params = request.nextUrl.searchParams;
  const pending = readGitHubCookie(request, settings, gitHubPendingOAuth);
  let status = "invalid-state";
  let token: string | undefined;

  if (pending && stateMatches(params.get("state"), pending.state)) {
    const code = params.get("code");
    status = params.get("error") === "access_denied" ? "denied" : "error";
    if (code && !params.has("error")) {
      try {
        token = await exchangeGitHubCode(settings, code, pending.verifier);
        if (token) status = "connected";
      } catch {
        // Keep provider response details and credentials out of the redirect.
      }
    }
  }

  const target = new URL("/onboarding", settings.redirectUri);
  target.searchParams.set("github", status);
  target.hash = "github";
  const response = NextResponse.redirect(target, { headers: { ...gitHubNoCache, "Referrer-Policy": "no-referrer" } });
  clearGitHubCookie(response, gitHubPendingOAuth, settings.redirectUri.protocol);
  if (token) setGitHubCookie(response, settings, gitHubSession, { token });
  return response;
}
