"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CV_ACCOUNT_HEADER, CV_INVALID_FILE, CV_MIME_TYPES, CV_NO_FILE, CV_TOO_LARGE, MAX_CV_BYTES, MAX_CV_SIZE_MB,
  type CvExtraction, type CvRetrieval, type ImportedCv,
} from "@/features/cv/import";
import { redactCvText } from "@/features/cv/redact";

type Account =
  | { status: "loading" | "demo" | "signed-out" | "failed" }
  | { status: "signed-in"; id: string; email: string };

const importError = "Le CV n’a pas pu être importé. Réessayez.";

export default function CvImport({ confirmation }: { confirmation?: string }) {
  const [account, setAccount] = useState<Account>({ status: "loading" });
  const [cv, setCv] = useState<ImportedCv | null>(null);
  const [draft, setDraft] = useState<CvExtraction | null>(null);
  const [hasLegacyCv, setHasLegacyCv] = useState(false);
  const [terms, setTerms] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [action, setAction] = useState<"sign-in" | "sign-up">("sign-in");
  const [pending, setPending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    confirmation === "confirmed" ? "Compte confirmé."
      : confirmation === "confirmation-error" ? "Le lien de confirmation a expiré ou est invalide."
        : "",
  );

  useEffect(() => {
    const controller = new AbortController();
    async function loadAccount() {
      try {
        const response = await fetch("/api/account", { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 503) {
          setAccount({ status: "demo" });
          return;
        }
        if (!response.ok) throw new Error();
        const { id, email }: { id: string | null; email: string | null } = await response.json();
        if (controller.signal.aborted) return;
        if (!id || !email) {
          setAccount({ status: "signed-out" });
          return;
        }
        const stored = await fetch("/api/cv", {
          headers: { [CV_ACCOUNT_HEADER]: id },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (stored.status === 401 || stored.status === 409) {
          setAccount({ status: "signed-out" });
          return;
        }
        if (!stored.ok) throw new Error();
        const { cv: saved, draft: previous }: CvRetrieval = await stored.json();
        if (controller.signal.aborted) return;
        setCv(saved);
        setHasLegacyCv(Boolean(previous));
        setDraft(previous);
        setAccount({ status: "signed-in", id, email });
      } catch {
        if (!controller.signal.aborted) setAccount({ status: "failed" });
      }
    }
    void loadAccount();
    return () => controller.abort();
  }, [attempt]);

  function showDraft(value: CvExtraction | null) {
    setDraft(value);
    setTerms("");
    setReviewed(false);
  }

  function reloadAccount() {
    setCv(null);
    setHasLegacyCv(false);
    showDraft(null);
    setAccount({ status: "loading" });
    setAttempt((previous) => previous + 1);
  }

  async function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email: fields.get("email"), password: fields.get("password") }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Impossible d’accéder au compte. Réessayez.");
        return;
      }
      form.reset();
      setAction("sign-in");
      if (result.confirmationRequired) {
        setNotice("Ouvrez l’e-mail de confirmation dans ce navigateur pour activer votre compte.");
      } else {
        reloadAccount();
      }
    } catch {
      setError("Impossible d’accéder au compte. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    if (pending) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/account", { method: "DELETE" });
      if (!response.ok) throw new Error();
      setCv(null);
      setHasLegacyCv(false);
      showDraft(null);
      setAccount({ status: "signed-out" });
    } catch {
      setError("La déconnexion a échoué. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  function checkCvAccount(response: Response) {
    if (response.status === 409) {
      setNotice("Le compte actif a changé. Vérifiez le profil affiché.");
      reloadAccount();
      return false;
    }
    if (response.status === 401) {
      setCv(null);
      setHasLegacyCv(false);
      showDraft(null);
      setAccount({ status: "signed-out" });
      setError("Votre session a expiré. Reconnectez-vous pour accéder à votre CV.");
      return false;
    }
    return true;
  }

  async function importCv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const file = new FormData(form).get("cv");
    setError("");
    setNotice("");

    if (!(file instanceof File) || !file.name) {
      setError(CV_NO_FILE);
      return;
    }
    const format = file.name.split(".").pop()?.toLowerCase();
    if (format !== "pdf" && format !== "doc" && format !== "docx") {
      setError(CV_INVALID_FILE);
      return;
    }
    if (file.size === 0) {
      setError(CV_NO_FILE);
      return;
    }
    if (file.size > MAX_CV_BYTES) {
      setError(CV_TOO_LARGE);
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/cv", {
        method: "POST",
        headers: {
          "Content-Type": CV_MIME_TYPES[format],
          ...(account.status === "signed-in" && { [CV_ACCOUNT_HEADER]: account.id }),
        },
        body: file,
      });
      if (!checkCvAccount(response)) return;
      const result: CvExtraction | { error: string } | null = await response.json().catch(() => null);
      if (!response.ok || !result || "error" in result) {
        setError(result && "error" in result ? result.error
          : response.status === 413 ? "L’hébergement a refusé la taille de ce fichier." : importError);
        return;
      }
      showDraft(result);
      setNotice("Texte extrait. Vérifiez les données personnelles avant de le conserver.");
      form.reset();
    } catch {
      setError(importError);
    } finally {
      setPending(false);
    }
  }

  function maskTerms() {
    if (!draft) return;
    const values = terms.split("\n").map((term) => term.trim()).filter(Boolean);
    setError("");
    if (values.length > 20 || values.some((term) => term.length < 2 || term.length > 100)) {
      setError("Saisissez jusqu’à 20 mentions, de 2 à 100 caractères chacune.");
      return;
    }
    const text = redactCvText(draft.text, { terms: values });
    setDraft({ ...draft, text });
    setTerms("");
    setReviewed(false);
    setNotice(text === draft.text ? "Aucune occurrence supplémentaire trouvée." : "Les mentions trouvées ont été masquées.");
  }

  async function saveReviewedCv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || account.status !== "signed-in" || !reviewed || pending || terms.trim() || !draft.text.trim()) return;
    setError("");
    setNotice("");
    const text = redactCvText(draft.text);
    if (text !== draft.text) {
      setDraft({ ...draft, text });
      setReviewed(false);
      setNotice("Des mentions supplémentaires ont été masquées. Vérifiez à nouveau l’aperçu.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/cv", {
        method: "PUT",
        headers: { "Content-Type": "application/json", [CV_ACCOUNT_HEADER]: account.id },
        body: JSON.stringify({ ...draft, reviewed: true }),
      });
      if (!checkCvAccount(response)) return;
      const result: ImportedCv | { error: string } | null = await response.json().catch(() => null);
      if (!response.ok || !result || "error" in result) {
        setError(result && "error" in result ? result.error : "Le texte n’a pas pu être enregistré.");
        return;
      }
      setCv(result);
      showDraft(null);
      setHasLegacyCv(false);
      setNotice("Texte relu enregistré dans votre compte.");
    } catch {
      setError("Le texte n’a pas pu être enregistré. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  async function removeCv() {
    if (pending) return;
    setError("");
    setNotice("");
    if (account.status !== "signed-in") return;
    setPending(true);
    try {
      const response = await fetch("/api/cv", {
        method: "DELETE",
        headers: { [CV_ACCOUNT_HEADER]: account.id },
      });
      if (!checkCvAccount(response)) return;
      if (!response.ok) throw new Error();
      setCv(null);
      showDraft(null);
      setHasLegacyCv(false);
      setNotice("CV supprimé de votre compte.");
    } catch {
      setError("Le CV n’a pas pu être supprimé. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Texte copié.");
    } catch {
      setNotice("Sélectionnez le texte pour le copier.");
    }
  }

  return (
    <section id="cv" className="panel min-w-0" aria-labelledby="cv-import-heading">
      <h2 id="cv-import-heading" className="text-xl font-semibold">Importer mon CV</h2>

      {account.status === "loading" && <p className="mt-4 text-sm" role="status">Chargement du compte…</p>}
      {account.status === "failed" && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <p>Impossible de charger votre compte et votre CV.</p>
          <button type="button" className="font-semibold underline" onClick={reloadAccount}>Réessayer</button>
        </div>
      )}
      {account.status === "signed-out" && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">Connectez-vous pour enregistrer le texte de votre CV dans votre compte.</p>
          <form className="mt-4 grid gap-3" onSubmit={submitAccount}>
            <label htmlFor="account-email" className="text-sm font-semibold">Adresse e-mail</label>
            <input id="account-email" name="email" type="email" autoComplete="email" required disabled={pending}
              className="rounded-lg border border-input p-2.5 text-sm" />
            <label htmlFor="account-password" className="text-sm font-semibold">Mot de passe</label>
            <input id="account-password" name="password" type="password" autoComplete={action === "sign-up" ? "new-password" : "current-password"}
              required minLength={action === "sign-up" ? 6 : undefined} disabled={pending} className="rounded-lg border border-input p-2.5 text-sm" />
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="action disabled:opacity-60" disabled={pending}>
                {action === "sign-up" ? "Créer mon compte" : "Me connecter"}
              </button>
              <button type="button" disabled={pending} className="text-sm font-semibold underline" onClick={() => {
                setError("");
                setAction(action === "sign-up" ? "sign-in" : "sign-up");
              }}>
                {action === "sign-up" ? "J’ai déjà un compte" : "Créer un compte"}
              </button>
            </div>
          </form>
        </>
      )}

      {account.status === "signed-in" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="wrap-anywhere">Compte <strong>{account.email}</strong></p>
          <button type="button" disabled={pending} className="font-semibold underline disabled:opacity-60" onClick={signOut}>
            Se déconnecter
          </button>
        </div>
      )}
      {account.status === "demo" && (
        <p className="mt-2 text-sm text-muted-foreground">Mode démo. Vous pouvez extraire, masquer et copier le texte sur cette page.</p>
      )}

      {(account.status === "signed-in" || account.status === "demo") && (
        <>
          <p id="cv-format" className="mt-3 text-sm text-muted-foreground">
            PDF, DOC ou DOCX, jusqu’à {MAX_CV_SIZE_MB} Mo. Relisez le texte masqué avant de l’enregistrer.
          </p>
          <form className="mt-4 grid gap-3" onSubmit={importCv} aria-busy={pending}>
            <label htmlFor="cv-file" className="text-sm font-semibold">Fichier du CV</label>
            <input id="cv-file" name="cv" type="file" disabled={pending}
              accept={`.pdf,.doc,.docx,${Object.values(CV_MIME_TYPES).join(",")}`}
              aria-describedby="cv-format"
              className="w-full min-w-0 rounded-lg border border-input p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:font-semibold file:text-secondary-foreground" />
            <button type="submit" className="action justify-self-start disabled:opacity-60" disabled={pending}>
              Extraire et masquer le texte
            </button>
          </form>
        </>
      )}

      {draft && (account.status === "signed-in" || account.status === "demo") && (
        <form className="mt-5 grid gap-3 border-t border-border pt-5" onSubmit={saveReviewedCv}>
          <div>
            <h3 className="font-semibold">Prévisualiser le texte masqué</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Vérifiez les noms, prénoms, coordonnées et mentions de genre ou de religion. Retirez les éléments restants dans l’aperçu.
            </p>
            {hasLegacyCv && (
              <p className="mt-2 text-sm">Un CV antérieur est enregistré. Confirmez le texte relu pour le remplacer ou supprimez-le.</p>
            )}
          </div>
          <label htmlFor="cv-review-text" className="text-sm font-semibold">Texte extrait du CV</label>
          <textarea
            id="cv-review-text"
            value={draft.text}
            disabled={pending}
            rows={9}
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg border border-input bg-card p-3 text-sm"
            onChange={(event) => {
              setDraft({ ...draft, text: event.currentTarget.value });
              setReviewed(false);
            }}
          />
          <label htmlFor="cv-mask-terms" className="text-sm font-semibold">Mentions supplémentaires à masquer</label>
          <textarea
            id="cv-mask-terms"
            value={terms}
            disabled={pending}
            rows={2}
            autoComplete="off"
            spellCheck={false}
            aria-describedby="cv-mask-help"
            className="w-full rounded-lg border border-input bg-card p-3 text-sm"
            onChange={(event) => {
              setTerms(event.currentTarget.value);
              setReviewed(false);
            }}
          />
          <p id="cv-mask-help" className="text-sm text-muted-foreground">Une mention par ligne, par exemple un nom composé ou une variante.</p>
          <button type="button" className="justify-self-start text-sm font-semibold text-primary underline disabled:opacity-60"
            disabled={pending || !terms.trim()} onClick={maskTerms}>Masquer ces mentions</button>
          {account.status === "signed-in" && (
            <>
              {(cv || hasLegacyCv) && <p className="text-sm text-muted-foreground">L’enregistrement remplace le CV actuel.</p>}
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={reviewed}
                  disabled={pending || Boolean(terms.trim()) || !draft.text.trim()}
                  onChange={(event) => setReviewed(event.currentTarget.checked)} />
                <span>J’ai relu le texte et retiré les données personnelles restantes.</span>
              </label>
              <button type="submit" className="action justify-self-start disabled:opacity-60"
                disabled={pending || !reviewed || Boolean(terms.trim()) || !draft.text.trim()}>Enregistrer le texte relu</button>
            </>
          )}
          <div className="flex flex-wrap gap-3">
            {account.status === "demo" && (
              <button type="button" className="text-sm font-semibold text-primary hover:underline" onClick={() => copyText(draft.text)}>
                Copier le texte
              </button>
            )}
            {hasLegacyCv ? (
              <button type="button" className="text-sm font-semibold text-destructive hover:underline disabled:opacity-60" disabled={pending} onClick={removeCv}>
                Supprimer le CV du compte
              </button>
            ) : (
              <button type="button" className="text-sm font-semibold underline disabled:opacity-60" disabled={pending} onClick={() => {
                showDraft(null);
                setError("");
                setNotice("");
              }}>Fermer l’aperçu</button>
            )}
          </div>
        </form>
      )}
      {!draft && cv && account.status === "signed-in" && (
        <div className="mt-5 grid gap-2 border-t border-border pt-5">
          {cv.pageCount !== null && (
            <p className="text-sm text-muted-foreground">{cv.pageCount} {cv.pageCount === 1 ? "page lue" : "pages lues"}</p>
          )}
          <label htmlFor="cv-text" className="text-sm font-semibold">Texte enregistré</label>
          <textarea id="cv-text" value={cv.text} readOnly rows={8} spellCheck={false} className="w-full rounded-lg border border-input bg-card p-3 text-sm" />
          <div className="flex flex-wrap gap-3">
            <button type="button" className="text-sm font-semibold text-primary hover:underline" onClick={() => copyText(cv.text)}>
              Copier le texte
            </button>
            <button type="button" className="text-sm font-semibold underline" disabled={pending} onClick={() => {
              showDraft({ text: cv.text, pageCount: cv.pageCount });
              setError("");
              setNotice("");
            }}>Revoir le texte</button>
            <button type="button" className="text-sm text-destructive hover:underline disabled:opacity-60" disabled={pending} onClick={removeCv}>
              Supprimer le CV du compte
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <p className="text-sm text-muted-foreground not-empty:mt-3" role="status">{notice}</p>
    </section>
  );
}
