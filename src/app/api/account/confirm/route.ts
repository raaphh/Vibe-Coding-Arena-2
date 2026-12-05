import { createAccountClient } from "@/server/integrations/supabase";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  let status = "confirmation-error";

  if (code && code.length <= 1_024) {
    const supabase = await createAccountClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) status = "confirmed";
    }
  }

  return new Response(null, {
    status: 303,
    headers: {
      Location: `/onboarding?account=${status}#cv`,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
