import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export function createProfileClient(userAccessToken: string) {
  const url = z.url().parse(process.env.SUPABASE_URL);
  const key = z.string().trim().min(1).parse(process.env.SUPABASE_PUBLISHABLE_KEY);
  const token = z.string().trim().min(1).parse(userAccessToken);

  return createClient(url, key, {
    accessToken: async () => token,
  });
}
