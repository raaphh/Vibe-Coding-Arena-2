import { NextResponse, type NextRequest } from "next/server";
import { CV_ACCOUNT_HEADER } from "@/features/cv/import";
import { fetchLinkedInCareer, getLinkedInSettings, LinkedInCareerError } from "@/server/integrations/linkedin";
import { accountRequestOrigin, isAccountMutationAllowed } from "@/server/integrations/supabase";
import { linkedInAccess, linkedInPrivateHeaders } from "../access";
import { clearLinkedInCookie, linkedInSession, readLinkedInCookie } from "../session";

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: linkedInPrivateHeaders });
}

export async function POST(request: NextRequest) {
  const settings = getLinkedInSettings();
  if (!settings) return jsonError("L’import LinkedIn n’est pas disponible.", 503);
  if (!isAccountMutationAllowed(request) || accountRequestOrigin(request) !== settings.redirectUri.origin) {
    return jsonError("Cette demande d’import ne provient pas de SkillTrack.", 403);
  }

  const session = readLinkedInCookie(request, settings, linkedInSession);
  if (!session || request.headers.get(CV_ACCOUNT_HEADER) !== session.accountId) {
    return jsonError("Reconnectez LinkedIn pour importer votre parcours.", 401);
  }

  const access = await linkedInAccess(session.accountId);
  if (access !== "allowed") {
    const response = access === "existing"
      ? jsonError("Votre compte contient déjà un CV.", 409)
      : access === "sign-in"
        ? jsonError("Reconnectez-vous à votre compte SkillTrack.", 401)
        : jsonError("Impossible de vérifier le compte SkillTrack. Réessayez.", 503);
    clearLinkedInCookie(response, settings, linkedInSession);
    return response;
  }

  let response: NextResponse;
  try {
    const entries = await fetchLinkedInCareer(session.token, session.domains);
    response = NextResponse.json({ entries }, { headers: linkedInPrivateHeaders });
  } catch (error) {
    if (error instanceof LinkedInCareerError && error.status === 403) {
      response = jsonError("LinkedIn ne permet pas l’accès à ces rubriques pour ce compte ou cette application.", 403);
    } else if (error instanceof LinkedInCareerError && error.status === 401) {
      response = jsonError("L’autorisation LinkedIn a expiré. Reconnectez LinkedIn.", 401);
    } else if (error instanceof LinkedInCareerError && error.status === 429) {
      response = jsonError("LinkedIn limite actuellement les imports. Réessayez plus tard.", 429);
    } else {
      response = jsonError("Impossible de récupérer votre parcours LinkedIn. Réessayez.", 502);
    }
  }
  clearLinkedInCookie(response, settings, linkedInSession);
  return response;
}
