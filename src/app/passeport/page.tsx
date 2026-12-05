import Link from "next/link";

export const metadata = { title: "Passeport" };

export default function PasseportPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      <header className="rounded-2xl bg-[#243d78] p-6 text-white sm:p-8">
        <h1 className="text-3xl font-semibold">Passeport de compétences</h1>
        <p className="mt-2 text-[#dbe5fa]">
          Découvrez les compétences que votre parcours met en valeur.
        </p>
      </header>

      <section className="mt-6 rounded-2xl border border-[#dce3ed] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-semibold text-[#202c43]">
          Compétences de votre CV
        </h2>
        <p className="mt-2 text-[#596780]">
          Retrouvez les compétences détectées dans la section « Analyse du
          profil » après avoir importé votre CV.
        </p>
        <Link
          href="/onboarding"
          className="mt-5 inline-flex rounded-lg bg-[#243d78] px-4 py-2.5 font-semibold text-white hover:bg-[#1e3264]"
        >
          Importer et analyser mon CV
        </Link>
      </section>
    </main>
  );
}