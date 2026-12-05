import "server-only";
import { NextResponse } from "next/server";
import { createAccountClient } from "@/server/integrations/supabase";

export const linkedInPrivateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

type Access = "allowed" | "sign-in" | "existing" | "unavailable";
type LinkedInStatus = Exclude<Access, "allowed"> | "ready" | "denied" | "state" | "error";

export async function linkedInAccess(expectedAccount: string): Promise<Access> {
  try {
    const supabase = await createAccountClient();
    if (!supabase) return "unavailable";

    const { data: { user }, error } = await supabase.auth.getUser();
    if (error && (error.status === undefined || error.status === 429 || error.status >= 500)) return "unavailable";
    if (error || user?.id !== expectedAccount) return "sign-in";

    const { data: existing, error: profileError } = await supabase
      .from("profile_cvs")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileError) return "unavailable";
    return existing ? "existing" : "allowed";
  } catch {
    return "unavailable";
  }
}

export function linkedInRedirect(status: LinkedInStatus) {
  return new NextResponse(null, {
    status: 303,
    headers: {
      ...linkedInPrivateHeaders,
      Location: `/onboarding?linkedin=${status}#cv`,
    },
  });
}
