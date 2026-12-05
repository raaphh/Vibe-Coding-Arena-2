import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getGitHubSettings } from "@/server/integrations/github";
import { gitHubNoCache, gitHubPendingOAuth, setGitHubCookie } from "../session";

export function GET(request: NextRequest) {
  const settings = getGitHubSettings();
  if (!settings) {
    return NextResponse.json({ error: "La connexion GitHub n’est pas configurée." }, { status: 503, headers: gitHubNoCache });
  }

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.slice(0, -1);
  if (host?.toLowerCase() !== settings.redirectUri.host || protocol !== settings.redirectUri.protocol.slice(0, -1)) {
    const authorizePath = new URL("/api/github/authorize", settings.redirectUri);
    return NextResponse.redirect(authorizePath, { headers: gitHubNoCache });
  }

  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
  authorizeUrl.search = new URLSearchParams({
    client_id: settings.clientId,
    redirect_uri: settings.redirectUri.href,
    scope: "",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();

  const response = NextResponse.redirect(authorizeUrl, { headers: gitHubNoCache });
  setGitHubCookie(response, settings, gitHubPendingOAuth, { state, verifier });
  return response;
}
