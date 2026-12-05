import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { z } from "zod";

export function createProfileClient(userAccessToken: string) {
  const url = z.url().parse(process.env.SUPABASE_URL);
  const key = z.string().trim().min(1).parse(process.env.SUPABASE_PUBLISHABLE_KEY);
  const token = z.string().trim().min(1).parse(userAccessToken);

  return createClient(url, key, {
    accessToken: async () => token,
  });
}

const accountConfig = z.object({
  url: z.url({ protocol: /^https?$/ }),
  key: z.string().trim().min(1),
});
const loopbackHost = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

function requestHost(headers: Headers) {
  return headers.get("x-forwarded-host")?.split(",")[0].trim() ?? headers.get("host");
}

export function accountRequestOrigin(request: Request) {
  const url = new URL(request.url);
  // Next normalizes loopback addresses in request.url. Use the actual host to keep the PKCE cookie available on return.
  const host = requestHost(request.headers);
  const protocol = request.headers.get("x-forwarded-proto");
  if (host && !/[/\\@?#\s]/.test(host)) url.host = host;
  if (protocol === "https" || protocol === "http") url.protocol = protocol;
  return url.origin;
}

export function isAccountMutationAllowed(request: Request) {
  const origin = request.headers.get("origin");
  return request.headers.get("sec-fetch-site") !== "cross-site"
    && (!origin || origin === accountRequestOrigin(request));
}

export async function createAccountClient() {
  const config = accountConfig.safeParse({
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY,
  });
  if (!config.success) return undefined;

  const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
  const host = requestHost(requestHeaders);
  const secure = requestHeaders.get("x-forwarded-proto") === "https"
    || (process.env.NODE_ENV === "production" && !loopbackHost.test(host ?? ""));

  return createServerClient(config.data.url, config.data.key, {
    cookieOptions: { path: "/api", httpOnly: true, sameSite: "lax", secure },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (updates) => {
        for (const { name, value, options } of updates) {
          cookieStore.set(name, value, options);
        }
      },
    },
    global: {
      fetch: (input, options) => fetch(input, {
        ...options,
        cache: "no-store",
        signal: options?.signal ?? AbortSignal.timeout(10_000),
      }),
    },
  });
}
