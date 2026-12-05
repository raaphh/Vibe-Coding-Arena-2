import { NextResponse, type NextRequest } from "next/server";
import { getGitHubSettings } from "@/server/integrations/github";
import { clearGitHubCookie, gitHubNoCache, gitHubPendingOAuth, gitHubSession, isGitHubPostAllowed } from "../session";

export function POST(request: NextRequest) {
  const settings = getGitHubSettings();
  if (!isGitHubPostAllowed(request, settings)) {
    return NextResponse.json({ error: "Cette requête n’est pas autorisée." }, { status: 403, headers: gitHubNoCache });
  }

  const response = new NextResponse(null, { status: 204, headers: gitHubNoCache });
  const protocol = settings?.redirectUri.protocol ?? request.nextUrl.protocol;
  clearGitHubCookie(response, gitHubSession, protocol);
  clearGitHubCookie(response, gitHubPendingOAuth, protocol);
  return response;
}
