"use client";

import { useRouter } from "next/navigation";
import { useMe } from "@/lib/use-me";
import { Navbar } from "@/components/ui/Navbar";
import { Button } from "@/components/ui/Button";

export function Landing() {
  const router = useRouter();
  const { user, loading } = useMe();

  function goToPanel() {
    if (user) router.push("/" + user.role.toLowerCase());
  }

  return (
    <div className="min-h-screen">
      <Navbar user={user} />
      <main className="mx-auto max-w-[1200px] px-4">
        <section className="py-16 text-center">
          <h1 className="text-3xl font-semibold text-ink md:text-4xl">
            Studentski radovi na jednom mestu
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-ink-muted">
            AcademicHub omogućava evidenciju studentskih radova: predaju dokumenata,
            proveru sličnosti i unos ocena nastavnika, kroz javni portal i administratorski deo.
          </p>
          <div className="mt-8">
            {loading ? null : user ? (
              <Button variant="primary" onClick={goToPanel}>
                Moj panel
              </Button>
            ) : (
              <Button variant="primary" onClick={() => router.push("/login")}>
                Prijavi se
              </Button>
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 pb-16 md:grid-cols-3">
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-ink">Predaja radova</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Studenti predaju PDF ili DOCX dokument u roku, uz mogućnost zamene pre ocenjivanja.
            </p>
          </div>
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-ink">Provera plagijarizma</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Nastavnik pokreće proveru sličnosti i pregleda rezultat sa podudarnim izvorima.
            </p>
          </div>
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-ink">Ocenjivanje</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Nastavnici unose ocene i komentare, a studenti vide rezultat na svom panelu.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
