"use client";

import { useEffect, useState, type FormEvent } from "react";
import { updateProfile } from "./profile-store";

type Repository = {
  id: number;
  name: string;
  url: string;
  language: string | null;
  topics: string[];
  description: string | null;
};
type Evidence = Repository & { source: "github" };
type Connection =
  | { status: "loading" | "signed-out" | "unavailable" | "failed" }
  | { status: "connected"; login: string; repositories: Repository[] };

const repositoriesEndpoint = "/api/github/repositories";
const authorizationMessages: Record<string, string> = {
  denied: "L’autorisation GitHub a été refusée. Vous pouvez réessayer.",
  error: "La connexion à GitHub a échoué. Vous pouvez réessayer.",
  "invalid-state": "La demande de connexion a expiré. Relancez l’autorisation GitHub.",
};

function restoreEvidence(login: string, repositories: Repository[]): Evidence[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(`skilltrack:github:${login}`) ?? "[]");
    if (Array.isArray(stored)) {
      return repositories
        .filter(({ id }) => stored.includes(id))
        .map((repository) => ({ ...repository, source: "github" }));
    }
  } catch {
    // The selection remains usable when the browser blocks session storage.
  }
  return [];
}

function rememberEvidence(login: string, evidence: Evidence[]) {
  try {
    const key = `skilltrack:github:${login}`;
    if (evidence.length) {
      sessionStorage.setItem(key, JSON.stringify(evidence.map(({ id }) => id)));
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    // The current selection remains in memory.
  }
}

export default function GitHubImport({ authorization }: { authorization?: string }) {
  const [connection, setConnection] = useState<Connection>({ status: "loading" });
  const [selection, setSelection] = useState<number[]>([]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [pending, setPending] = useState<"save" | "disconnect" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState(
    authorization && Object.hasOwn(authorizationMessages, authorization)
      ? authorizationMessages[authorization]
      : "",
  );

  useEffect(() => {
    const controller = new AbortController();
    async function loadRepositories() {
      try {
        const response = await fetch(repositoriesEndpoint, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setConnection({
            status: response.status === 401 ? "signed-out" : response.status === 503 ? "unavailable" : "failed",
          });
          return;
        }
        const { login, repositories }: { login: string; repositories: Repository[] } = await response.json();
        if (controller.signal.aborted) return;
        const saved = restoreEvidence(login, repositories);
        setEvidence(saved);
        setSelection(saved.map(({ id }) => id));
        setConnection({ status: "connected", login, repositories });
      } catch {
        if (!controller.signal.aborted) setConnection({ status: "failed" });
      }
    }
    void loadRepositories();
    return () => controller.abort();
  }, [attempt]);

  // Les dépôts retenus servent de preuves dans l’analyse du profil, plus bas sur la page.
  useEffect(() => {
    updateProfile({
      repositories: evidence.map(({ name, url, language, topics, description }) => ({ name, url, language, topics, description })),
    });
  }, [evidence]);

  async function saveSelection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (connection.status !== "connected" || pending) return;
    setPending("save");
    setNotice("");
    try {
      const response = await fetch(repositoriesEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryIds: selection }),
      });
      if (response.status === 401) {
        setConnection({ status: "signed-out" });
        setNotice("La session GitHub a expiré. Autorisez GitHub à nouveau.");
        return;
      }
      if (response.status === 422) {
        refreshRepositories("Un dépôt n’est plus disponible. Vérifiez votre sélection.");
        return;
      }
      if (!response.ok) throw new Error();
      const { evidence: imported }: { evidence: Evidence[] } = await response.json();
      setEvidence(imported);
      rememberEvidence(connection.login, imported);
      setNotice(imported.length ? "Sélection enregistrée." : "Sélection supprimée.");
    } catch {
      setNotice("L’enregistrement a échoué. Réessayez.");
    } finally {
      setPending(null);
    }
  }

  async function disconnect() {
    if (connection.status !== "connected" || pending) return;
    setPending("disconnect");
    setNotice("");
    try {
      const response = await fetch("/api/github/disconnect", { method: "POST" });
      if (!response.ok) throw new Error();
      rememberEvidence(connection.login, []);
      setEvidence([]);
      setSelection([]);
      setConnection({ status: "signed-out" });
      setNotice("Compte GitHub déconnecté.");
    } catch {
      setNotice("La déconnexion a échoué. Réessayez.");
    } finally {
      setPending(null);
    }
  }

  function refreshRepositories(message = "") {
    setNotice(message);
    setConnection({ status: "loading" });
    setAttempt((previous) => previous + 1);
  }

  return (
    <section id="github" className="panel min-w-0" aria-labelledby="github-heading">
      <h2 id="github-heading" className="text-xl font-semibold">Dépôts GitHub</h2>
      <p className="mt-2 text-sm text-muted-foreground">Ajoutez les dépôts publics qui illustrent votre travail.</p>
      {connection.status === "loading" && <p className="mt-4 text-sm" role="status">Vérification de la connexion GitHub…</p>}
      {connection.status === "unavailable" && (
        <p className="mt-4 text-sm text-muted-foreground">La connexion GitHub est à configurer sur cette installation.</p>
      )}
      {connection.status === "failed" && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <p>Impossible de charger la connexion GitHub.</p>
          <button type="button" className="font-semibold underline" onClick={() => refreshRepositories()}>Réessayer</button>
        </div>
      )}
      {connection.status === "signed-out" && (
        <form action="/api/github/authorize" method="get" className="mt-4">
          <button className="action" type="submit">Autoriser GitHub</button>
        </form>
      )}
      {connection.status === "connected" && (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <p>Compte connecté <strong>@{connection.login}</strong></p>
            <button type="button" onClick={disconnect} disabled={Boolean(pending)} className="font-semibold underline disabled:opacity-60">
              {pending === "disconnect" ? "Déconnexion…" : "Déconnecter"}
            </button>
          </div>
          {connection.repositories.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Aucun dépôt public disponible pour ce compte.</p>
          ) : (
            <form className="mt-4 grid gap-3" onSubmit={saveSelection}>
              <fieldset disabled={Boolean(pending)}>
                <legend className="mb-2 text-sm font-semibold">Dépôts à ajouter</legend>
                <div className="max-h-64 divide-y divide-border overflow-auto rounded-lg border border-input">
                  {connection.repositories.map((repository) => (
                    <label className="flex items-start gap-3 px-3 py-2.5 text-sm" key={repository.id}>
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                        checked={selection.includes(repository.id)}
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          setSelection((selected) => checked
                            ? [...selected, repository.id]
                            : selected.filter((id) => id !== repository.id));
                        }}
                      />
                      <span className="wrap-anywhere">{repository.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <button
                type="submit"
                disabled={Boolean(pending) || (!selection.length && !evidence.length)}
                className="action justify-self-start disabled:opacity-60"
              >
                {pending === "save" ? "Enregistrement…" : "Enregistrer la sélection"}
              </button>
            </form>
          )}
          {evidence.length > 0 && (
            <div className="mt-5">
              <h3 className="text-sm font-semibold">Preuves GitHub</h3>
              <ul className="mt-1 divide-y divide-border">
                {evidence.map(({ id, name, url, language, topics }) => (
                  <li key={id} className="py-2">
                    <a href={url} target="_blank" rel="noreferrer" className="block wrap-anywhere text-sm text-primary hover:underline">
                      <strong>{name}</strong>
                      <span className="block text-muted-foreground">{url}</span>
                    </a>
                    {(language || topics.length > 0) && (
                      <p className="mt-0.5 wrap-anywhere text-xs text-muted-foreground">
                        {[language, ...topics.slice(0, 6)].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      <p className="text-sm text-muted-foreground not-empty:mt-3" role="status">{notice}</p>
    </section>
  );
}
