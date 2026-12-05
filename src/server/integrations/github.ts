import "server-only";
import { Octokit } from "@octokit/rest";
import { z } from "zod";

const settingsSchema = z.object({
  clientId: z.string().trim().min(1),
  clientSecret: z.string().trim().min(1),
  redirectUri: z.url().transform((value) => new URL(value)).refine((url) => {
    const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return (url.protocol === "https:" || (url.protocol === "http:" && isLoopback))
      && url.pathname === "/api/github/callback"
      && !url.search && !url.hash && !url.username && !url.password;
  }),
});

export type GitHubSettings = z.infer<typeof settingsSchema>;

export function getGitHubSettings(): GitHubSettings | undefined {
  const parsed = settingsSchema.safeParse({
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    redirectUri: process.env.GITHUB_REDIRECT_URI,
  });
  return parsed.data;
}

export function createGitHubClient(userAccessToken: string) {
  return new Octokit({ auth: z.string().trim().min(1).parse(userAccessToken) });
}

export async function exchangeGitHubCode(settings: GitHubSettings, code: string, verifier: string) {
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: settings.clientId,
      client_secret: settings.clientSecret,
      redirect_uri: settings.redirectUri.href,
      code,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) return undefined;

  const parsed = z.object({
    access_token: z.string().min(1),
    scope: z.literal("").optional(),
    token_type: z.literal("bearer"),
  }).safeParse(await response.json());
  return parsed.data?.access_token;
}

export async function listPublicGitHubRepositories(client: Octokit) {
  const repositories = await client.paginate(client.rest.repos.listForAuthenticatedUser, {
    visibility: "public",
    per_page: 100,
    request: { signal: AbortSignal.timeout(10_000) },
  });
  return repositories
    .filter((repository) => !repository.private && (!repository.visibility || repository.visibility === "public"))
    .map(({ id, full_name, html_url, language, topics, description }) => ({
      id,
      name: full_name,
      url: html_url,
      // Indices des compétences mises en pratique, rapprochés du profil lors de l’analyse.
      language: language ?? null,
      topics: topics ?? [],
      description: description ?? null,
    }));
}
