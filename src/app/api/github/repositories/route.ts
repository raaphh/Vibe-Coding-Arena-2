import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createGitHubClient, getGitHubSettings, listPublicGitHubRepositories, type GitHubSettings } from "@/server/integrations/github";
import { clearGitHubCookie, gitHubNoCache, gitHubSession, isGitHubPostAllowed, readGitHubCookie } from "../session";

const selectionSchema = z.object({ repositoryIds: z.array(z.number().int().positive()) });

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: gitHubNoCache });
}

function providerError(error: unknown, settings: GitHubSettings) {
  if (error instanceof Error && "status" in error && error.status === 401) {
    const response = jsonError("Reconnectez votre compte GitHub pour accéder à vos dépôts.", 401);
    clearGitHubCookie(response, gitHubSession, settings.redirectUri.protocol);
    return response;
  }
  return jsonError("GitHub ne peut pas fournir les dépôts pour le moment. Réessayez.", 502);
}

export async function GET(request: NextRequest) {
  const settings = getGitHubSettings();
  if (!settings) return jsonError("La connexion GitHub n’est pas configurée.", 503);
  const session = readGitHubCookie(request, settings, gitHubSession);
  if (!session) return jsonError("Connectez votre compte GitHub pour accéder à vos dépôts.", 401);

  try {
    const client = createGitHubClient(session.token);
    const [user, repositories] = await Promise.all([
      client.rest.users.getAuthenticated({ request: { signal: AbortSignal.timeout(10_000) } }),
      listPublicGitHubRepositories(client),
    ]);
    return NextResponse.json({ login: user.data.login, repositories }, { headers: gitHubNoCache });
  } catch (error) {
    return providerError(error, settings);
  }
}

export async function POST(request: NextRequest) {
  const settings = getGitHubSettings();
  if (!settings) return jsonError("La connexion GitHub n’est pas configurée.", 503);
  if (!isGitHubPostAllowed(request, settings)) return jsonError("Cette requête n’est pas autorisée.", 403);
  const session = readGitHubCookie(request, settings, gitHubSession);
  if (!session) return jsonError("Connectez votre compte GitHub pour accéder à vos dépôts.", 401);

  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return jsonError("La sélection doit être au format JSON.", 415);
  }
  const selection = selectionSchema.safeParse(await request.json().catch(() => undefined));
  if (!selection.success) return jsonError("La sélection de dépôts est invalide.", 400);
  const ids = new Set(selection.data.repositoryIds);
  if (ids.size === 0) return NextResponse.json({ evidence: [] }, { headers: gitHubNoCache });

  try {
    const repositories = await listPublicGitHubRepositories(createGitHubClient(session.token));
    const evidence = repositories
      .filter(({ id }) => ids.has(id))
      .map((repository) => ({ ...repository, source: "github" }));
    if (evidence.length !== ids.size) {
      return jsonError("Un dépôt sélectionné n’est plus disponible. Rechargez la liste de vos dépôts.", 422);
    }
    return NextResponse.json({ evidence }, { headers: gitHubNoCache });
  } catch (error) {
    return providerError(error, settings);
  }
}
