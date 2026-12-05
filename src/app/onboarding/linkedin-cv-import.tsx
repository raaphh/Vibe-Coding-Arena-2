"use client";

import { useEffect, useRef, useState } from "react";
import { CV_ACCOUNT_HEADER } from "@/features/cv/import";
import { linkedInDomains, type LinkedInDomain, type LinkedInEntry } from "@/features/linkedin/profile";

const headings: Record<LinkedInDomain, string> = {
  POSITIONS: "Expériences",
  EDUCATION: "Formations",
  SKILLS: "Compétences",
};

const returnMessages: Record<string, string> = {
  denied: "L’autorisation LinkedIn a été refusée.",
  state: "La demande LinkedIn a expiré. Relancez la connexion.",
  "sign-in": "Reconnectez-vous à SkillTrack avant d’importer depuis LinkedIn.",
  existing: "Un CV est déjà enregistré sur ce compte.",
  unavailable: "L’import LinkedIn est indisponible sur cette installation.",
  error: "La connexion à LinkedIn a échoué. Réessayez.",
};

type ImportResult = { entries: LinkedInEntry[] } | { error: string };

async function loadEntries(accountId: string): Promise<ImportResult> {
  const fallback = "Impossible de charger votre parcours LinkedIn. Réessayez.";
  try {
    const response = await fetch("/api/linkedin/import", {
      method: "POST",
      headers: { [CV_ACCOUNT_HEADER]: accountId },
    });
    const result = await response.json();
    return response.ok ? { entries: result.entries } : { error: result.error || fallback };
  } catch {
    return { error: fallback };
  }
}

function forgetReturnStatus() {
  const url = new URL(window.location.href);
  url.searchParams.delete("linkedin");
  window.history.replaceState(window.history.state, "", url);
}

export default function LinkedInCvImport({
  accountId,
  returnStatus,
  disabled,
  onPreview,
}: {
  accountId: string;
  returnStatus?: string;
  disabled: boolean;
  onPreview: (text: string) => void;
}) {
  const [domains, setDomains] = useState<LinkedInDomain[]>([]);
  const [consent, setConsent] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const request = useRef<{ accountId: string; promise: Promise<ImportResult> } | null>(null);

  useEffect(() => {
    if (returnStatus !== "ready") return;
    if (request.current?.accountId !== accountId) {
      request.current = { accountId, promise: loadEntries(accountId) };
    }
    let active = true;
    void request.current.promise.then((loaded) => {
      if (!active) return;
      setResult(loaded);
      forgetReturnStatus();
    });
    return () => { active = false; };
  }, [accountId, returnStatus]);

  const entries = result && "entries" in result ? result.entries : null;
  const returning = returnStatus === "ready" && !result;
  const notice = result && "error" in result ? result.error
    : entries?.length === 0 ? "Aucun élément trouvé dans les rubriques choisies."
      : returnStatus && Object.hasOwn(returnMessages, returnStatus) ? returnMessages[returnStatus]
        : "";

  function reviewSelection() {
    const sections = linkedInDomains.flatMap((domain) => {
      const texts = entries?.filter((entry) => entry.domain === domain && selected.includes(entry.id)).map(({ text }) => text) ?? [];
      return texts.length ? [[headings[domain], ...texts].join("\n")] : [];
    });
    if (sections.length) onPreview(sections.join("\n\n"));
  }

  return (
    <div className="mt-5 grid gap-3 border-t border-border pt-5">
      <h3 className="font-semibold">Importer depuis LinkedIn</h3>
      {returning && <p className="text-sm" role="status">Chargement des rubriques LinkedIn…</p>}
      {notice && <p className="text-sm text-muted-foreground" role="status">{notice}</p>}

      {entries?.length ? (
        <div className="grid gap-3">
          <p className="text-sm">Choisissez les éléments à intégrer au CV.</p>
          <div className="grid max-h-80 gap-3 overflow-auto rounded-lg border border-input p-3">
            {linkedInDomains.map((domain) => {
              const items = entries.filter((entry) => entry.domain === domain);
              if (!items.length) return null;
              return (
                <fieldset key={domain} disabled={disabled}>
                  <legend className="mb-1 text-sm font-semibold">{headings[domain]}</legend>
                  {items.map(({ id, text }) => (
                    <label className="flex items-start gap-2 py-1.5 text-sm" key={id}>
                      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary"
                        checked={selected.includes(id)}
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          setSelected((previous) => checked ? [...previous, id] : previous.filter((entryId) => entryId !== id));
                        }}
                      />
                      <span className="min-w-0 wrap-anywhere whitespace-pre-line">{text}</span>
                    </label>
                  ))}
                </fieldset>
              );
            })}
          </div>
          <button type="button" className="action justify-self-start disabled:opacity-60"
            disabled={disabled || selected.length === 0} onClick={reviewSelection}>Relire ma sélection</button>
        </div>
      ) : !returning && (
        <form action="/api/linkedin/authorize" method="post" className="grid gap-3">
          <input type="hidden" name="accountId" value={accountId} />
          <fieldset className="grid gap-2" disabled={disabled}>
            <legend className="mb-2 text-sm font-semibold">Rubriques à récupérer</legend>
            {linkedInDomains.map((domain) => (
              <label className="flex items-center gap-2 text-sm" key={domain}>
                <input type="checkbox" name="domain" value={domain} checked={domains.includes(domain)} className="size-4 accent-primary"
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setDomains((previous) => checked ? [...previous, domain] : previous.filter((item) => item !== domain));
                  }}
                />
                {headings[domain]}
              </label>
            ))}
          </fieldset>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="consent" value="accepted" required disabled={disabled} checked={consent}
              onChange={(event) => setConsent(event.currentTarget.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
            <span>J’autorise SkillTrack à consulter les rubriques cochées. Elles peuvent contenir des éléments masqués sur mon profil public.</span>
          </label>
          <button className="action justify-self-start disabled:opacity-60" type="submit"
            disabled={disabled || !consent || domains.length === 0}>Autoriser LinkedIn</button>
        </form>
      )}
    </div>
  );
}
