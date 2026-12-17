# AcademicHub

Veb aplikacija za evidenciju, proveru sličnosti i ocenjivanje studentskih radova.
Studentski radovi se predaju kao PDF/DOCX dokumenti, nastavnici ih pregledaju,
pokreću proveru plagijarizma, generišu PDF izveštaj i unose ocene; administrator
upravlja korisnicima, predmetima i upisima.

## Stack

- **Next.js 14.2** (App Router, React 18 + TypeScript strict) — frontend i backend u jednoj aplikaciji
- **Tailwind CSS 3.4** — stilovi
- **MySQL 8** — relaciona baza
- **Prisma 5.22** (Prisma Migrate) — ORM i verzionisane migracije
- **Zod** — validacija ulaza
- **bcryptjs** — heširanje lozinki (cost 12)
- **jsPDF** — PDF izveštaj o sličnosti (ugrađen DejaVu Sans font, Bitstream Vera licenca, podržava srpsku latinicu č/ć/ž/š/đ)
- **Vitest** — unit testovi

## Preduslovi

- Node.js ≥ 18.18
- MySQL 8 (lokalno ili preko Docker Compose-a)

## Pokretanje

```bash
npm ci                        # instalacija zavisnosti
cp .env.example .env          # podešavanje okruženja
# (opciono, ako MySQL nije lokalno instaliran):
docker compose up -d db
npx prisma generate           # generisanje Prisma klijenta
npx prisma migrate deploy     # primena migracija
npm run db:seed               # demo podaci
npm run dev                   # http://localhost:3000
```

Ostale komande:

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # unit testovi (Vitest)
npm run build       # production build
```

## Demo nalozi (seed)

Seed je ponovljiv (upsert). Svi demo korisnici osim admina imaju lozinku `lozinka123`.

| Uloga   | E-mail                | Lozinka    |
| ------- | --------------------- | ---------- |
| ADMIN   | `admin@example.test`  | `admin1234` |
| TEACHER | `petar@example.test`  | `lozinka123` |
| TEACHER | `milan@example.test`  | `lozinka123` |
| STUDENT | `jovan@example.test`  | `lozinka123` |
| STUDENT | `marko@example.test`  | `lozinka123` |
| STUDENT | `nikola@example.test` | `lozinka123` |

Seed kreira i dva predmeta (`Internet tehnologije` → Petar, `Baze podataka` → Milan),
upise, tri zadatka (jedan sa isteklim rokom) i jednu sintetičku PDF predaju
(Jovan → „Projektna dokumentacija“).

## Env varijable

| Varijabla | Opis |
| --------- | ---- |
| `DATABASE_URL` | MySQL connection string |
| `APP_URL` | osnovni URL aplikacije (Origin provera) |
| `UPLOAD_DIR` | privatno skladište dokumenata (van `public/`) |
| `PLAGIARISM_MODE` | `mock` (podrazumevano, DEMO) ili `real` |
| `COPYLEAKS_EMAIL`, `COPYLEAKS_API_KEY` | kredencijali za stvarni Copyleaks adapter |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | seed admin nalog |

## Migracije — tri tipa

U `prisma/migrations/` postoje četiri inkrementalne migracije koje demonstriraju
sva tri obavezna tipa:

1. `001_init_core` — **kreiranje tabela** (`User`, `Course`, `Enrollment`, `Assignment`, `Submission` + FK)
2. `002_add_user_active` — **dodavanje kolone** (`ALTER TABLE users ADD COLUMN isActive`)
3. `003_unique_constraints` — **dodavanje UNIQUE ograničenja** (`Enrollment(studentId,courseId)`, `Submission(studentId,assignmentId)`)
4. `004_add_plagiarism_and_sessions` — tabele `PlagiarismReport` i `Session` + indeksi

## Arhitektura

```
browser (React paneli) → HTTP REST JSON /api → Route Handlers → Controllers
→ Services (poslovna pravila + autorizacija) → Prisma ORM → MySQL
                                          → Storage (private uploads)
                                          → Plagiarism provider (server-side)
```

- Dokumenti se čuvaju u `storage/uploads` (van `public/`), fizičko ime je UUID.
- Preuzimanje ide kroz zaštićeni binarni handler `/files/submissions/[id]` (izvan `/api`).
- Autorizacija na nivou objekta je u `src/lib/permissions.ts`; server je uvek autoritativan.

## Provera plagijarizma

- `PLAGIARISM_MODE=mock` (podrazumevano): deterministički `MockProvider` koji simulira
  tok PENDING → COMPLETED (ili FAILED). **Svaki mock rezultat nosi oznaku DEMO** u UI i PDF-u.
- `PLAGIARISM_MODE=real`: `RealProvider` (Copyleaks adapter). **Nije verifikovan** —
  stvarni HTTP pozivi se implementiraju tek kada se obezbede validni kredencijali i
  potvrdi aktuelna Copyleaks dokumentacija. Bez ključeva vraća jasnu grešku i nikada
  ne pada na mock.

## PDF izveštaj

Generiše se klijentski iz autorizovanog `ReportDTO` (jsPDF). Sadrži studenta, predmet,
zadatak, dokument, datume, nastavnika, provajdera, procenat sličnosti i izvore, uz
napomenu da procenat sličnosti ne dokazuje plagijarizam. Dostupan za COMPLETED proveru
nastavniku (svoj predmet) i studentu (sopstveni rad).

## Testovi

`npm test` pokreće 14 unit testova (izvođenje statusa predaje, mock provider,
normalizacija sličnosti, format datuma). Integracioni/API testovi protiv izolovane
MySQL test baze i E2E (Playwright) nisu automatizovani u ovom lokalnom okruženju —
scenariji iz specifikacije (T01–T25) su zabeleženi u `docs/testing.md` kao ručni
koraci/checklista.

## Poznata ograničenja

- Login rate limiter je **in-memory** (5 pokušaja / e-mail / 15 min) — nije distribuirano rešenje.
- Validacija DOCX je lagana (magic header + prisustvo `[Content_Types].xml` i `word/document.xml`
  u prvih 64 KiB, bez raspakivanja) — nije potpuni ZIP parser; nema antivirusnog skeniranja.
- Stvarni plagiarism provider nije povezan/verifikovan (nema kredencijala).
- E2E/DB integracioni testovi nisu automatizovani.

## Bezbednost (sažetak)

HttpOnly kolačić sesije (`academic_session`, SameSite=Lax), token ≥ 32 bajta, u bazi samo
SHA-256 heš; sesije se opozivaju pri odjavi, deaktivaciji i resetu lozinke. Lozinke bcrypt
(cost 12). Object-level autorizacija na svakom endpointu. Bez `dangerouslySetInnerHTML`,
bez izlaganja putanja/tokena/ključeva, upload ograničen na 10 MiB i validiran po sadržaju.
