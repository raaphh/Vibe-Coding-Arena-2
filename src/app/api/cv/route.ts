import { z } from "zod";
import {
  CV_ACCOUNT_HEADER, CV_INVALID_FILE, CV_MIME_TYPES, CV_NO_FILE, CV_TOO_LARGE, MAX_CV_BYTES,
  type CvRetrieval, type ImportedCv,
} from "@/features/cv/import";
import { redactCvText } from "@/features/cv/redact";
import { CvImportError, extractCvText } from "@/server/cv/extract";
import { extractImageCvText } from "@/server/cv/ocr";
import { extractWordCvText } from "@/server/cv/word";
import { createAccountClient, isAccountMutationAllowed } from "@/server/integrations/supabase";

export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store" };
const cvFields = "text,page_count,imported_at,reviewed_at";
const cvFileName = "CV";
const formats = ["pdf", "doc", "docx", "png", "jpg"] as const;
const maxTextLength = 200_000;
// JSON can encode one UTF-16 code unit as six ASCII bytes, plus the fixed fields.
const maxReviewBytes = 6 * maxTextLength + 512;
const reviewSchema = z.strictObject({
  text: z.string().max(maxTextLength).transform((text) => text.replaceAll("\0", "").trim()).pipe(z.string().min(1)),
  pageCount: z.number().int().min(1).max(25).nullable(),
  reviewed: z.literal(true),
});

type CvRow = {
  text: string;
  page_count: number | null;
  imported_at: string;
  reviewed_at: string | null;
};

function toImportedCv(row: CvRow): ImportedCv {
  return {
    fileName: cvFileName,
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

function accountStorageUnavailable() {
  return new CvImportError("Le stockage du CV est indisponible.", 503);
}

async function readBody(request: Request, limit: number, tooLargeMessage: string) {
  if (Number(request.headers.get("content-length")) > limit) {
    throw new CvImportError(tooLargeMessage, 413);
  }
  if (!request.body) {
    throw new CvImportError("Le contenu du CV est manquant.", 400);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel().catch(() => {});
        throw new CvImportError(tooLargeMessage, 413);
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

    const result: CvRetrieval = { cv: null, draft: null };
    if (data?.reviewed_at) {
      result.cv = toImportedCv(data);
    } else if (data) {
      result.draft = { text: redactCvText(data.text, { inferName: true }), pageCount: data.page_count };
    }
    return Response.json(result, { headers });
  } catch (error) {
    return respondError(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!isAccountMutationAllowed(request)) {
      throw new CvImportError("Cette requête provient d’un autre site.", 403);
    }

    await getAccount(request);
    if (!request.body || request.headers.get("content-length") === "0") {
      throw new CvImportError(CV_NO_FILE, 400);
    }

    const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    const format = formats.find((candidate) => CV_MIME_TYPES[candidate] === contentType);
    if (!format) throw new CvImportError(CV_INVALID_FILE, 415);

    const data = await readBody(request, MAX_CV_BYTES, CV_TOO_LARGE);
    if (!data.length) throw new CvImportError(CV_NO_FILE, 400);
    const extraction = format === "pdf" ? await extractCvText(data)
      : format === "doc" || format === "docx" ? await extractWordCvText(data, format)
        : await extractImageCvText(data);
    return Response.json({ ...extraction, text: redactCvText(extraction.text, { inferName: true }) }, { headers });
  } catch (error) {
    return respondError(error);
  }
}

export async function PUT(request: Request) {
  try {
    if (!isAccountMutationAllowed(request)) {
      throw new CvImportError("Cette requête provient d’un autre site.", 403);
    }
    const account = await getAccount(request);
    if (!account) throw accountStorageUnavailable();

    const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (contentType !== "application/json") {
      throw new CvImportError("Le CV relu doit être envoyé au format JSON.", 415);
    }
    const tooMuchText = "Le texte du CV est trop long.";
    const body = await readBody(request, maxReviewBytes, tooMuchText);
    let value: unknown;
    try {
      value = JSON.parse(new TextDecoder().decode(body));
    } catch {
      throw new CvImportError("Le contenu du CV relu est invalide.", 400);
    }
    const review = reviewSchema.safeParse(value);
    if (!review.success) {
      throw new CvImportError("Relisez et confirmez le texte du CV avant de l’enregistrer.", 422);
    }

    const text = redactCvText(review.data.text).trim();
    if (!text) {
      throw new CvImportError("Le CV doit contenir du texte après masquage.", 422);
    }
    if (text.length > maxTextLength) {
      throw new CvImportError(tooMuchText, 422);
    }
    const reviewedAt = new Date().toISOString();

    const record = {
      user_id: account.userId,
      file_name: cvFileName,
      text,
      page_count: review.data.pageCount,
      imported_at: reviewedAt,
      reviewed_at: reviewedAt,
    };
    const onlyIfAbsent = request.headers.get("if-none-match") === "*";
    const profileCvs = account.supabase.from("profile_cvs");
    const write = onlyIfAbsent ? profileCvs.insert(record) : profileCvs.upsert(record, { onConflict: "user_id" });
    const { data: storedCv, error } = await write.select(cvFields).single();
    if (onlyIfAbsent && error?.code === "23505") {
      throw new CvImportError("Un CV est déjà enregistré sur ce compte. Rechargez votre profil.", 412);
    }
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
