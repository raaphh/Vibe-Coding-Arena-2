import "server-only";
import { Octokit } from "@octokit/rest";
import { z } from "zod";

export function createGitHubClient(userAccessToken: string) {
  return new Octokit({ auth: z.string().trim().min(1).parse(userAccessToken) });
}
