import { isAuthSessionMissingError, type AuthError } from "@supabase/supabase-js";
import { z } from "zod";
import { accountRequestOrigin, createAccountClient, isAccountMutationAllowed } from "@/server/integrations/supabase";

const credentialsSchema = z.object({
  action: z.enum(["sign-in", "sign-up"]),
  email: z.string().trim().max(254).pipe(z.email()),
  password: z.string().min(1).max(128),
});

const headers = { "Cache-Control": "private, no-store" };

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

function unconfigured() {
  return jsonError("Les comptes SkillTrack ne sont pas configurés sur cette installation.", 503);
}

function unavailable() {
  return jsonError("Impossible de joindre le service de connexion. Réessayez.", 502);
}

function credentialsError(error: AuthError, action: "sign-in" | "sign-up") {
  if (error.status === 429) return jsonError("Trop de tentatives. Réessayez dans quelques minutes.", 429);
  if (!error.status || error.status >= 500) return unavailable();
  if (error.code === "weak_password") return jsonError("Choisissez un mot de passe plus robuste.", 400);
  if (error.code === "email_not_confirmed") return jsonError("Confirmez votre adresse e-mail avant de vous connecter.", 401);
  if (action === "sign-in") return jsonError("Adresse e-mail ou mot de passe incorrect.", 401);
  return jsonError("Impossible de créer le compte. Vérifiez vos informations ou essayez de vous connecter.", 400);
}

export async function GET() {
  const supabase = await createAccountClient();
  if (!supabase) return unconfigured();

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && !isAuthSessionMissingError(error) && error.status !== 401 && error.status !== 403) {
    return unavailable();
  }
  return Response.json({ id: user?.id ?? null, email: user?.email ?? null }, { headers });
}

export async function POST(request: Request) {
  if (!isAccountMutationAllowed(request)) return jsonError("Cette requête n’est pas autorisée.", 403);
  const supabase = await createAccountClient();
  if (!supabase) return unconfigured();
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return jsonError("Le formulaire doit être envoyé au format JSON.", 415);
  }

  const parsed = credentialsSchema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) return jsonError("Saisissez une adresse e-mail et un mot de passe valides.", 400);

  const { action, email, password } = parsed.data;
  if (action === "sign-up" && password.length < 6) {
    return jsonError("Utilisez au moins 6 caractères pour le mot de passe.", 400);
  }
  const credentials = { email, password };
  const { data, error } = action === "sign-up"
    ? await supabase.auth.signUp({
      ...credentials,
      options: { emailRedirectTo: new URL("/api/account/confirm", accountRequestOrigin(request)).href },
    })
    : await supabase.auth.signInWithPassword(credentials);

  if (error) return credentialsError(error, action);
  if (action === "sign-up" && !data.session) {
    return Response.json({ email: null, confirmationRequired: true }, { headers });
  }
  return Response.json({ email: data.user?.email ?? null }, { headers });
}

export async function DELETE(request: Request) {
  if (!isAccountMutationAllowed(request)) return jsonError("Cette requête n’est pas autorisée.", 403);
  const supabase = await createAccountClient();
  if (!supabase) return unconfigured();

  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error && !isAuthSessionMissingError(error)) return unavailable();
  return new Response(null, { status: 204, headers });
}
