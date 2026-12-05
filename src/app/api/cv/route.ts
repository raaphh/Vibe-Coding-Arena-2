import { CV_ACCOUNT_HEADER, CV_TOO_LARGE, MAX_CV_BYTES, type ImportedCv } from "@/features/cv/import";
import { CvImportError, extractCvText } from "@/server/cv/extract";
import { createAccountClient, isAccountMutationAllowed } from "@/server/integrations/supabase";

export const runtime = "nodejs";

const headers = { "Cache-Control": "no-store" };
const cvFields = "file_name,text,page_count,imported_at";

type CvRow = {
  file_name: string;
  text: string;
  page_count: number;
  imported_at: string;
};

function toImportedCv(row: CvRow): ImportedCv {
  return {
    fileName: row.file_name,
    text: row.text,
    pageCount: row.page_count,
    importedAt: row.imported_at,
  };
}

function respondError(error: unknown) {
  if (error instanceof CvImportError) {
    return Response.json({ error: error.message }, { status: error.status, headers });
  }
  return Response.json({ error: "Impossible de traiter le CV pour le moment." }, { status: 500, headers });
}

async function getAccount(request: Request) {
  const supabase = await createAccountClient();
  if (!supabase) return null;

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && (error.status === undefined || error.status < 400 || error.status === 429 || error.status >= 500)) {
    throw new CvImportError("Le service de compte est temporairement indisponible.", 503);
  }
  if (error || !user) {
    throw new CvImportError("Connectez-vous pour accéder au CV de votre compte.", 401);
  }
  const expectedAccount = request.headers.get(CV_ACCOUNT_HEADER);
  if (expectedAccount && expectedAccount !== user.id) {
    throw new CvImportError("Le compte actif a changé. Rechargez votre profil.", 409);
  }
  return { supabase, userId: user.id };
}

function readFileName(request: Request) {
  const invalidFileName = new CvImportError("Le nom du fichier PDF est invalide.", 400);
  let name;
  try {
    name = decodeURIComponent(request.headers.get("x-cv-filename") ?? "CV.pdf");
  } catch {
    throw invalidFileName;
  }
  if (!name.trim() || name.length > 255 || /[/\\\p{Cc}]/u.test(name)) {
    throw invalidFileName;
  }
  return name;
}

function accountStorageUnavailable() {
  return new CvImportError("Le stockage du CV est indisponible.", 503);
}

async function readPdfBody(request: Request) {
  if (Number(request.headers.get("content-length")) > MAX_CV_BYTES) {
    throw new CvImportError(CV_TOO_LARGE, 413);
  }
  if (!request.body) {
    throw new CvImportError("Choisissez un CV au format PDF.", 400);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_CV_BYTES) {
        await reader.cancel().catch(() => {});
        throw new CvImportError(CV_TOO_LARGE, 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const data = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return data;
}

export async function GET(request: Request) {
  try {
    const account = await getAccount(request);
    if (!account) throw accountStorageUnavailable();

    const { data, error } = await account.supabase
      .from("profile_cvs")
      .select(cvFields)
      .eq("user_id", account.userId)
      .maybeSingle();
    if (error) throw accountStorageUnavailable();

    return Response.json({ cv: data ? toImportedCv(data) : null }, { headers });
  } catch (error) {
    return respondError(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!isAccountMutationAllowed(request)) {
      throw new CvImportError("Cette requête provient d’un autre site.", 403);
    }

    const account = await getAccount(request);
    const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (contentType !== "application/pdf") {
      throw new CvImportError("Choisissez un CV au format PDF.", 415);
    }

    const fileName = readFileName(request);
    const data = await readPdfBody(request);
    const extracted = await extractCvText(data);
    if (!account) {
      return Response.json({ ...extracted, fileName, importedAt: null } satisfies ImportedCv, { headers });
    }

    const { data: storedCv, error } = await account.supabase.from("profile_cvs").upsert({
      user_id: account.userId,
      file_name: fileName,
      text: extracted.text,
      page_count: extracted.pageCount,
      imported_at: new Date().toISOString(),
    }, { onConflict: "user_id" }).select(cvFields).single();
    if (error) throw accountStorageUnavailable();

    return Response.json(toImportedCv(storedCv), { headers });
  } catch (error) {
    return respondError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!isAccountMutationAllowed(request)) {
      throw new CvImportError("Cette requête provient d’un autre site.", 403);
    }
    const account = await getAccount(request);
    if (!account) throw accountStorageUnavailable();

    const { error } = await account.supabase
      .from("profile_cvs")
      .delete()
      .eq("user_id", account.userId);
    if (error) throw accountStorageUnavailable();

    return new Response(null, { status: 204, headers });
  } catch (error) {
    return respondError(error);
  }
}
