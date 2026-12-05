"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CV_ACCOUNT_HEADER, CV_TOO_LARGE, MAX_CV_BYTES, MAX_CV_SIZE_MB, type ImportedCv } from "@/features/cv/import";

type Account =
  | { status: "loading" | "demo" | "signed-out" | "failed" }
  | { status: "signed-in"; id: string; email: string };

const importError = "Le CV n’a pas pu être importé. Réessayez.";

export default function CvImport({ confirmation }: { confirmation?: string }) {
  const [account, setAccount] = useState<Account>({ status: "loading" });
  const [cv, setCv] = useState<ImportedCv | null>(null);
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
        const { cv: saved }: { cv: ImportedCv | null } = await stored.json();
        if (controller.signal.aborted) return;
        setCv(saved);
        setAccount({ status: "signed-in", id, email });
      } catch {
        if (!controller.signal.aborted) setAccount({ status: "failed" });
      }
    }
    void loadAccount();
    return () => controller.abort();
  }, [attempt]);

  function reloadAccount() {
    setCv(null);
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
      setAccount({ status: "signed-out" });
    } catch {
      setError("La déconnexion a échoué. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  async function importCv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const file = new FormData(form).get("cv");
    setError("");
    setNotice("");

    if (!(file instanceof File) || !file.name) {
      setError("Choisissez un CV au format PDF.");
      return;
    }
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      setError("Le fichier choisi doit être au format PDF.");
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
          "Content-Type": "application/pdf",
          "X-CV-Filename": encodeURIComponent(file.name),
          ...(account.status === "signed-in" && { [CV_ACCOUNT_HEADER]: account.id }),
        },
        body: file,
      });
      if (response.status === 409) {
        setNotice("Le compte actif a changé. Sélectionnez de nouveau votre CV.");
        reloadAccount();
        return;
      }
      if (response.status === 401) {
        setCv(null);
        setAccount({ status: "signed-out" });
        setError("Votre session a expiré. Reconnectez-vous puis importez votre CV.");
        return;
      }
      const result: ImportedCv | { error: string } | null = await response.json().catch(() => null);
      if (!response.ok || !result || "error" in result) {
        setError(result && "error" in result ? result.error : importError);
        return;
      }
      setCv(result);
      if (result.importedAt) setNotice("CV enregistré dans votre compte.");
      form.reset();
    } catch {
      setError(importError);
    } finally {
      setPending(false);
    }
  }

  async function removeCv() {
    if (pending) return;
    setError("");
    setNotice("");
    if (account.status !== "signed-in") {
      setCv(null);
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/cv", {
        method: "DELETE",
        headers: { [CV_ACCOUNT_HEADER]: account.id },
      });
      if (response.status === 409) {
        setNotice("Le compte actif a changé. Vérifiez le CV affiché avant de le supprimer.");
        reloadAccount();
        return;
      }
      if (response.status === 401) {
        setCv(null);
        setAccount({ status: "signed-out" });
        setError("Votre session a expiré. Reconnectez-vous pour supprimer votre CV.");
        return;
      }
      if (!response.ok) throw new Error();
      setCv(null);
      setNotice("CV supprimé de votre compte.");
    } catch {
      setError("Le CV n’a pas pu être supprimé. Réessayez.");
    } finally {
      setPending(false);
    }
  }

  async function copyText() {
    if (!cv) return;
    try {
      await navigator.clipboard.writeText(cv.text);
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
        <p className="mt-2 text-sm text-muted-foreground">Mode démo. Le texte peut être extrait et copié sur cette page.</p>
      )}

      {(account.status === "signed-in" || account.status === "demo") && (
        <>
          <p id="cv-format" className="mt-3 text-sm text-muted-foreground">
            PDF avec du texte sélectionnable, jusqu’à {MAX_CV_SIZE_MB} Mo.{cv?.importedAt && " Un nouvel import remplace votre CV actuel."}
          </p>
          <form className="mt-4 grid gap-3" onSubmit={importCv} aria-busy={pending}>
            <label htmlFor="cv-file" className="text-sm font-semibold">CV au format PDF</label>
            <input id="cv-file" name="cv" type="file" required disabled={pending} accept=".pdf,application/pdf"
              aria-describedby="cv-format"
              className="w-full min-w-0 rounded-lg border border-input p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:font-semibold file:text-secondary-foreground" />
            <button type="submit" className="action justify-self-start disabled:opacity-60" disabled={pending}>
              {account.status === "signed-in" ? "Enregistrer mon CV" : "Extraire le texte"}
            </button>
          </form>
        </>
      )}

      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {cv && (account.status === "signed-in" || account.status === "demo") && (
        <div className="mt-5 grid gap-2 border-t border-border pt-5">
          <p className="wrap-anywhere text-sm text-muted-foreground">
            {cv.fileName} · {cv.pageCount} {cv.pageCount === 1 ? "page lue" : "pages lues"}
          </p>
          <label htmlFor="cv-text" className="text-sm font-semibold">Texte extrait du CV</label>
          <textarea id="cv-text" value={cv.text} readOnly rows={8} className="w-full rounded-lg border border-input bg-card p-3 text-sm" />
          <div className="flex flex-wrap gap-3">
            <button type="button" className="text-sm font-semibold text-primary hover:underline" onClick={copyText}>
              Copier le texte
            </button>
            <button type="button" className="text-sm text-destructive hover:underline disabled:opacity-60" disabled={pending} onClick={removeCv}>
              {account.status === "signed-in" ? "Supprimer le CV du compte" : "Retirer le CV"}
            </button>
          </div>
        </div>
      )}
      <p className="text-sm text-muted-foreground not-empty:mt-3" role="status">{notice}</p>
    </section>
  );
}
